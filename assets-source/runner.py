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
 if len(pts)<=6 and max(widths)>.004:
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
def smooth(y,knots):
 # Interpolate soft anatomical contours, keeping visible creases at the lips.
 for j in range(1,len(knots)):
  if y<=knots[j][0]:
   a,b=knots[j-1:j+1];t=(y-a[0])/(b[0]-a[0])
   return tuple(p+(q-p)*t for p,q in zip(a[1:],b[1:]))
 return knots[-1][1:]
def faceDepth(x,y):
 g=lambda u,v: math.exp(-(u*u+v*v))
 a=abs(x)
 bridge=.012*g(x/.010,(y-.091)/.034)+.016*g(x/.010,(y-.071)/.009)
 cheek=.006*g((a-.046)/.021,(y-.081)/.016)
 sockets=.007*g((a-.033)/.022,(y-.111)/.017)
 brow=.004*g((a-.032)/.029,(y-.13)/.012)
 return bridge+cheek+brow-sockets
knots=[(0,.017,.035,-.053),(.005,.027,.043,-.051),(.016,.044,.057,-.04),(.027,.048 if not male else .059,.067,-.029),(.045,.056 if not male else .064,.079,-.021),(.062,.062 if not male else .07,.086,-.011),(.084,.075,.094,-.004),(.106,.076,.095,-.003),(.132,.078,.096,0),(.16,.081,.09,.005),(.19,.072,.079,.004),(.212,.046,.05,.009),(.222,.001,.001,0)]
vs=[];fs=[]
for i in range(61):
 y=i*.222/60
 w,d,offset=smooth(y,knots)
 for j in range(72):
  a=j*pi/36; x=w*sin(a);z=offset-d*cos(a)
  if cos(a)>0:
   z-=faceDepth(x,y)*cos(a)**.4
   z-=.006*sin(a*2)**2*cos(a)
  vs.append((x,y,z))
  if i>0:
   l=(i-1)*72+j;u=(i-1)*72+(j+1)%72
   fs.append([l,l+72,u+72,u])
piece(head,'skin',vs,fs)
for s in [-1,1]:
 ell(head,'skin',s*.075,.085,.002,.014,.029,.018)
 ell(head,'shadow',s*.084,.083,-.003,.005,.015,.009)
 ell(head,'rivet',s*.08,.063,-.008,.004,.006,.005)
 ell(head,'skin',s*.009,.068,-.104,.008,.005,.006)
 ell(head,'shadow',s*.008,.066,-.11,.003,.0015,.002)
 # Almond eyelids built around the spherical iris.
 def trace(pts,m,ww):
  strand(head,m,mirror(s,pts),ww)
 trace([(.010,.106,-.095),(.022,.114,-.095),(.035,.117,-.091),(.049,.116,-.081),(.057,.113,-.074)],'lashes',[.0003,.0018,.0022,.002,.0002])
 trace([(.011,.106,-.094),(.022,.103,-.095),(.035,.101,-.09),(.046,.105,-.083),(.054,.112,-.074)],'shadow',[.0002,.0009,.001,.0008,.0001])
 eye=[]
 for j in range(15):
  t=j/14;xx=.011+.043*t; mid=.106+.006*t
  z=-.093-.007*sin(t*pi)+.017*t*t
  for k in range(3):
   eye.append((s*xx,mid+(.008 if k==2 else -.006 if k==0 else 0)*sin(t*pi),z+abs(k-1)*.001))
 ef=[]
 for j in range(14):
  for k in range(2):
   i=j*3+k;order=[i,i+1,i+4,i+3];ef.append(order if s>0 else order[::-1])
 piece(head,'whites',eye,ef)
 # Seat the pupils directly on the whites. The arcs wrap towards the temple.
 for material,cx,cy,radius,offset in [('iris',.032,.11,.0076,.00045),('brow',.032,.11,.0045,.00087),('catchlight',.032-s*.0023,.1125,.0017,.0013)]:
  disc=[];quads=[]
  for row in range(13):
   an=pi*(row/12-.5)
   x=cx+radius*sin(an);t=(x-.011)/.043
   top=sin(t*pi)*.008;bottom=sin(t*pi)*.006
   mid=.106+.006*t
   for col in range(7):
    y=max(mid-bottom,min(mid+top,cy+radius*cos(an)*(col/3-1)))
    z=-.093-.007*sin(t*pi)+.017*t*t+.001*abs(y-mid)/(top if y>=mid else bottom)-offset
    disc.append((s*x,y,z))
    if row and col:
     a=row*7+col;order=[a-8,a-7,a,a-1]
     quads.append(order if s>0 else order[::-1])
  piece(head,material,disc,quads)
 trace([(.011,.107,-.096),(.021,.113,-.099),(.032,.116,-.097),(.045,.116,-.091),(.057,.114,-.079)],'brow',[.0005,.0018,.002,.0022,.0001])
 trace([(.009,.126,-.099),(.019,.127,-.102),(.037,.133,-.096),(.051,.133,-.085),(.061,.127,-.071)],'brow',[.001,.0048 if male else .0032,.0047 if male else .0035,.0026,.0002])
 if not male:
  for j in range(3):
   x=.04+.004*j
   ell(head,'shadow',s*x,.083+.002*sin(j*5),-.092+j*.003,.0009,.001,.0014,8)
 trace([(0,.043,-.101),(.006,.045,-.101),(.014,.044,-.099),(.022,.0445,-.096)],'lip',[.0026,.003,.0024,.0002])
 trace([(0,.037,-.1),(.01,.038,-.099),(.02,.043,-.095)],'lip',[.0038,.0028,.0004])
 trace([(0,.041,-.103),(.01,.041,-.102),(.022,.044,-.095)],'shadow',[.0009,.001,.0001])
