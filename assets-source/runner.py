"""Blender 5.3. Local measurements in metres, +z toward camera in game."""
import bpy, math, os
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def xyz(x,y,z):return x,-z,y
def joint(n,parent,x=0,y=0,z=0):
 a=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(a);a.parent=parent;a.location=xyz(x,y,z)
 return a
pal={}
for name,col in zip('suit trim plate gold cloth energy hair visor skin'.split(),['19233a','39465b','eee5cd','d88b30','ff6815','00faff','281827','066c85','bc7353']):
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
band(torso,'plate',.38,.217,.144,.081)
band(torso,'cloth',.487,.154,.149,.048);band(torso,'gold',.529,.135,.133,.022)
for m,z,r in [('suit',.137,.157),('gold',.163,.135),('trim',.181,.12),('energy',.199,.092),('visor',.206,.073),('energy',.216,.045)]:disk(torso,m,z,.319,r)
head=joint('head',torso,0,.509)
loft(head,'suit',[(0,.065,.08,0,-.04),(.066,.121,.133),(.182,.137,.153),(.25,.111,.114),(.27,.078,.101)])
loft(head,'visor',[(.048,.098,.094,0,-.046),(.097,.144,.164,0,-.014),(.181,.148,.17,0,-.012),(.201,.14,.15)],16,flat=True)
band(head,'gold',.185,.155,.182,.012)
loft(head,'plate',[(.184,.153,.18),(.23,.147,.154),(.269,.104,.121),(.289,.043,.079)],16)
band(head,'trim',.126,.151,.055,.057,0,.124)
tail=joint('tail',head,0,.234,.115)
band(tail,'gold',.033,.057,.064,.041,0,.036)
for i in range(9):
 x=sin(4*i)*.072;z=cos(i*4)*.054
 loft(tail,'hair',[(.00,.031,.051,0,-.05),(.13,.049,.05,x*.44,-.19+z),(.295,.051,.06,x,-.18+z),(.46,.032,.043,x*1.32,-.12+z),(.55+i*.014,.002,.003,x*1.8+.069,-.17+z)],7,True)
sc=joint('scarf',torso,-.11,.497,.084)
for i in range(2):loft(sc,'cloth',[(0,.069,.025),(.18,.086,.022,-.049,.014),(.36,.073,.018,-.19,.014-i*.07),(.58+i*.24,.056,.01,-.31+i*.12,-.067),(.72+i*.24,.001,.002,-.44+i*.22,-.045)],7,True)
for s in [-1,1]:
 k='R' if s==1 else 'L'
 band(hips,'trim',-.018,.056,.07,.084,s*.188,.03,6)
 band(head,'gold',.128,.035,.057,.055,s*.139,0)
 band(head,'suit',.128,.035,.04,.042,s*.148,0)
 arm=joint('arm'+k,torso,s*.237,.385,0);fore=joint('fore'+k,arm,0,-.277,0)
 loft(arm,'suit',[(-.305,.051,.054),(-.22,.062,.067),(-.047,.087,.087),(.048,.056,.064)])
 band(arm,'plate',-.013,.095,.106,.083)
 band(arm,'gold',-.069,.094,.098,.014);band(arm,'trim',-.173,.078,.082,.038)
 band(arm,'skin',-.247,.06,.063,.054)
 loft(fore,'trim',[(-.254,.045,.047),(-.21,.061,.068),(-.053,.081,.082),(.006,.052,.057)])
 band(fore,'plate',-.102,.079,.09,.077);band(fore,'gold',-.192,.069,.074,.023)
 disk(fore,'energy',.08,-.097,.03)
 band(fore,'suit',-.292,.052,.064,.084);band(fore,'trim',-.306,.057,.068,.028)
 leg=joint('thigh'+k,hips,s*.104,-.055,0);shin=joint('shin'+k,leg,0,-.432,0)
 loft(leg,'suit',[(-.458,.061,.068),(-.363,.073,.089),(-.24,.089,.106),(-.098,.105,.119),(.013,.095,.098)])
 band(leg,'trim',-.196,.106,.118,.033);band(leg,'gold',-.195,.108,.12,.009)
 band(leg,'plate',-.207,.034,.083,.109,s*.088,0,6)
 loft(shin,'trim',[(-.423,.064,.079),(-.28,.058,.072),(-.113,.083,.091,0,.018),(.012,.069,.076)])
 band(shin,'plate',-.044,.085,.093,.086,0,-.018)
 band(shin,'plate',-.227,.078,.084,.097)
 band(shin,'gold',-.308,.079,.085,.022)
 band(shin,'suit',-.37,.083,.14,.049,0,-.043)
 band(shin,'trim',-.41,.086,.154,.019,0,-.047)
 disk(shin,'energy',.091,-.29,.039)
 wing=joint('wing'+k,torso,s*.125,.42,.117)
 for i in range(3):
  rows=[(-.32-i*.056,.01,.01,s*(.138-.042*i),.065+i*.04),(-.234,.051,.03,s*(.091-.026*i),.058+i*.04),(-.04,.065,.045,0,i*.04),(.012,.037,.03,0,i*.04)]
  loft(wing,['plate','visor','energy'][i],rows,6,flat=True)
 if s==1:
  blade=joint('blade',fore,0,-.29,.006)
  loft(blade,'gold',[(-.138,.028,.026),(.182,.028,.026)],8,True)
  loft(blade,'energy',[(.172,.063,.015),(.96,.038,.013),(1.17,.002,.002)],6,True)
# Merge rigid material pieces per joint, preserve each articulation.
for j in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
 if j.type!='EMPTY':continue
 parts=[p for p in j.children if p.type=='MESH']
 if not parts:continue
 bpy.ops.object.select_all(action='DESELECT')
 for p in parts:p.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
 parts[0].name=j.name+'Shell'
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets-source/runner.blend')
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/runner.glb',export_format='GLB',export_animations=False)
