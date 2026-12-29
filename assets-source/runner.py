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
hips=joint('hips',None,0,.964);torso=joint('chest',hips,0,.015)
loft(hips,'suit',[(-.135,.128,.086),(-.08,.19,.131),(-.015,.184,.13),(.08,.145,.101)])
loft(torso,'suit',[(0,.14,.105),(.14,.139,.104),(.3,.197,.14,0,-.014),(.406,.216,.121),(.47,.105,.082)])
for i in range(3):band(torso,'trim',.09+i*.045,.147+i*.008,.111+i*.004,.015)
band(hips,'gold',.017,.187,.135,.036);band(hips,'suit',.02,.192,.139,.023)
band(torso,'trim',.38,.217,.144,.081)
band(torso,'cloth',.477,.154,.149,.041);band(torso,'gold',.509,.133,.132,.012)
for m,z,r in [('suit',.137,.157),('gold',.163,.135),('trim',.181,.12),('energy',.199,.092),('visor',.206,.073),('energy',.216,.045)]:disk(torso,m,z,.319,r)
head=joint('head',torso,0,.509)
loft(head,'suit',[(0,.065,.08,0,-.04),(.066,.121,.133),(.182,.137,.153),(.25,.111,.114),(.27,.078,.101)])
loft(head,'visor',[(.048,.098,.094,0,-.046),(.097,.144,.164,0,-.014),(.181,.148,.17,0,-.012),(.201,.14,.15)],16,flat=True)
band(head,'gold',.185,.155,.182,.008)
loft(head,'hair',[(.182,.151,.175),(.23,.152,.17),(.265,.137,.151),(.298,.091,.103),(.312,.035,.046)],28)
band(head,'trim',.126,.151,.055,.057,0,.124)
tail=joint('tail',head,0,.234,.115)
band(tail,'gold',.033,.057,.064,.041,0,.036)
# Fabric and flowing hair attach here. Their meshes are integrated in the runtime.
sc=joint('scarf',torso,-.112,.49,.105)
band(sc,'cloth',0,.061,.062,.054)
for s in [-1,1]:
 k='R' if s==1 else 'L'
 band(hips,'trim',-.018,.056,.07,.084,s*.188,.03,6)
 band(head,'gold',.128,.035,.057,.055,s*.139,0)
 band(head,'suit',.128,.035,.04,.042,s*.148,0)
 arm=joint('arm'+k,torso,s*.225,.393,0);fore=joint('fore'+k,arm,0,-.277,0)
 loft(arm,'suit',[(-.305,.051,.054),(-.22,.062,.067),(-.047,.087,.087),(.048,.056,.064)])
 loft(arm,'plate',[(-.101,.083,.082),(-.055,.105,.106),(.013,.103,.103),(.064,.072,.068),(.074,.043,.04)],16)
 band(arm,'gold',-.069,.094,.098,.014);band(arm,'trim',-.173,.078,.082,.038)
 loft(arm,'skin',[(-.31,.046,.048),(-.28,.052,.058),(-.244,.056,.061),(-.19,.067,.071)],16)
 loft(fore,'trim',[(-.254,.045,.047),(-.21,.061,.068),(-.053,.081,.082),(.006,.052,.057)])
 band(fore,'trim',-.102,.079,.09,.077);band(fore,'gold',-.192,.069,.074,.023)
 disk(fore,'energy',.08,-.097,.03)
 loft(fore,'suit',[(-.35,.042,.041),(-.315,.053,.049),(-.267,.052,.053),(-.224,.042,.044)],14);band(fore,'trim',-.306,.054,.048,.018)
 leg=joint('thigh'+k,hips,s*.104,-.055,0);shin=joint('shin'+k,leg,0,-.432,0)
 loft(leg,'suit',[(-.458,.061,.068),(-.363,.073,.089),(-.24,.089,.106),(-.098,.105,.119),(.013,.095,.098)])
 band(leg,'trim',-.196,.106,.118,.033);band(leg,'gold',-.195,.108,.12,.009)
 band(leg,'trim',-.207,.032,.074,.093,s*.095,.014,9)
 loft(shin,'trim',[(-.381,.062,.075),(-.34,.072,.088),(-.28,.058,.072),(-.113,.083,.091,0,.018),(.012,.069,.076)])
 loft(shin,'plate',[(-.14,.034,.034,0,-.052),(-.084,.083,.066,0,-.043),(-.022,.089,.081,0,-.037),(.029,.082,.071,0,-.019),(.055,.064,.041,0,-.034)],14)
 band(shin,'trim',-.227,.078,.084,.097)
 band(shin,'gold',-.308,.079,.085,.022)
 foot=joint('foot'+k,shin,0,-.368,0)
 loft(foot,'suit',[(-.096,.082,.144,0,-.044),(-.05,.083,.147,0,-.047),(-.018,.079,.112,0,-.019),(.022,.072,.083,0,.008),(.054,.063,.066)],20)
 band(foot,'trim',-.087,.086,.154,.019,0,-.047)
 disk(shin,'suit',.088,-.277,.072)
 disk(shin,'gold',.099,-.277,.057)
 disk(shin,'energy',.115,-.277,.043)
 disk(shin,'visor',.123,-.277,.032)
 disk(shin,'energy',.132,-.277,.021)
 band(foot,'energy',-.079,.086,.154,.004,0,-.046,18)
 for i in range(3):
  band(shin,'energy',-.187-i*.017,.037,.012,.004,0,.091)

 wing=joint('wing'+k,torso,s*.125,.42,.117)
 for i in range(3):
  rows=[(-.32-i*.056,.01,.01,s*(.138-.042*i),.065+i*.04),(-.234,.051,.03,s*(.091-.026*i),.058+i*.04),(-.04,.065,.045,0,i*.04),(.012,.037,.03,0,i*.04)]
  loft(wing,['plate','visor','energy'][i],rows,6,flat=True)
 if s==1:
  blade=joint('blade',fore,0,-.29,.006)
  loft(blade,'gold',[(-.138,.028,.026),(.182,.028,.026)],8,True)
  loft(blade,'energy',[(.172,.063,.015),(.96,.038,.013),(1.17,.002,.002)],6,True)
