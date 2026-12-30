"""Blender 5.3. Local measurements in metres, +z toward camera in game."""
import bpy, math, os, sys
male="--cael" in sys.argv
model="cael" if male else "runner"
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def xyz(x,y,z):return x,-z,y
def joint(n,parent,x=0,y=0,z=0):
 a=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(a);a.parent=parent;a.location=xyz(x,y,z)
 return a
pal={}
for name,col in zip('suit trim plate gold cloth energy hair visor skin'.split(),['19233a','39465b','eee5cd','d88b30','ff6815','00faff','281827','066c85','e3a174']):
 if male:col={'suit':'111b28','plate':'94babe','cloth':'248587','visor':'103346','skin':'b46e48','hair':'170f12'}.get(name,col)
 else:col={'suit':'161d2b','plate':'b4bfc6','cloth':'f57c12','visor':'174458'}.get(name,col)
 m=bpy.data.materials.new(name);pal[name]=m;m.use_nodes=True;bs=m.node_tree.nodes.get("Principled BSDF")
 rgb=tuple((int(col[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 bs.inputs['Base Color'].default_value=rgb;bs.inputs['Metallic'].default_value=.33 if name in ['gold','trim','plate','visor'] else .02
 bs.inputs['Roughness'].default_value=.34 if name!='hair' else .75
 if name=='energy':bs.inputs['Emission Color'].default_value=rgb;bs.inputs['Emission Strength'].default_value=2
# Elliptical cross sections with independently offset centers and hard material seams
def loft(j,mat,rows,n=12,back=False,flat=False):
 v=[];f=[];uv=[]
 for row in rows:
  h,rx,rz,x,z=(list(row)+[0,0])[:5]
  for i in range(n):
   a=2*pi*(i+.5)/n;X=x+rx*cos(a);Z=z+rz*sin(a)
   v.append(xyz(X,-Z,h) if back else xyz(X,h,Z))
 for k in range(len(rows)-1):
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n
   f.append([a,a+n,b+n,b])
 f.extend([list(range(n)),list(range(len(v)-1,len(v)-n-1,-1))])
 mesh=bpy.data.meshes.new(mat);mesh.from_pydata(v,[],f);mesh.update()
 tex=mesh.uv_layers.new()
 for poly in mesh.polygons:
  poly.use_smooth=not flat and len(poly.vertices)==4
  for l in poly.loop_indices:
   idx=mesh.loops[l].vertex_index;tex.data[l].uv=(idx%n/n,idx//n/(len(rows)-1))
 o=bpy.data.objects.new(mat+'Part',mesh);bpy.context.collection.objects.link(o);o.parent=j;mesh.materials.append(pal[mat])
def band(j,m,y,r,d,h,x=0,z=0,n=10):
 loft(j,m,[(y-h,r*.88,d*.88,x,z),(y-h*.75,r,d,x,z),(y+h*.72,r,d,x,z),(y+h,r*.84,d*.84,x,z)],n,flat=True)
def disk(j,m,z,y,r,x=0):
 loft(j,m,[(z-.025,r*.9,r*.9,x,-y),(z,r,r,x,-y),(z+.022,r*.9,r*.9,x,-y)],20,True,True)
for name,c in [('hide','673a29'),('thread','e2b979'),('linen','456072' if not male else '274549'),('amber','ff9e33'),('edge','7c91a5'),('lining','ac3719' if not male else '10545b')]:
 m=pal['suit'].copy();m.name=name;pal[name]=m;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def cord(j,m,a,b,r=.005,n=6):
 from mathutils import Vector
 a=Vector(xyz(*a));b=Vector(xyz(*b))
 t=(b-a).normalized();u=t.orthogonal().normalized()*r;v=t.cross(u)
 vs=[p+u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for p in (a,b) for i in range(n)]
 f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
 mesh=bpy.data.meshes.new(m);mesh.from_pydata(vs,[],f);mesh.update()
 o=bpy.data.objects.new(m+'Part',mesh);bpy.context.collection.objects.link(o);o.parent=j;mesh.materials.append(pal[m])
def stitch(j,m,pts,r):
 for a,b in zip(pts,pts[1:]):cord(j,m,a,b,r)
def obj(n):return bpy.data.objects[n]

# Pilot flight suit. Bent garment panels are separate from the underlying joints.
def piece(o,m,vs,fs):
 mesh=bpy.data.meshes.new(m);mesh.from_pydata([xyz(*v) for v in vs],[],fs);mesh.update()
 p=bpy.data.objects.new(m+'Piece',mesh);bpy.context.collection.objects.link(p);p.parent=o;mesh.materials.append(pal[m])
 for poly in mesh.polygons:poly.use_smooth=len(fs)>20
 return p
def panel(o,m,pts,depth=.008,trim=None):
 n=len(pts);a=sum(p[2] for p in pts)/n
 if a<0:depth=-depth
 outer=[(x,y,z+depth) for x,y,z in pts]
 faces=[list(range(n)),list(reversed(range(n,2*n)))]+[[i,(i+1)%n,n+(i+1)%n,i+n] for i in range(n)]
 if (sum(pts[i][0]*pts[(i+1)%n][1]-pts[(i+1)%n][0]*pts[i][1] for i in range(n))>0)==(depth>0): faces=[list(reversed(q)) for q in faces]
 piece(o,m,pts+outer,faces)
 if trim:stitch(o,trim,outer+[outer[0]],.0025)
def fold(o,m,rows,steps=24):
 # Creased fabric with more compression at the elbows, waist and ankles
 v=[];faces=[]
 for j,row in enumerate(rows):
  y,rx,rz,x,z,w=(list(row)+[0]*6)[:6]
  for i in range(steps):
   a=i*2*pi/steps;d=1+w*(.042*cos(a*5+j*.69)+.028*sin(a*9-j*.77))
   v.append((x+rx*d*cos(a),y+w*.006*sin(a*2+j*.53),z+rz*d*sin(a)))
   if j:
    p=(j-1)*steps+i;q=(j-1)*steps+(i+1)%steps;faces.append([p,p+steps,q+steps,q])
 piece(o,m,v,faces)

def mirror(s,pts):return [(s*x,y,z) for x,y,z in pts]
hips=joint('hips',None,0,.965)
torso=joint('chest',hips,0,.012)
head=joint('head',torso,0,.536,-.021)
tail=joint('tail',head,-.014,.223,.103)
sc=joint('scarf',torso,-.081,.512,.098)
loft(hips,'suit',[(-.121,.084,.069),(-.074,.157,.104),(-.022,.164,.111),(.06,.143,.098)],28)
fold(torso,'suit',[(-.025,.149,.097),(.085,.131,.097,0,0,.5),(.143,.124,.089),(.255,.151,.109),(.352,.178,.125,0,-.012),(.43,.19,.093),(.482,.079,.062)])
loft(torso,'skin',[(.443,.063,.056),(.544,.051,.052,0,-.009),(.608,.056,.061,0,-.014)],24)
fold(torso,'linen',[(.117,.152,.11,0,0,1),(.138,.155,.111,0,0,.7),(.156,.144,.104,0,0,.7),(.187,.15,.105,0,0,1),(.204,.142,.104,0,0,.5),(.29,.173,.121,0,-.009,.3),(.345,.189,.132,0,-.009),(.405,.2,.121),(.455,.163,.092),(.488,.091,.078)])
band(torso,'hide',.12,.155,.112,.011,n=26)
band(hips,'hide',.035,.161,.113,.031,n=22)
for y in [.012,.056]:band(hips,'trim',y,.163,.115,.005,n=24)
panel(hips,'edge',[(-.035,.065,-.115),(.035,.065,-.115),(.035,.011,-.115),(-.035,.011,-.115)],.007,'trim')
# Continuous face surface with a shaped jawline and recessed eye sockets.
# Front is -Z in game space. Units are metres.
def pigment(name,c,metal=0,rough=.55):
 m=pal['suit'].copy();m.name=name;pal[name]=m
 node=m.node_tree.nodes['Principled BSDF']
 node.inputs['Base Color'].default_value=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 node.inputs['Roughness'].default_value=rough
 node.inputs['Metallic'].default_value=metal
for label,color in [('brow','211619'),('lip','8d4a3a' if male else 'a7443a'),('lashes','261922'),('whites','ffedd6'),('iris','36979a' if not male else 'b37b39'),('catchlight','ffffea'),('shadow','603225' if male else '88412b'),('locks','54291f' if not male else '38221d'),('vellum','efdab3'),('denim','283c4e'),('sole','292531')]:pigment(label,color)
pigment('rivet','dda658',.72,.27)
pigment('chrome','9fbfc4',.68,.23)
pigment('lens','086383',.67,.14)
def ell(o,m,x,y,z,w,h,d,n=16):
 loft(o,m,[(y+h*sin(a),w*max(.001,cos(a)),d*max(.001,cos(a)),x,z) for a in [-pi*.5,-1.18,-.79,-.39,0,.39,.79,1.18,pi*.5]],n)
def strand(o,m,points,widths,n=7):
 # A tapered curve with an elliptic cross section in its own moving frame.
 from mathutils import Vector
 pts=[Vector(p) for p in points]
 if len(pts)<=6 and (max(widths)>.004 or (len(pts)>=5 and m in ['hair','umber','locks'])):
  smoothPts=[];ww=[]
  for j in range(len(pts)-1):
   a,b,c,d=pts[max(0,j-1)],pts[j],pts[j+1],pts[min(len(pts)-1,j+2)]
   for u in [0,.33,.66]:
    smoothPts.append(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-a-3*c+d))))
    ww.append(widths[j]*(1-u)+widths[j+1]*u)
  pts=smoothPts+[pts[-1]];widths=ww+[widths[-1]]
 vs=[];fs=[]
 normal=Vector((1,0,0))
 for j,p in enumerate(pts):
  t=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
  if abs(normal.dot(t))>.99: normal=t.orthogonal().normalized()
  b=t.cross(normal).normalized();normal=b.cross(t).normalized()
  for i in range(n):
   a=i*2*pi/n
   vs.append(p+(normal*cos(a)+b*.72*sin(a))*widths[j])
   if j:
    l=(j-1)*n+i;u=(j-1)*n+(i+1)%n
    fs.append([l,u,u+n,l+n])
 piece(o,m,vs,fs)
pigment("pupil","100c14",.03,.12)
# Head-only CC0 topology, mixed and fitted to each pilot in metres.
from mathutils.bvhtree import BVHTree
import gzip,json,random
facepath=root+'/assets-source/faces/'+model
with gzip.open(facepath+'.json.gz') as source:
 verts,quads,coords,lid=json.load(source)
# Resting adult portraits. Protect the rim of the eye and the tear ducts
# while shaping the cheek, brow ridge, jaw angle and asymmetry of the lip.
def portrait(p):
 x,y,z=p
 u=abs(x)
 def bell(a,b,w,h):return math.exp(-((u-a)/w)**2-((y-b)/h)**2)
 if z<-.013:
  front=min(1,(-z-.013)/.047)
  jaw=bell(.05,.032,.03,.031)
  x*=1+front*((.136 if male else .064)*jaw-.05*bell(.048,.061,.025,.016)+.038*bell(.058,.087,.025,.013))
  z+=front*(.0039*bell(.043,.061,.021,.018)-(.0037 if male else .0024)*bell(.046,.085,.018,.013))
  z-=front*((.0054 if male else .0032)*bell(.012,.017,.035,.017)+(.004 if male else .0023)*bell(.031,.128,.023,.008))
  y+=.00148*bell(.031,.113,.014,.0045)
  y-=front*(.0065 if male else .0041)*bell(0,.011,.076,.026)
  y+=(.0009 if x<0 else .0001)*bell(.021,.041,.008,.009)
  z+=.0028*front*bell(0,.045,.031,.01)
 return (x,y,z)
verts=list(map(portrait,verts))
faceTree=BVHTree.FromPolygons(verts,quads)
pigment('complexion','bf8865' if male else 'ffe4cb',0,.52)
mat=pal['complexion'];graph=mat.node_tree
tex=graph.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(facepath+'.jpg');tex.image.pack()
graph.links.new(tex.outputs['Color'],graph.nodes['Principled BSDF'].inputs['Base Color'])
face=piece(head,'complexion',verts,quads)
uvs=face.data.uv_layers.new()
for poly,uvs0 in zip(face.data.polygons,coords):
 for l,uv in zip(poly.loop_indices,uvs0):uvs.data[l].uv=uv
# One subdivision pass for the lips and cheeks. Preserve the UV seams.
bpy.context.view_layer.objects.active=face
sub=face.modifiers.new('Portrait surface','SUBSURF');sub.levels=1
bpy.ops.object.modifier_apply(modifier=sub.name)
def depth(x,y):
 hit=faceTree.ray_cast((x,y,-.16),(0,0,1),.14)[0]
 return hit.z if hit else -.089
rand=random.Random(83)
for s in [-1,1]:
 # Rounded corneas, radial irises and pin lights, seated under the lid margin.
 cx=.031*s;cy=.107 if male else .108
 def surface(dx,dy):
  return -.074-math.sqrt(max(.000004,.0173**2-dx*dx-dy*dy))+s*dx*.14
 for m,radius,forward in [('whites',.01655,0),('iris',.00605,.00019),('pupil',.00265,.00035)]:
  diskV=[];diskF=[]
  for j in range(10):
   r=radius*max(.00001,j/9)
   for i in range(36):
    a=i*math.pi/18;dx=r*math.cos(a);dy=r*math.sin(a)
    diskV.append((cx+dx,cy+dy,surface(dx,dy)-forward))
    if j:
     a=(j-1)*36+i;b=(j-1)*36+(i+1)%36;diskF.append([a,b,b+36,a+36])
  piece(head,m,diskV,diskF)
 for dx,dy,w in [(-.0019,.0021,.00096),(.0025,.0007,.00031)]:
  ell(head,'catchlight',cx+dx,cy+dy,surface(dx,dy)-.00046,w,w*.72,w*.45,10)
 # An upper lid margin made of individually curved tapered lashes.
 lp=[(s*x,y,z-.0005) for x,y,z in map(portrait,lid)]
 strand(head,'lashes',lp,[.00008,.0003,.00044,.00048,.0006,.00067,.00067,.00066,.00063,.00046,.00037,.00014],6)
 for i in range(36):
  q=1.3+i/36*8.4;n=int(q)
  a,b=lp[n:n+2];x,y,z=[u+(w-u)*(q-n) for u,w in zip(a,b)]
  r=rand.uniform(.0025,.005)*(1 if not male else .7)
  strand(head,'lashes',[(x,y,z),(x+s*r*.29,y+.00036,z-r*.53),(x+s*r*.51,y+.00152,z-r*.83)], [.00019,.00016,.00002],4)
 # Combed brows follow the underlying supraorbital ridge.
 for i in range(124):
  t=i/124;x=s*(.011+.044*t)
  y=(.121 if male else .123)+.007*math.sin(t*3.15)-.0007*t+rand.uniform(-1,1)*(.0037 if male else .00275)*(1-t**3)
  pts=[]
  for j in range(3):
   u=j*.5;xx=x+s*(.0018+.005*t)*u
   yy=y+(.004-.007*t)*u+.00083*math.sin(u*pi)
   pts.append((xx,yy,depth(xx,yy)-.00065))
  strand(head,'brow',pts,[.00038,.00033,.000035],4)
 # Edge of the lower lid has a narrow wet line.
 wet=[]
 for i in range(12):
  u=i/11;x=s*(.019+.024*u);y=cy-.00035-.0048*sin(pi*u)+.001*u
  wet.append((x,y,min(surface(x-cx,y-cy)+.0003,depth(x,y))-.0001))
 strand(head,'lip',wet,[.00027]*12,4)

# Cael has a close, broken beard, following the actual cheek surface.
# Sample after subdivision so the follicles follow the shaved lower jaw.
if male:
 beardTree=BVHTree.FromPolygons([(v.co.x,v.co.z,-v.co.y) for v in face.data.vertices],[list(q.vertices) for q in face.data.polygons])
 pigment('stubble','2f211b',0,.9)
 for i in range(3530):
  x=rand.uniform(-.069,.069);y=rand.uniform(-.002,.093);u=abs(x);s=1 if x>0 else -1
  moustache=.047<y<.058+.003*cos(98*x) and .001<u<.026
  chin=y<.036+.52*u-.012*math.exp(-((u-.029)/.014)**2) and (u>.029 or y<.028)
  side=u>.055 and y<.079
  if not (chin or moustache or side):continue
  loc,normal,idx,_=beardTree.ray_cast((x,y,-.15),(0,0,1),.128)
  if loc is None or loc.z>-.034:continue
  d=rand.uniform(.002,.005) if not moustache else rand.uniform(.0022,.0052)
  x,y,z=loc;t=rand.uniform(.00028,.00062)
  strand(head,'stubble',[(x,y,z-.00022),(x+.00035*s,y-d*.57,z-.0013),(x+.0011*s,y-d,z-.0009)],[t,t*.78,.00002],3)

# Hairline and crown. The side part, temples and swept fringe form separate
# overlapping sections, with fine moving fibres added by the game.
pigment("umber","482820" if not male else "30201c",0,.72)
loft(head,'hair',[(.045,.024,.021,0,.065),(.084,.072,.061,0,.045),(.13,.081,.084,0,.031),(.159,.081,.097,0,.01),(.18,.081,.102,0,.004),(.21,.067,.091,0,.012),(.231,.036,.055,0,.018),(.235,.009,.018,0,.018)],40)
# Clumps grow up from the temples and follow the round of the skull.
# Part the tied hair above the left brow and brush the short cut to the right.
for i in range(132):
 a=2*pi*i/132;u=sin(a);f=cos(a)
 front=max(0,f)
 h=.118+.05*f+.0045*sin(3*a)**2+.0017*sin(39*a)
 if male:h-=.006*cos(5*a+.45)*front
 else:h+=.005*sin(3*a+.3)*front
 part=math.tanh(4*(u+.34)) if not male else .84-u*.45
 sweep=.027*front*part;lift=front*(.016+.006*sin(4*a+.4) if male else .004)
 r=rand.uniform(.0048,.008)
 pts=[(.078*u,h,-.097*f+.009),
      (.081*u+sweep*.16,h+.012,-.102*f+.006),
      (.079*u+sweep*.57,.182+.014*f+lift*.42,-.099*f+.008),
      (.066*u+sweep,.215+lift,-.075*f+.015),
      (.04*u-.01+sweep,.232+lift*.56,-.032*f+.037),
      (.018*u-.014,.224+.005*f,.110 if not male else .094+.028*sin(6*a))]
 strand(head,'umber' if i%6==1 else 'hair',pts,[.00014,r*.64,r,r*1.21,r,.00027],6)
 for j in range(2):
  w=rand.uniform(.00025,.00068)
  fine=[(x+u*r*.9+rand.uniform(-.001,.001),y+(.004 if k>2 else -.002),z-f*r*.96)for k,(x,y,z) in enumerate(pts)]
  strand(head,'locks' if i%7==1 else 'hair',fine,[.0001,w,w,w,w*.65,.0001],4)
for s in [-1,1]:
 for i in range(6 if not male else 2):
  t=i/6
  strand(head,'umber' if i==1 else 'hair',mirror(s,[(.048,.19,-.074),(.07,.163,-.069),(.076+t*.005,.134,-.052),(.074,.098+.012*t,-.047),(.066+t*.018,.042+.04*t+(.042 if male else 0),-.069+.025*t)]),[.001,.005,.0036,.0017,.0001])
# Fine sweeps feather the part and curl in at the temples. Follow the
# forehead in depth so loose ends cast a shadow clear of the eyelid.
for i in range(52):
 t=i/51; w=rand.uniform(.00035,.0021)
 side=1 if not male else -1
 if i%5==0: side=-side
 r=rand.uniform(-.0014,.0014)
 if male:
  strand(head,'hair' if i%4 else 'umber',mirror(side,[(-.039,.212+r,-.076),(-.023,.212+.012*t,-.092),(.016,.188+.028*t,-.107),(.045,.162+.026*t,-.097),(.061+r,.147+.023*t,-.074)]),[w*.24,w,w*1.12,w*.79,.00004],4)
 else:
  strand(head,'hair' if i%7 else 'umber',mirror(side,[(-.033,.19+.024*t,-.081),(-.014,.18+.03*t,-.098),(.027,.154+.035*t,-.098+r),(.055,.146+.023*t,-.084),(.068+r,.127+.016*t,-.068),(.067+r,.082+.053*t,-.058)]),[w*.18,w*.94,w,w*.67,w*.31,.00004],5)
if not male:
 band(tail,'hide',.003,.033,.028,.018,0,.01)
 band(tail,'rivet',.009,.034,.029,.003,0,.01)
# Low-profile transceivers leave the face and hairline exposed.
goggles=joint('goggles',head,0,.117,0)
for s in [-1,1]:
 for m,r,x in [('hide',.027,.085),('trim',.023,.091),('rivet',.019,.095),('denim',.016,.097),('chrome',.011,.1),('energy',.004,.104)]:
  ell(head,m,s*x,.104,.004,.006,r,r,16)
 strand(head,'hide',mirror(s,[(.085,.116,-.008),(.087,.131,.024),(.078,.104,.049),(.076,.061,.055)]),[.003,.005,.005,.003])
 for i in range(2):ell(head,'rivet',s*.084,.077-i*.006,-.004,.003,.003,.003,8)
for m,e in [('trim',0),('gold',.002),('lens',.004)]:
 vs=[];fs=[]
 for i in range(41):
  a=(i-20)*.071
  for j in range(7):
   t=(j-3)/3
   w=.035-.013*abs(a)*.48-.011*math.exp(-(a/.18)**2)-e*1.25
   vs.append(((.097+e)*sin(a),w*t-.008+.009*abs(a),-(.121+e-.006*t*t)*cos(a)))
 for i in range(40):
  for j in range(6):
   n=i*7+j;fs.append([n,n+1,n+8,n+7])
 piece(goggles,m,vs,fs)

for s in [-1,1]:
 stitch(torso,'hide',mirror(s,[(.048,.104,.095),(.135,.244,.071),(.158,.39,.081),(.143,.453,.045),(.127,.441,-.089)]),.019)
 for y in [.024,.071]:band(hips,'hide',y,.047,.046,.032,s*.149,.047,8)
 disk(hips,'gold',.095,.05,.009,.15*s)
for m,z,r in [('trim',.118,.119),('plate',.135,.108),('hide',.144,.092),('trim',.153,.086),('energy',.158,.07),('visor',.162,.059),('energy',.165,.031)]:disk(torso,m,z,.326,r)
for i in range(8):
 a=i*pi/4;disk(torso,'gold',.165,.326+.098*sin(a),.006,.098*cos(a))
for s in [-1,1]:
 k='R' if s>0 else 'L'
 arm=joint('arm'+k,torso,s*.184,.419,0)
 fore=joint('fore'+k,arm,0,-.292,0)
 fold(arm,'linen',[(-.236,.05,.053,0,0,.6),(-.217,.058,.065,0,0,.9),(-.196,.066,.066,0,0,1),(-.169,.062,.058,0,.002,.9),(-.147,.069,.068,0,.006,.7),(-.089,.074,.072,0,0,.35),(-.043,.078,.083),(.022,.073,.076),(.058,.045,.045),(.065,.002,.004)])
 loft(arm,'skin',[(-.335,.012,.014),(-.324,.028,.028),(-.306,.042,.042),(-.285,.045,.044),(-.244,.043,.049),(-.182,.055,.053)],24)
 loft(fore,'skin',[(-.252,.027,.03),(-.163,.033,.033),(-.086,.047,.046,0,-.007),(-.038,.049,.047),(.002,.041,.039),(.032,.025,.021)],24)
 band(fore,'hide',-.212,.043,.044,.032,n=16)
 band(fore,'gold',-.203,.044,.045,.004,n=16)
 if s>0:
  band(fore,'trim',-.128,.055,.061,.092,n=14)
  panel(fore,'plate',[(-.041,-.066,.044),(.039,-.057,.044),(.047,-.153,.033),(.026,-.224,.044),(-.034,-.21,.045)],.026,'gold')
  disk(fore,'trim',.069,-.123,.038);disk(fore,'energy',.078,-.123,.026)
  for a in [-1,1]:cord(fore,'gold',(.035*a,-.095,.053),(.025*a,-.235,.052),.007)
 else:band(fore,'trim',-.159,.045,.044,.015,n=14)
 loft(fore,'hide',[(-.319,.034,.028),(-.307,.042,.029),(-.263,.04,.031),(-.23,.028,.026)],18)
 for i in range(4):
  X=(i-1.5)*.019
  y=-.355+.009*abs(i-1)
  cord(fore,'suit',(X,-.308,-.008),(X,y,-.018),.01)
  cord(fore,'skin',(X,y,-.018),(X,y-.017,.005),.008)
  band(fore,'trim',-.314,.01,.014,.005,X,-.017)
 cord(fore,'hide',(-s*.029,-.264,-.013),(-s*.053,-.311,-.031),.014)
 leg=joint('thigh'+k,hips,s*.093,-.055,0);boot=joint('shin'+k,leg,0,-.432,0)
 fold(leg,'suit',[(-.471,.041,.05),(-.433,.056,.059),(-.402,.065,.065,0,0,.8),(-.39,.061,.064,0,0,1),(-.362,.07,.073,0,0,1),(-.35,.065,.068,0,0,1),(-.297,.073,.08,0,-.01,.7),(-.15,.084,.105,0,-.007,.4),(-.084,.089,.109),(-.053,.09,.108,0,0,.6),(.008,.079,.08)])
 for y in [-.219,-.135]:
  band(leg,'hide',y,.091,.111,.016,0,-.004,22)
  band(leg,'thread',y-.01,.092,.112,.002,0,-.004,22)
 band(leg,'hide',-.16,.033,.06,.091,s*.087,0,8)
 band(leg,'trim',-.117,.037,.061,.025,s*.092,0,8)
 disk(leg,'gold',.055,-.131,.007,s*.094)
 stitch(leg,'trim',mirror(s,[(.078,-.156,.027),(.07,-.286,.026),(.061,-.369,.026)]),.003)
 fold(boot,'suit',[(-.349,.042,.056),(-.281,.045,.051),(-.229,.052,.058,0,0,1),(-.211,.048,.053,0,0,1),(-.19,.056,.067,0,.005,1),(-.14,.06,.068,0,.013,.6),(-.086,.065,.068,0,.014,.55),(-.049,.058,.06,0,.011,1),(-.008,.058,.062),(.043,.051,.052)])
 band(boot,'trim',-.026,.065,.072,.027,n=18)
 panel(boot,'plate',[(-.046,.049,-.058),(.04,.052,-.06),(.058,-.018,-.065),(.039,-.079,-.059),(0,-.102,-.063),(-.049,-.065,-.061)],.017,'hide')
 panel(boot,'edge',[(-.027,.027,-.08),(.031,.029,-.08),(.02,.017,-.081),(-.022,.018,-.081)])
 band(boot,'hide',-.294,.061,.072,.099,n=18)
 for y in [-.224,-.335]:
  band(boot,'trim',y,.068,.079,.018,n=18)
  band(boot,'gold',y-.01,.069,.08,.005,n=18)
 for m,z,a in [('trim',.07,.05),('gold',.078,.042),('energy',.086,.034),('visor',.091,.026),('energy',.099,.016)]:disk(boot,m,z,-.277,a)
 foot=joint('foot'+k,boot,0,-.368,0)
 loft(foot,'hide',[(-.092,.064,.136,0,-.051),(-.05,.066,.134,0,-.05),(-.028,.061,.116,0,-.036),(.022,.055,.071),(.074,.053,.061)],24)
 band(foot,'trim',-.092,.068,.141,.019,0,-.052,22)
 band(foot,'energy',-.081,.069,.143,.004,0,-.052,24)
 for i in range(5):
  band(foot,'suit',-.11,.061,.016,.009,0,-.142+i*.048,8)
  cord(foot,'trim',(s*.039,.012-i*.013,-.064-i*.018),(-s*.039,.001-i*.013,-.075-i*.018),.005)
 for sign in [1,-1]:stitch(foot,'energy',mirror(sign,[(.057,-.044,.043),(.066,-.027,-.017),(.061,-.054,-.09)]),.003)
 wing=joint('wing'+k,torso,s*.107,.403,.113)
 for m,b,t in [('trim',.012,.034),('plate',.04,.02),('linen',.061,.004)]:
  pts=[(0,0,b),(.055,.015,b),(.125,-.197,b),(.067,-.302,b),(.015,-.184,b)]
  if m=='linen':pts=[(.014,-.015,b),(.027,-.022,b),(.108,-.213,b),(.089,-.239,b)]
  panel(wing,m,mirror(s,pts),t)
 stitch(wing,'energy',mirror(s,[(.01,-.044,.065),(.037,-.17,.067),(.064,-.265,.063)]),.003)
 if s==1:
  blade=joint('blade',fore,0,-.29,.006)
  loft(blade,'gold',[(-.138,.025,.026),(.182,.025,.026)],8,True)
  loft(blade,'energy',[(.172,.056,.014),(.96,.032,.013),(1.17,.002,.002)],6,True)
if male:
 torso.scale.x=1.055;hips.scale.x=1.045;head.scale.x=.945
else:
 torso.scale.x=.902;hips.scale.x=1.018;head.scale.x=1.045
# Lapel piping, belt keeper, pilot insignia and boot toe caps.
for s in [-1,1]:
 k='R' if s==1 else 'L'
 boot=obj('foot'+k)
 panel(boot,'trim',[(-.056,-.048,-.128),(.056,-.048,-.128),(.04,-.062,-.169),(-.038,-.062,-.17)],.009,'thread')
 for j in range(4):
  stitch(boot,'suit',[(-.034,.028-j*.016,-.066-j*.019),(.034,.017-j*.016,-.076-j*.019)],.005)
  stitch(boot,'suit',[(.034,.028-j*.016,-.066-j*.019),(-.034,.017-j*.016,-.076-j*.019)],.005)
 for j in range(3):
  stitch(obj('shin'+k),'trim',[(-.041,-.247-j*.023,-.065),(0,-.254-j*.023,-.078),(.041,-.247-j*.023,-.065)],.004)

# A wrap jacket cut from elliptical patterns. Stitching and edging follow the
# curved front and back panels, so nothing floats in a side view.
def clothStrip(j,m,fn,cols=11,rows=12,reverse=False):
 vs=[fn(x/cols,y/rows) for y in range(rows+1) for x in range(cols+1)]
 faces=[]
 for y in range(rows):
  for x in range(cols):
   i=y*(cols+1)+x;face=[i,i+cols+1,i+cols+2,i+1]
   faces.append(face[::-1] if reverse else face)
 piece(j,m,vs,faces)
def seam(o,m,fn,r,n=22):
 pts=[fn(i/n) for i in range(n+1)]
 strand(o,m,pts,[r]*(n+1),5)
def stud(o,m,p,r):
 ell(o,m,*p,r,r,r*.74,8)
def sleeve(u,v,side,raised=0):
 a=u*2*pi
 w=.066+.006*cos(v*7)+.008*sin(v*pi)+.008*cos(v*21+.7*cos(a*2))*(1-v)
 return (w*cos(a),-.201+v*.257+sin(a*2)*.007*(1-v),w*1.09*sin(a))
def jacket(x,y,side,offset=0):
 v=(y-.088)/.389
 width=(.148 if male else .14)+.046*max(0,sin(v*pi*.76))**2
 width+=.012*math.exp(-((y-.126)/.019)**2)
 d=.106+.033*math.exp(-((y-.316)/.119)**2)
 crease=(.004*sin(64*y+17*x)+.003*sin(113*y-13*x))*(1-v*.7)
 depth=math.sqrt(max(.015,1-(x/width)**2))*d+crease+offset
 return x,y,depth*side-.009
# Chamfered belt and staggered tool loops
band(hips,'trim',.065,.166,.117,.031,n=28)
band(hips,'hide',.066,.17,.12,.024,n=30)
for i in [-2,-1,1,2]:
 x=i*.057
 band(hips,'denim',.059,.015,.017,.044,x,-.118+.010*i*i,10)
 stud(hips,'rivet',(x,.072,-.136+.01*i*i),.005)
for s in [-1,1]:
 k='R' if s>0 else 'L'
 arm=obj('arm'+k);fore=obj('fore'+k)
 # Raglan sleeves, turned cuff and ribbed lining
 clothStrip(arm,'linen',lambda u,v:sleeve(u,v,s),26,18)
 for i in range(4):
  band(arm,['hide','vellum','denim','linen'][i],-.211+.012*i,.071+.002*sin(i),.076+.003*sin(i),.009,n=22)
 # Form-fitting coat panels with contrasting binding.
 def sidepanel(u,v,bump=0):
  y=.111+.353*v-.031*sin(u*pi)*((1-v)**3)
  x=.026+.026*(1-v)+u*(.08+.046*sin(v*2.37))+.038*v**4
  return jacket(s*x,y,-1,.013+bump)
 clothStrip(torso,'denim',sidepanel,12,22,s<0)
 for u in [0,.088,.88,1]:
  seam(torso,'hide' if u in [0,1] else 'thread',lambda v:sidepanel(u,v,.002),.0048 if u in [0,1] else .00155)
 seam(torso,'hide',lambda u:sidepanel(u,0,.002),.006)
 for v in [.115,.25,.43,.61,.77]:stud(torso,'rivet',sidepanel(.105,v,.007),.005)
 # Cropped pockets, raised seam tabs
 def pocket(u,v):return sidepanel(.19+u*.59,.27+v*.275+.035*u,.006)
 clothStrip(torso,'denim',pocket,9,9,s<0)
 for u in [0,1]:seam(torso,'hide',lambda v:pocket(u,v),.0026)
 seam(torso,'vellum',lambda u:pocket(u,1),.002)
 seam(torso,'hide',lambda u:pocket(u,.78+.13*abs(u-.5)*2),.005)
 stud(torso,'gold',pocket(.5,.83),.007)
 if s==1:
  for i in range(3):seam(torso,'gold',lambda u:pocket(.2+u*.6,.3+.094*i),.0025)
 # Rolled high collar
 def collar(u,v):
  a=.39+u*2.76
  return s*(.132+.02*v)*sin(a),.414+.082*v-.052*(1-u)**2,-(.132+.024*v)*cos(a)
 clothStrip(torso,'hide',collar,24,8,s<0)
 seam(torso,'vellum',lambda u:collar(u,1),.006)
 seam(torso,'gold',lambda v:collar(0,v),.003)
 # Gauntlet tapers to the knuckles.
 for i in range(3):
  v=-.08-.04*i
  if s==1:band(fore,'plate' if i==0 else 'denim',v,.061-i*.002,.066-i*.002,.017,n=18)
  band(fore,'rivet' if i==1 else 'hide',v-.015,(.06 if s>0 else .053)-.003*i,(.068 if s>0 else .054)-.003*i,.006,n=18)
 if s==1:
  for m,y,w,r in [('trim',-.133,.048,.072),('chrome',-.124,.04,.074),('gold',-.123,.033,.081),('denim',-.123,.027,.087),('energy',-.123,.019,.091)]:
   ell(fore,m,0,y,-r,w,w,.009,16)
  for i in range(3):cord(fore,'energy',(-.015,-.177-i*.012,-.06),(.015,-.177-i*.012,-.06),.0024)
 ell(fore,'trim',0,-.283,-.018,.041,.035,.021)
 for j in range(4):
  stud(fore,'chrome',((j-1.5)*.018,-.306,-.036),.008)
 # A soft gusset over the hip breaks up the hard joint line.
 band(hips,'denim',-.012,.166,.119,.046,n=28)
 stitch(hips,'hide',mirror(s,[(.047,.016,-.11),(.127,-.075,-.098),(.163,-.088,-.053)]),.013)
 for i in range(2):
  y=-.119-i*.112
  band(obj('thigh'+k),'denim',y,.088,.11,.009,0,-.007,20)
# Wound bias-cut linen with selvage, gathered folds and a lower front drape.
for i in range(4):
 def wrap(u,v):
  a=u*2*pi
  edge=sin(a*3+.6*i)*.005+sin(2*a-1.2*i)*.008
  r=.124-.012*i+.011*sin(v*pi)+.004*sin(a*4+v*2.3)+.007*sin(a*2+i*.6)
  y=.433+.017*i+.04*v-.044*cos(a)+.026*sin(a+i*.66)+edge
  return r*sin(a),y,-r*cos(a)-.012
 clothStrip(torso,'cloth' if i!=1 else 'lining',wrap,64,12)
 seam(torso,'lining' if i!=3 else 'thread',lambda u:wrap(u,.96),.0013,62)
def sash(u,v):
 x=.11-.245*v+(u-.5)*.04
 y=.11+.326*v+.029*(u-.5)
 return jacket(x,y,-1,.032+.032*v**4)
clothStrip(torso,'hide',sash,8,30,True)
for u in [.05,.95]:seam(torso,'thread',lambda v:sash(u,v),.0016,40)
for v in [.545,.63]:
 seam(torso,'rivet',lambda u:sash(u,v),.006)
for u in [0,1]:seam(torso,'rivet',lambda v:sash(u,.545+v*.085),.004)

# Fired ceramic brow, temple hinges and flared pilot cowl. Slots in the
# outer rim expose the brass gasket behind the lens.
pigment('porcelain','e8dfca' if not male else '758e9e',.36,.36)
pigment('carbon','222737',.52,.52)
pigment('patina','75513a',.5,.58)
pigment('pinstripe','c6985c',.43,.46)
# Slim flying goggles fold with the existing optical pivot.
for sign in [-1,1]:
 for mat,h in [('carbon',.009),('chrome',.004)]:
  strand(goggles,mat,mirror(sign,[(.087,.002,-.058),(.097,.003,-.045),(.101,-.005,-.028),(.092,-.011,.003)]),[h*.8,h,h*.65,h*.35])
# Raised yoke cut across the back of the jacket. Keep the wing hinge clear.
for sign in [-1,1]:
 def yoke(u,v):
  y=.302+.122*v+.043*u
  x=sign*(.028+.133*u)
  return jacket(x,y,1,.016)
 clothStrip(torso,'hide',yoke,13,12,sign>0)
 seam(torso,'thread',lambda u:yoke(u,.1),.002)
# Boot soles with heel jets, brushed ceramic shin guards and visible tread.
for s in [-1,1]:
 k='R' if s==1 else 'L'
 foot=obj('foot'+k); calf=obj('shin'+k);arm=obj('arm'+k)
 for j in range(7):
  zz=-.153+j*.032
  for side in [-1,1]:
   cord(foot,'carbon',(.041*side,-.11,zz),(.057*side,-.107,zz+.011),.008)
 for mat,r,h in [('carbon',.044,-.11),('gold',.039,-.114),('energy',.032,-.117),('visor',.023,-.12),('energy',.014,-.123)]:
  band(foot,mat,h,r,r,.004,0,.01,22)
 for i in range(3):
  band(foot,'energy',-.114,.029,.009,.004,0,-.067-i*.032,12)
 def shin(u,v,bump=0):
  a=(u-.5)*5.63
  shape=.069+.005*cos(v*3)+bump
  return (shape*sin(a),-.19+.089*v-.022*cos(a)*(1-v)+.008*cos(a*4)*v,.01-(shape+.01)*cos(a))
 clothStrip(calf,'porcelain',shin,32,10,True)
 for v,m,r in [(0,'hide',.007),(.12,'gold',.002),(.91,'rivet',.002),(1,'carbon',.006)]:
  seam(calf,m,lambda u:shin(u,v,.002),r,34)
 for u in [.08,.32,.68,.92]: stud(calf,'gold',shin(u,.67,.003),.005)
 # Rolled canvas turnbacks exposing the forearm.
 for i in range(3):
  def turnback(u,v):
   a=2*pi*u
   w=.068+.009*sin(pi*v)+.004*sin(a*3+2*i)
   return (w*cos(a),-.241+.019*i+.029*v+.009*sin(a*2+v*.38)+.003*sin(6*a),w*1.09*sin(a))
  clothStrip(arm,'vellum' if i!=1 else 'thread',turnback,34,7)
  seam(arm,'patina',lambda u:turnback(u,.96),.0018,36)
 # Individual slanted harness tabs, strap keepers and double-stitched belt.
 for j in range(5):
  a=s*(.36+j*.55)
  def bp(t,w):return ((.178+w)*sin(a+t),.061,-(.13+w)*cos(a+t))
  band(hips,'hide',.057,.021,.016,.047,bp(0,0)[0],bp(0,0)[2],12)
  stud(hips,'rivet',bp(0,.014),.006)
  seam(hips,'thread',lambda q:(bp(.52*q,0)[0],.085,bp(.52*q,0)[2]),.0016,9)
 # Hand-cut layered wing cases and a feather vane on the back.
 wing=obj('wing'+k)
 wing.scale.x=.95
 wing.scale.y=.81
 for m,z,scale in [('hide',.073,1),('porcelain',.078,.93),('pinstripe',.084,.73)]:
  outline=[(.004,-.01),(.055,-.02),(.121,-.176),(.094,-.244),(.046,-.19),(.005,-.111)]
  pts=[(s*(.061+(x-.061)*scale),-.12+(y+.12)*scale,z) for x,y in outline]
  if m=='pinstripe':
   seam(wing,m,lambda u:(s*(.019+.067*u),-.057-.137*u,.09),.0024)
  else:panel(wing,m,pts,.006,'patina' if m=='porcelain' else None)
 for i in range(3):
  y=-.116-.024*i
  stitch(wing,'carbon',mirror(s,[(.052+i*.01,y,.088),(.087+.008*i,y-.004,.088)]),.005)
 for j in range(2):
  stud(wing,'rivet',(s*(.03+j*.052),-.051-.161*j,.092),.006)
 # Ripstop seams contour the seat and thigh.
 leg=obj('thigh'+k)
 for offset in [0,.0055]:
  seam(leg,'pinstripe',lambda v:(s*(.019+.042*v+offset),-.012-.33*v,.091-.02*v-.019*v*v),.0016)
 # Soft waxed-canvas epaulettes with angled protective lames and bound edges.
 def plate(u,v,t=0):
  a=(u-.5)*3.46
  e=.23+v*(1.54+.31*cos(2*a))
  w=.09+t+(.006 if male else 0)
  return (s*(.003+w*sin(e)*cos(a)),.006+w*.76*cos(e)-v*.016,w*1.13*sin(e)*sin(a))
 clothStrip(arm,'hide',plate,26,14,s>0)
 for layer in range(2 if male or s==1 else 1):
  def scale(u,v):return plate(.035+.93*u,.015+layer*.405+v*.46,.005+.005*(1-layer))
  clothStrip(arm,'porcelain' if layer==0 else 'carbon',scale,24,7,s>0)
  for v,m in [(.92,'pinstripe'),(.99,'patina')]:
   seam(arm,m,lambda u:scale(u,v),.0019,26)
  for u in [.12,.88]:stud(arm,'rivet',scale(u,.74),.004)
 # Brush-stitched black chevrons and a small enamel service badge.
 for j in range(2):
  seam(arm,'thread',lambda u:plate(.35+.3*u,.62+j*.082+.08*abs(2*u-1),.009),.0025,14)
 stud(arm,'rivet',plate(.5,.22,.013),.006)
 # Gathered fabric between armband and cuff.
 for j in range(3):
  def tuck(u,v):
   a=2*pi*u
   r=.074+.004*cos(a*3+v)+.004*sin(v*pi)
   return (r*cos(a),-.178+.031*j+.031*v+.012*cos(a*2+.73*j),r*sin(a))
  clothStrip(arm,'denim',tuck,26,6)
# A recessed turbine with fine radial vanes rather than a uniform disc.
for m,z0,r,d in [('carbon',.18,.098,.008),('gold',.19,.092,.0035),('chrome',.192,.078,.004),('energy',.198,.064,.003),('carbon',.193,.042,.006)]:
 seam(torso,m,lambda u:(r*cos(u*pi*2),.326+r*sin(u*pi*2),z0),d,60)
for i in range(24):
 a=i*pi/12
 chord=lambda t,r:(r*cos(t),.326+r*sin(t),.194)
 cord(torso,'rivet' if i%3 else 'chrome',chord(a,.079),chord(a+.078,.094),.0022)
# A cross-body utility holster and gloves with separate knuckle panels.
for s in [-1,1]:
 k='R' if s==1 else 'L';fore=obj('fore'+k)
 for i in range(4):
  h=-.216-.019*i
  band(fore,'carbon' if i%2 else 'hide',h,.041,.047,.012,n=20)
 for j in range(4):
  x=(j-1.5)*.019
  strand(fore,'carbon',[(x,-.295,-.023),(x,-.327,-.024),(x,-.35,-.015)],[.01,.011,.006])
  stud(fore,'rivet',(x,-.317,-.032),.005)

# Merge rigid material pieces per joint, preserve each articulation.
for j in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
 if j.type!='EMPTY':continue
 parts=[p for p in j.children if p.type=='MESH']
 if not parts:continue
 bpy.ops.object.select_all(action='DESELECT')
 for p in parts:p.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
 parts[0].name=j.name+'Shell'
# Bake seam shadows into exported vertex colours in bind pose. Sample short
# hemispherical rays, excluding the moving arms from torso casts.
from mathutils.bvhtree import BVHTree
from mathutils import Vector
bpy.context.view_layer.update()
def region(o):
 name=o.parent.name
 if name[:-1] in ['arm','fore','thigh','shin','foot']:return name[-1]+('arm' if name[:-1] in ['arm','fore'] else 'leg')
 return 'body'
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
for group in sorted(set(region(o) for o in meshes)):
 objs=[o for o in meshes if region(o)==group]
 verts=[];faces=[]
 for o in objs:
  offset=len(verts)
  verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
  faces.extend([offset+i for i in p.vertices] for p in o.data.polygons)
 tree=BVHTree.FromPolygons(verts,faces)
 for o in objs:
  mesh=o.data
  cols=mesh.color_attributes.new(name="COLOR_0", type='BYTE_COLOR',domain='POINT')
  mesh.color_attributes.active_color=cols
  mat=o.matrix_world.to_3x3().inverted().transposed()
  for v in mesh.vertices:
   n=(mat @ v.normal).normalized()
   if n.length<.1:n=Vector((0,0,1))
   x=n.orthogonal().normalized();y=n.cross(x).normalized()
   p=o.matrix_world @ v.co+n*.0013
   shadow=0
   for i in range(12):
    a=i*2.39996;z=(i+.5)/12
    d=n*z+(x*cos(a)+y*sin(a))*math.sqrt(1-z*z)
    hit=tree.ray_cast(p,d,.054)[3]
    if hit is not None:shadow+=(1-hit/.054)**.65
   brightness=max(.36,1-shadow/12*(.40 if o.parent.name=="head" else .74))
   cols.data[v.index].color=(brightness,brightness,brightness,1)

bpy.ops.wm.save_as_mainfile(compress=True, filepath=root+'/assets-source/'+model+'.blend')
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/'+model+'.glb',export_format='GLB',export_animations=False,export_image_format="AUTO",export_vertex_color='ACTIVE')