# Swept, asymmetric hair with side locks and tied high crown for Lyra.
loft(head,'hair',[(.042,.047,.036,0,.061),(.091,.08,.076,0,.041),(.139,.085,.091,0,.024),(.168,.088,.105,0,.004),(.208,.076,.089,0,.009),(.23,.048,.072,0,.021),(.244,.012,.018,0,.025)],36)
for i in range(42):
 a=i*pi/21;u=cos(a);v=sin(a)
 h=.123-.059*v+.012*sin(i*9)
 strand(head,'hair' if i%5 else 'locks',[(.089*u,h,.105*v+.017),(.084*u,.17-.02*v,.104*v+.015),(.067*u-.006,.202,.088*v+.017),(.04*u-.017,.236,.045*v+.043),(.024*u-.016,.246+.017*sin(i*4),.108 if not male else .069+.021*v)], [.0007,.012,.018,.021,.002])
for s in [-1,1]:
 for i in range(1 if male else 3):
  x=.079+i*.002
  strand(head,'hair' if i%2 else 'hair',mirror(s,[(.055,.201,-.066),(x,.155,-.056),(x-.005,.117,-.049),(.068,.065,-.071),(.071,.021+.008*i,-.081)]),[.014,.011,.006,.004,.0002])
if male:
 for i in range(18):
  x=.076*sin(i*15)
  strand(head,'locks' if i%6==0 else 'hair',[(x,.167,-.064),(x-.008,.211,-.067),(.83*x+.004,.246+sin(i)*.012,-.032),(.63*x+.03,.253+.014*cos(i),.022),(.043+x*.43,.229+.017*sin(i*2),.08)],[.01,.017,.022,.015,.001])
 for s in [-1,1]:
  for i in range(19):
   t=i/18
   x=.058*t
   y=.004+.03*t*t
   z=-.091+.038*t*t
   strand(head,'brow',mirror(s,[(x,y+.013,z-.004),(x,y,z),(x*.94,y-.004-.001*sin(i),z+.008)]),[.003,.004,.0005])
else:
 band(tail,'gold',.003,.035,.027,.028,0,.01)
# The lenses pivot down from the brow at takeoff.
goggles=joint('goggles',head,0,.117,0)
for s in [-1,1]:
 for m,r,x in [('trim',.042,.087),('rivet',.035,.094),('denim',.028,.099),('chrome',.021,.100),('trim',.018,.103),('energy',.009,.107)]:
  ell(head,m,s*x,.117,.001,.012,r,r,18)
 stitch(head,'hide',mirror(s,[(.053,.026,-.04),(.079,.079,-.029),(.091,.114,-.002)]),.006)
for m,e in [('trim',0),('gold',.002),('lens',.004)]:
 vs=[];fs=[]
 for i in range(41):
  a=(i-20)*.071
  for j in range(7):
   t=(j-3)/3
   w=.044-.012*abs(a)*.48-.014*math.exp(-(a/.18)**2)-e*1.25
   vs.append(((.097+e)*sin(a),w*t-.008+.009*abs(a),-(.131+e-.006*t*t)*cos(a)))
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
 torso.scale.x=1.055;hips.scale.x=1.045;head.scale.x=.971