# Tailored leather harness, stitched riding coat and articulated gauntlets.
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
# A high collar and folded scarf.
loft(torso,'linen',[(.02,.164,.125),(.05,.176,.13),(.075,.162,.126),(.155,.163,.124),(.24,.188,.136),(.33,.224,.145),(.413,.22,.152),(.466,.156,.122)],24)
for i in range(3):
 loft(torso,'cloth' if i!=1 else 'lining',[(.449+i*.026,.172,.152,.009*i,.008),(.468+i*.027,.185-i*.012,.167-i*.007,.006*i,.017),(.49+i*.026,.147,.14,-.011*i,.019)],24)
band(torso,'thread',.519,.18,.159,.0035)
for s in [-1,1]:
 k='R' if s==1 else 'L';arm=obj('arm'+k);fore=obj('fore'+k);leg=obj('thigh'+k);boot=obj('shin'+k)
 # Split coat tails, narrow piping and edge binding
 loft(hips,'linen',[(-.158,.028,.012,s*.19,.146),(-.09,.069,.025,s*.173,.162),(-.048,.076,.044,s*.148,.125),(.01,.058,.056,s*.113,.073)],14)
 stitch(hips,'thread',[(s*.159,0,.126),(s*.212,-.095,.162),(s*.186,-.15,.15)],.004)
 for side in [1,-1]:
  pts=[(s*.05,.054,side*.122),(s*.12,.192,side*.101),(s*.173,.339,side*.116),(s*.191,.425,side*.108),(s*.188,.458,0)]
  stitch(torso,'hide',pts,.034)
  stitch(torso,'thread',[(x+s*.013,y,z+side*.032) for x,y,z in pts],.0027)
  for q in [.165,.34]:band(torso,'gold',q,.037,.028,.01,s*(q*.32+.067),.123*side,8)
 for h in [.03,-.055]:
  band(arm,'hide',h,.1,.109,.012)
  band(arm,'thread',h,.102,.112,.003)
 band(arm,'linen',-.16,.085,.084,.053)
 for i in range(3):band(arm,'edge',-.145-i*.019,.088-i*.002,.089,.007)
 for i in range(3):
  band(fore,'suit',-.055-i*.043,.084-i*.004,.094-i*.005,.013)
  band(fore,'gold',-.045-i*.043,.085-i*.004,.095-i*.005,.004)
 for i in range(4):
  X=(i-1.5)*.024
  cord(fore,'suit',(X,-.328,-.039),(X,-.38+.005*abs(i-1),-.028),.013)
  cord(fore,'hide',(X,-.373,-.028),(X,-.377,.008),.012)
  band(fore,'edge',-.35,.011,.016,.006,X,-.04)
 cord(fore,'hide',(-s*.032,-.28,-.03),(-s*.06,-.326,-.061),.019)
 stitch(leg,'edge',[(s*.1,-.05,0),(s*.096,-.15,.059),(s*.07,-.37,.04)],.005)
 for y in [-.143,-.256]:band(leg,'hide',y,.112 if y>-.2 else .104,.12 if y>-.2 else .108,.021)
 for i in range(3):
  band(boot,'hide',-.08-i*.099,.089-i*.003,.101-i*.007,.016)
  band(boot,'thread',-.08-i*.099,.09-i*.003,.102-i*.007,.003)
 foot=obj('foot'+k)
 for i in range(6):band(foot,'suit',-.104,.079,.014,.011,0,-.157+i*.045,8)
 for i in range(5):
  cord(foot,'hide',(s*.046,-.005-i*.012,-.067-i*.019),(-s*.046,-.015-i*.012,-.08-i*.019),.006)
 # Raised brass cheek guards, respirator, rim-lit smoked visor
 stitch(head,'gold',[(s*.124,.158,-.11),(s*.099,.108,-.142),(s*.054,.062,-.156),(s*.037,.012,-.137)],.012)
 stitch(head,'energy',[(s*.117,.163,-.121),(s*.072,.147,-.168),(s*.009,.144,-.183)],.004)
 for i in range(4):cord(head,'trim',(s*.017,.024+i*.011,-.155),(s*.066,.035+i*.011,-.149),.004)
 for i in range(8):
  t=i*pi/4;disk(torso,'gold',.191,.319+.114*sin(t),.011,.114*cos(t))
 band(hips,'hide',-.025,.063,.044,.075,s*.188,.09,8)
 band(hips,'gold',.012,.066,.046,.009,s*.188,.09)
 disk(hips,'gold',.13,-.015,.014,s*.19)
 for i in range(3):disk(torso,'gold',-.142,.104+i*.064,.011,s*.033)
 for i in range(2):
  pts=[(.01*s,.41,.171),(.14*s,.448,.129),(.207*s,.433,.087)]
  stitch(torso,'gold',[(x,y+i*.014,z) for x,y,z in pts],.004)
