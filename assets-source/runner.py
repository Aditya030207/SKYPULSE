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
for name,col in zip('suit trim plate gold cloth energy hair visor skin'.split(),['19233a','39465b','eee5cd','d88b30','ff6815','00faff','281827','066c85','bc7353']):
 if male:col={'suit':'111b28','plate':'94babe','cloth':'248587','visor':'103346','skin':'8c4e34','hair':'170f12'}.get(name,col)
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
head=joint('head',torso,0,.557,-.021)
tail=joint('tail',head,0,.167,.101)
sc=joint('scarf',torso,-.081,.512,.098)
loft(hips,'suit',[(-.121,.084,.069),(-.074,.157,.104),(-.022,.164,.111),(.06,.143,.098)],28)
fold(torso,'suit',[(-.025,.149,.097),(.085,.131,.097,0,0,.5),(.143,.124,.089),(.255,.151,.109),(.352,.178,.125,0,-.012),(.43,.19,.093),(.482,.079,.062)])
loft(torso,'skin',[(.443,.063,.056),(.544,.051,.052,0,-.009),(.608,.056,.061,0,-.014)],24)
fold(torso,'linen',[(.117,.152,.11,0,0,1),(.138,.155,.111,0,0,.7),(.156,.144,.104,0,0,.7),(.187,.15,.105,0,0,1),(.204,.142,.104,0,0,.5),(.29,.173,.121,0,-.009,.3),(.345,.189,.132,0,-.009),(.405,.2,.121),(.455,.163,.092),(.488,.091,.078)])
band(torso,'hide',.12,.155,.112,.011,n=26)
band(hips,'hide',.035,.161,.113,.031,n=22)
for y in [.012,.056]:band(hips,'trim',y,.163,.115,.005,n=24)
panel(hips,'edge',[(-.035,.065,-.115),(.035,.065,-.115),(.035,.011,-.115),(-.035,.011,-.115)],.007,'trim')
band(torso,'hide',.474,.14,.122,.033,n=24)
for i in range(4):
 fold(torso,'cloth' if i!=1 else 'lining',[(.458+.017*i,.105,.097,0,-.013,1),(.476+.017*i,.128-.009*i,.114-.005*i,.005*i,-.006,1),(.503+.015*i,.09,.083,.003*i,-.019,.5)])
# Sculpted jaw, nose and mouth under a wraparound flight visor.
loft(head,'skin',[(0,.023,.027,0,-.062),(.009,.034,.039,0,-.056),(.031,.054,.062,0,-.037),(.059,.069,.079,0,-.018),(.093,.077,.09,0,-.007),(.162,.078,.09),(.196,.06,.075),(.211,.024,.03)],32)
loft(head,'skin',[(.056,.011,.006,0,-.096),(.061,.014,.01,0,-.099),(.087,.007,.008,0,-.095)],16)
stitch(head,'hide',[(-.017,.037,-.096),(0,.035,-.101),(.018,.037,-.096)],.0019)
loft(head,'hair',[(.052,.053,.053,0,.045),(.094,.084,.085,0,.025),(.15,.091,.102,0,.013),(.195,.078,.086,0,.017),(.22,.045,.06,0,.018),(.228,.008,.01,0,.02)],28)
for i in range(32):
 a=i*pi/16;x=cos(a);z=sin(a)
 loft(head,'hair',[(.093-.035*z+.016*sin(i*12),.002,.004,.09*x,.114*z+.022),(.146,.016,.02,.083*x,.104*z+.017),(.2,.016,.017,.057*x,.074*z+.027),(.229+.008*sin(i*7),.007,.012,.033*x,.034*z+.035),(.201,.002,.004,.018*x,.101)],8)
band(tail,'hide',.003,.035,.027,.028,0,.01)
# Swept brow, peaked crown and narrow gold bezel
for mat,rows in [('trim',[(.07,.079,.091,0,-.024),(.096,.094,.115,0,-.011),(.145,.094,.116,0,-.009),(.162,.088,.108,0,-.01)]),('visor',[(.073,.076,.095,0,-.024),(.091,.09,.117,0,-.013),(.124,.097,.122,0,-.01),(.149,.094,.119,0,-.009)]),('plate',[(.145,.093,.12,0,-.011),(.157,.099,.124,0,-.01),(.192,.083,.092,0,-.009),(.218,.058,.067,0,-.009),(.232,.026,.033)])]:loft(head,mat,rows,32)
panel(head,'linen',[(-.021,.151,-.137),(.021,.151,-.137),(.017,.203,-.09),(0,.23,-.056),(-.017,.203,-.09)],.003)
for s in [-1,1]:
 stitch(head,'gold',mirror(s,[(0,.075,-.121),(.045,.077,-.115),(.074,.093,-.095),(.09,.13,-.059)]),.003)
 stitch(head,'edge',mirror(s,[(0,.137,-.134),(.048,.14,-.12),(.085,.142,-.084)]),.002)
 stitch(head,'trim',mirror(s,[(.047,.018,-.059),(.075,.071,-.046),(.091,.114,-.02)]),.008)
 band(head,'gold',.119,.018,.041,.035,s*.094,-.002,14)
 band(head,'trim',.118,.014,.032,.028,s*.104,-.003,12)
 # Jacket lapels, asymmetrical utility harness, turned up collar
 panel(torso,'plate',mirror(s,[(.086,.46,-.094),(.172,.421,-.085),(.149,.351,-.112),(.121,.173,-.091),(.064,.153,-.102),(.055,.314,-.144)]),.011,'hide')
 panel(torso,'linen',mirror(s,[(.071,.419,-.118),(.145,.394,-.108),(.122,.374,-.129),(.076,.385,-.141)]))
 panel(torso,'linen',mirror(s,[(.061,.439,-.122),(.13,.53,-.107),(.16,.51,-.064),(.166,.429,-.078),(.102,.391,-.134)]),.007,'thread')
 stitch(torso,'hide',mirror(s,[(.048,.104,.095),(.135,.244,.071),(.158,.39,.081),(.143,.453,.045),(.127,.441,-.089)]),.019)
 for y in [.024,.071]:band(hips,'hide',y,.047,.046,.032,s*.149,.047,8)
 disk(hips,'gold',.095,.05,.009,.15*s)