else:
 torso.scale.x=.902;hips.scale.x=1.018;head.scale.x=1.062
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
 # Lapped shoulder armor hugs the shoulder rather than cutting across the arm.
 def cap(u,v,offset=0):
  a=(u-.5)*3.58
  angle=.12+v*(1.98+.28*cos(a*2))
  r=.093+offset+(.011 if male else 0)
  return (s*(.005+r*sin(angle)*cos(a)),.002+r*.88*cos(angle),r*1.12*sin(angle)*sin(a))
 clothStrip(arm,'plate',cap,22,13,s<0)
 for v,m,r in [(.1,'chrome',.003),(.93,'rivet',.0035),(1,'denim',.006)]:
  seam(arm,m,lambda u:cap(u,v,.002),r)
 for q in [0,1]:
  seam(arm,'hide',lambda v:cap(q,v),.004)

 for q in [.1,.9]:stud(arm,'rivet',cap(q,.82,.005),.006)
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
# Scarf wraps rise on the shoulder and dip asymmetrically under the jaw.
for i in range(5):
 def wrap(u,v):
  a=u*2*pi
  r=.146-i*.015+.008*sin(v*pi)+.004*sin(a*4+v)
  y=.416+.022*i+.057*v-.015*cos(a)+.018*sin(a+.72*i)
  return r*sin(a),y,-r*cos(a)-.017
 clothStrip(torso,'cloth' if i!=1 else 'lining',wrap,46,7)
 seam(torso,'lining' if i!=4 else 'thread',lambda u:wrap(u,.94),.0022,54)
def sash(u,v):
 x=.11-.245*v+(u-.5)*.04
 y=.11+.326*v+.029*(u-.5)
 return jacket(x,y,-1,.022+.038*v**4)
clothStrip(torso,'hide',sash,8,30)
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
def shell(u,v,thick=0):
 a=(u-.5)*5.38
 r=.101+.004*sin(3*v)+thick
 front=math.exp(-(a/.86)**2)
 yy=.132+.058*v+.007*sin(abs(a)*3.4)+.016*front+.004*cos(5*a)*(1-v)
 return (r*sin(a),yy,-(r+.013+.016*front)*cos(a)+.007)
clothStrip(head,'porcelain',shell,60,10,True)
for v,m,r in [(0,'carbon',.006),(.11,'rivet',.0023),(.88,'gold',.0015),(1,'carbon',.005)]:
 seam(head,m,lambda u:shell(u,v,.0015),r,66)
for sign in [-1,1]:
 for i in range(4):
  u=.5+sign*(.135+.061*i)
  seam(head,'patina',lambda v:shell(u+.014*sign*v,v,.0018),.0014,8)
  stud(head,'rivet',shell(u+.024*sign,.71,.003),.0036)
 # Earphones are turned, fluted discs.
 for mat,x,rad in [('carbon',.093,.049),('gold',.102,.043),('chrome',.109,.036),('carbon',.114,.03),('rivet',.119,.022),('energy',.121,.015)]:
  ell(head,mat,sign*x,.12,.001,.007,rad,rad,20)
 for i in range(12):
  a=i*pi/6
  stud(head,'patina',(sign*.111,.12+.039*cos(a),.001+.039*sin(a)),.003)
 for i in range(3):
  a=.13+i*.019
  seam(head,'carbon',lambda v:shell(.5+sign*(.21+v*.038+a*.24),.34+.14*i,.004),.002)
 # Draw the jaw guard into the ear housing.
 for m,r,off in [('carbon',.013,0),('porcelain',.008,.009)]:
  strand(head,m,mirror(sign,[(.095+off,.103,.023),(.081+off,.053,-.023),(.056+off,.012,-.064),(.024+off,.004,-.089)]),[r,r,r*.75,r*.05])
# An enamel flight chevron sits above the optical seal.
for m,f,z in [('carbon',1,-.125),('rivet',.77,-.128),('visor',.54,-.131)]:
 pts=[(-.023,.012),(0,.006),(.023,.012),(0,-.015)]
 panel(head,m,[(u*f,.183+v*f,z) for u,v in pts],.002)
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
 # Triangular socket on a bevelled shoulder shell.
 def plate(u,v,t=0):
  a=(u-.5)*3.61
  e=.15+v*(1.69+.4*cos(2*a))
  w=.096+t+(.009 if male else 0)
  return (s*(.005+w*sin(e)*cos(a)),.006+w*.89*cos(e),w*1.12*sin(e)*sin(a))
 clothStrip(arm,'porcelain',plate,26,14,s<0)
 for v,m,r in [(.12,'rivet',.002),(.89,'pinstripe',.0019),(.987,'carbon',.004)]:
  seam(arm,m,lambda u:plate(u,v,.003),r,26)
 for q in [.12,.88]:
  stud(arm,'rivet',plate(q,.81,.004),.005)
 for m,k1,t in [('carbon',1,.005),('gold',.81,.007),('visor',.56,.009)]:
  o=[(.5,.345),(.637,.625),(.5,.84),(.363,.625)]
  piece(arm,m,[plate(.5+k1*(u-.5),.61+k1*(v-.61),t) for u,v in o]+[plate(.5,.61,t+.008)],[[i,(i+1)%4,4] if s>0 else [4,(i+1)%4,i] for i in range(4)])
 stud(arm,'energy',plate(.5,.61,.018),.008)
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

bpy.ops.wm.save_as_mainfile(filepath=root+'/assets-source/'+model+'.blend')
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/'+model+'.glb',export_format='GLB',export_animations=False,export_vertex_color='ACTIVE')