# Layered windswept crown. Offset the roots and vary the silhouette.
head.scale=(.79,.83,.81)
head.location=xyz(0,.503,-.022)
for i in range(48):
 a=2*pi*i/48
 x=cos(a);z=sin(a)
 h=.175+.019*cos(i*43)-.048*z
 loft(head,'hair' if i%7 else 'hide',[(h,.002,.003,.159*x+.008,.185*z+.013),(.23,.021,.026,.155*x,.178*z),(.288,.029,.034,.123*x-.016,.145*z+.031),(.316+.018*sin(i*11),.027,.032,.08*x-.025,.078*z+.077),(.304+.03*cos(i*4),.004,.006,.041*x,.172+.017*x)],9)
for i in range(12):
 x=sin(13*i)*.12
 loft(head,'hair',[(.165,.012,.01,x,-.16),(.227,.036,.038,x,-.131),(.30,.038,.044,x*.84,-.085),(.342+.026*cos(i),.019,.03,x+.019,.024),(.31,.003,.006,.02+x,.147)],10)
for s in [-1,1]:
 # Riveted goggle lugs, cheek seal, collar folds.
 for j in range(9):
  a=j*pi*2/9;cord(head,'gold',(s*.165,.129+.042*cos(a),.045*sin(a)),(s*.184,.129+.042*cos(a),.045*sin(a)),.006)
 for j in range(7):
  a=j*.021
  stitch(torso,'trim',[(s*(.104+a*.23),.114+a,.09),(s*(.162+a*.19),.132+a,.04),(s*(.161+.24*a),.144+a,-.03)],.006)
 foot=obj('foot'+('R' if s==1 else 'L'))
 for q in [-1,1]:
  stitch(foot,'gold',[(q*.068,-.07,.038),(q*.081,-.04,-.027),(q*.067,-.044,-.116)],.005)
  stitch(foot,'energy',[(q*.08,-.05,.035),(q*.083,-.042,-.025)],.004)
 arm=obj('arm'+('R' if s==1 else 'L'))
 for i in range(3):stitch(arm,'gold',[(s*.084,-.018-i*.013,.06),(s*.109,-.042-i*.013,.006),(s*.085,-.021-i*.013,-.06)],.004)
if male:
 torso.scale.x=1.135;hips.scale.x=1.03
 head.scale.x=.747
 for s in [-1,1]:
  k='R' if s==1 else 'L'
  band(obj('arm'+k),'trim',.047,.116,.133,.038)
  band(obj('arm'+k),'gold',.058,.12,.137,.007)
  band(obj('arm'+k),'plate',.069,.113,.127,.016)

# Merge rigid material pieces per joint, preserve each articulation.
for j in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
 if j.type!='EMPTY':continue
 parts=[p for p in j.children if p.type=='MESH']
 if not parts:continue
 bpy.ops.object.select_all(action='DESELECT')
 for p in parts:p.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
 parts[0].name=j.name+'Shell'
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets-source/'+model+'.blend')
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/'+model+'.glb',export_format='GLB',export_animations=False)