stitch(torso,'hide',[(-.14,.447,-.097),(-.058,.351,-.154),(.033,.27,-.136),(.128,.16,-.096)],.021)
stitch(torso,'thread',[(-.14,.447,-.119),(-.058,.351,-.176),(.033,.27,-.158),(.128,.16,-.118)],.0016)
for m,z,r in [('trim',.118,.119),('plate',.135,.108),('hide',.144,.092),('trim',.153,.086),('energy',.158,.07),('visor',.162,.059),('energy',.165,.031)]:disk(torso,m,z,.326,r)
for i in range(8):
 a=i*pi/4;disk(torso,'gold',.165,.326+.098*sin(a),.006,.098*cos(a))
for s in [-1,1]:
 k='R' if s>0 else 'L'
 arm=joint('arm'+k,torso,s*.195,.419,0)
 fore=joint('fore'+k,arm,0,-.292,0)
 fold(arm,'linen',[(-.236,.05,.053,0,0,.6),(-.217,.058,.065,0,0,.9),(-.196,.066,.066,0,0,1),(-.169,.062,.058,0,.002,.9),(-.147,.069,.068,0,.006,.7),(-.089,.074,.072,0,0,.35),(-.043,.078,.083),(.022,.073,.076),(.058,.045,.045),(.065,.002,.004)])
 for i in range(3):band(arm,'plate' if i==1 else 'linen',-.204-i*.013,.065,.064,.011,n=22)
 panel(arm,'plate',mirror(s,[(-.071,.046,-.048),(.016,.064,-.042),(.076,.012,-.04),(.083,-.066,-.029),(.05,-.049,-.067),(.008,.003,-.085),(-.057,.014,-.07)]),.006,'trim')
 panel(arm,'plate',mirror(s,[(-.069,.042,.046),(.006,.064,.041),(.077,.014,.04),(.082,-.06,.034),(.027,-.031,.079),(-.059,.016,.073)]),.006,'trim')
 loft(arm,'skin',[(-.319,.036,.038),(-.285,.043,.042),(-.244,.043,.049),(-.182,.055,.053)],24)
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
 leg=joint('thigh'+k,hips,s*.087,-.055,0);boot=joint('shin'+k,leg,0,-.432,0)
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
 torso.scale.x=1.146;hips.scale.x=1.025;head.scale.x=.936
 for k in ['L','R']:
  band(obj('arm'+k),'trim',.003,.084,.087,.022,n=18)
  band(obj('arm'+k),'plate',.027,.079,.085,.019,n=18)

# Lapel piping, belt keeper, pilot insignia and boot toe caps.
for s in [-1,1]:
 k='R' if s==1 else 'L'
 for y in [.207,.285,.361]:
  disk(torso,'gold',-.15 if y>.27 else -.129,y,.005,s*(.073 if y>.27 else .079))
 stitch(torso,'trim',mirror(s,[(.065,.17,-.124),(.063,.276,-.153),(.058,.35,-.156),(.134,.505,-.114)]),.004)
 panel(torso,'linen',mirror(s,[(.124,.262,-.126),(.129,.324,-.139),(.071,.32,-.162),(.07,.25,-.139)]),.003,'hide')
 panel(torso,'trim',mirror(s,[(.128,.303,-.147),(.131,.325,-.148),(.072,.326,-.17),(.073,.309,-.17),(.102,.292,-.16)]),.003,'gold')
 disk(torso,'gold',-.164,.307,.004,.104*s)
 for y in [.019,.047]:
  band(hips,'trim',y,.018,.021,.014,s*.079,-.104,6)
 boot=obj('foot'+k)
 panel(boot,'trim',[(-.056,-.048,-.128),(.056,-.048,-.128),(.04,-.062,-.169),(-.038,-.062,-.17)],.009,'thread')
 for j in range(4):
  stitch(boot,'suit',[(-.034,.028-j*.016,-.066-j*.019),(.034,.017-j*.016,-.076-j*.019)],.005)
  stitch(boot,'suit',[(.034,.028-j*.016,-.066-j*.019),(-.034,.017-j*.016,-.076-j*.019)],.005)
 for j in range(3):
  stitch(obj('shin'+k),'trim',[(-.041,-.247-j*.023,-.065),(0,-.254-j*.023,-.078),(.041,-.247-j*.023,-.065)],.004)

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
   for i in range(14):
    a=i*2.39996;z=(i+.5)/14
    d=n*z+(x*cos(a)+y*sin(a))*math.sqrt(1-z*z)
    hit=tree.ray_cast(p,d,.054)[3]
    if hit is not None:shadow+=(1-hit/.054)**.65
   brightness=max(.24,1-shadow/14*.91)
   cols.data[v.index].color=(brightness,brightness,brightness,1)

bpy.ops.wm.save_as_mainfile(filepath=root+'/assets-source/'+model+'.blend')
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/'+model+'.glb',export_format='GLB',export_animations=False,export_vertex_color='ACTIVE')
