"""Build the terraced sky capital and articulated machines. Coordinates are Y-up in game."""
import bpy, os, random
from math import pi, sin, cos
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
random.seed(17)
math_rng=random.Random(751)
R=random.random
T=2*pi
navy,lead,steel,bone,gold,light,cyan,amber=0x112337,0x2c3b50,0x647890,0xf7ebcc,0xd78e34,0xffd782,0x24eafa,0xff6821
def point(p):return (p[0],-p[2],p[1])
def group(name,pos):
 o=bpy.data.objects.new(name,None)
 bpy.context.collection.objects.link(o)
 o.location=point(pos)
 return o
class Part:
 def __init__(self,name,parent,pos=(0,0,0)):
  self.name,self.parent,self.pos=name,parent,pos
  self.v,self.f,self.colors=[],[],[]
 def section(self,color,rows,closed=True):
  n=len(rows[0])
  first=len(self.v)
  for row in rows:
   self.v.extend(point(a) for a in row)
   self.colors.extend([color]*n)
  for j in range(len(rows)-1):
   for i in range(n):
    a=first+j*n+i
    b=first+j*n+(i+1)%n
    self.f.append((a,b,b+n,a+n))
  if closed:self.f.extend([tuple(reversed(range(first,first+n))),tuple(range(len(self.v)-n,len(self.v)))])
 def rod(self,c,a,b,r,q=None,n=8):
  u,v=Vector(a),Vector(b)
  axis=(v-u).normalized()
  x=axis.orthogonal().normalized()
  z=axis.cross(x)
  ring=[x*cos(T*j/n)+z*sin(T*j/n) for j in range(n)]
  self.section(c,[[p+k*s for k in ring] for p,s in [(u,r),(v,r if q is None else q)]])
 def shell(self,c,rows,n=10):
  # Lengthwise armour with tapered sections, offsets and chamfered edges
  self.section(c,[[(x+rx*cos(T*(i+.5)/n),y+ry*sin(T*(i+.5)/n),z) for i in range(n)] for z,rx,ry,x,y in rows])
 def block(self,c,x,y,z,w,h,d):
  self.shell(c,[(z+t*d/2,w*.7071,h*.7071,x,y) for t in [-1,1]],4)
 def ring(self,c,x,y,z,r,b,flat=False,n=32,arc=T):
  rows=[]
  for i in range(n+1):
   a=arc*i/n
   row=[]
   for j in range(6):
    q=r+b*cos(T*j/6)
    e=-b*sin(T*j/6)
    row.append((x+q*cos(a),y-e,z+q*sin(a)) if flat else (x+q*cos(a),y+q*sin(a),z+e))
   rows.append(row)
  self.section(c,rows,False)
 def finish(self):
  m=bpy.data.meshes.new(self.name)
  m.from_pydata(self.v,[],self.f)
  m.update()
  attr=m.color_attributes.new(name="Paint",type='BYTE_COLOR',domain='POINT')
  for a,c in zip(attr.data,self.colors):
   a.color_srgb=tuple(((c>>k)&255)/255 for k in (16,8,0))+(1,)
  m.color_attributes.active_color=attr
  o=bpy.data.objects.new(self.name,m)
  bpy.context.collection.objects.link(o)
  o.parent=self.parent
  o.location=point(self.pos)
  return o

capital=group('Aurelia',(0,0,0))
k=Part('Terraces',capital)
# Overlapping strata. Each terrace has its own basalt skirt, green shelf and gold balcony.
for tier,(x,y,z,r) in enumerate([(0,0,0,32),(-19,6,-4,18),(11,10,-5,22),(1,17,-11,16),(-7,21,-13,10)]):
 k.rod(0x556373,(x,y-r*1.2,z),(x,y-1,z),r*.35,r,18)
 k.rod(0x5d9a3a,(x,y-1.6,z),(x,y,z),r,r*1.018,24)
 for i in range(42):
  a=T*i/42
  xx=x+r*.95*cos(a)
  zz=z+r*.95*sin(a)
  w=r*(.07+.065*R())
  size=r*(.23+.72*R())
  k.rod([0x526177,0x6a7379,0x879192,0x737570][i%4],(xx-w*cos(a),y-size,zz-w*sin(a)),(xx,y-.35,zz),w*.42,w,6)
  k.rod([0x6f9f34,0x7db23a,0x537932][i%3],(xx,y-1.7,zz),(xx,y+.35*R(),zz),w,w*1.06,7)
  if i%3==0:
   h=1.4+2.6*R()
   k.rod(0x583e32,(xx,y,zz),(xx,y+h,zz),.24,.14)
   # Flat-topped acacias with interlocking clusters
   for j in range(4):
    angle=j*2.4
    u=xx+.4*h*cos(angle)
    v=zz+.4*h*sin(angle)
    top=y+h*(1.3-.12*j)
    k.rod(0x674232,(xx,y+h*.49,zz),(u,top,v),.13,.07,5)
    k.rod(0x2b663a,(u,top-h*.31,v),(u,top,v),.26,h*.48,6)
    k.rod([0x90b935,0x599439,0x60943b,0x45782e][j],(u,top,v),(u,top+h*.26,v),h*.48,h*.23,6)
  for line in range(3):
   t=math_rng.uniform(.08,.95)
   f=w*(.3+math_rng.random()*.65)
   side=math_rng.uniform(-1.6,1.6)
   u=xx+cos(a)*(.46*w)+side
   v=zz+sin(a)*(.56*w)
   k.rod([0x536170,0x697071,0x767976][line],(u,y-size*t,v),(u,y-size*t+1.54*f,v),f*.53,f,5)
   if line==0:k.rod(0x4a732f,(u,y-size*t+1.42*f,v),(u,y-size*t+1.67*f,v),f,f*.95,6)
 k.ring(bone,x,y+.15,z,r*.78,.5,True,48)
# Lit lancets, buttresses, alternating roofs and spires
for j in range(27):
 a=T*j/27
 x=-3+cos(a)*(8+16*R())
 z=-12+sin(a)*11
 y=6
 h=6+R()*15
 if j==0:x,z,y,h=-6,-13,20,23
 w=1.0+R()*1.6
 k.rod(bone,(x,y-6,z),(x,y+h,z),w*1.26,w,8)
 for side in [-1,1]:
  k.rod(light,(x+side*w*.8,y,z+.58*w),(x+side*w*.8,y+h*1.25,z+.58*w),.32,.06,5)
  k.block(0x3d6476,x+side*.26*w,y+h*.55,z+w*.97,w*.16,h*.72,.11)
 for fraction in [.35,.9,1]:
  k.rod(gold,(x,y+h*fraction-.16,z),(x,y+h*fraction+.16,z),w*1.06,w*1.08)
 k.rod(0x33768c if j%3 else gold,(x,y+h,z),(x,y+h+w*2.45,z),w*1.12,.11)
 k.rod(light,(x,y+h+w*2,z),(x,y+h+w*3.52,z),.12,.01)
for r,c in [(15,gold),(14.48,light),(13.6,cyan)]:
 k.ring(c,-6,32,-16,r,.33 if c==gold else .14,False,64)
k.rod(cyan,(-6,21,-13),(-6,106,-13),.32,.055)
# Aqueduct with inset gilded arches
for s in [-1,1]:
 for i in range(1 if s<0 else 5):
  x=s*(18+i*9)
  k.block(bone,x,-1,3,1.8,22,2)
  k.block(gold,x,6,3,2.2,.42,2.4)
  k.ring(bone,x+s*4.5,5,3,4.46,.61,False,16,pi)
  k.ring(gold,x+s*4.5,5,3.54,4.16,.11,False,16,pi)
  k.block(bone,x+s*4.5,10,3,9,1.1,2.6)
  k.block(gold,x+s*4.5,10.68,4.2,9,.19,.18)
k.finish()
# Twin fan scout with an amber gimbal, rotating turbines and underslung guns.
scout=group('Kestrel',(50,0,0))
k=Part('Carapace',scout)
k.shell(navy,[(-1.18,.05,.08,0,.04),(-.4,.57,.34,0,0),(.35,.55,.49,0,0),(.71,.34,.34,0,0)])
k.shell(bone,[(-1.02,.08,.08,0,.13),(-.32,.65,.22,0,.26),(.31,.59,.17,0,.37),(.89,.2,.045,0,.31)])
for j in range(4):k.block(lead,0,.49,.27-j*.12,.36,.04,.062)
for z,r,c in [(.68,.39,steel),(.75,.35,gold),(.81,.28,navy),(.86,.21,amber),(.9,.12,light)]:
 k.rod(c,(0,0,z-.075),(0,0,z),r,r*.96,20)
for s,side in [(-1,'L'),(1,'R')]:
 k.shell(lead,[(-.88,.15,.05,s*.95,.19),(-.39,.61,.14,s*.78,.13),(.21,.51,.18,s*.65,.02),(.72,.07,.09,s*.47,-.15)],6)
 for j in range(2):
  k.block(gold,s*(.74+.12*j),.27,-.22,.055,.044,.46)
 k.rod(navy,(s*.47,-.15,.1),(s*.54,-.27,1.11),.124,.087)
 k.rod(gold,(s*.53,-.25,.89),(s*.54,-.27,1.11),.107,.107)
 k.rod(steel,(s*.48,.13,-.54),(s*1.33,.28,-.49),.13)
 for r,y,c,b in [(.55,.25,lead,.124),(.58,.34,bone,.068),(.54,.13,gold,.055),(.426,.22,cyan,.036)]:
  k.ring(c,1.34*s,y,-.5,r,b,True,24)
 fan=Part('Fan'+side,scout,(s*1.34,.23,-.5))
 for j in range(7):
  a=T*j/7
  fan.rod(steel,(0,0,0),(.418*cos(a),.008,.418*sin(a)),.058,.028,4)
 fan.rod(gold,(0,-.09,0),(0,.09,0),.135,.085)
 fan.finish()
k.finish()
# Armoured biped with separate leg and arm pivots, layered armour, pistons and fists
titan=group('Bulwark',(56,0,0))
k=Part('Reactor',titan)
k.shell(navy,[(-.62,.5,.45,0,.13),(-.33,.81,.7,0,.04),(.28,.74,.66,0,0),(.58,.51,.44,0,.02)])
for z,r,c in [(.56,.44,steel),(.61,.41,gold),(.65,.355,navy),(.69,.29,cyan),(.73,.22,lead),(.78,.15,cyan)]:
 k.rod(c,(0,0,z-.09),(0,0,z),r,r*.96,20)
for j in range(10):
 a=T*j/10
 k.rod(light,(.38*cos(a),.38*sin(a),.604),(.38*cos(a),.38*sin(a),.643),.031,n=5)
k.shell(lead,[(-.36,.3,.29,0,.69),(.29,.36,.247,0,.68),(.49,.26,.18,0,.67)])
k.block(amber,0,.71,.481,.45,.087,.065)
k.block(bone,0,.893,.15,.65,.167,.84)
for s,side in [(-1,'L'),(1,'R')]:
 k.rod(gold,(s*.44,.37,.34),(s*.8,.54,-.32),.16,.22)
 k.rod(steel,(s*.29,-.77,0),(s*.46,.15,0),.26,.18)
 k.block(lead,s*.37,-.57,.12,.39,.24,.57)
 arm=Part('Gauntlet'+side,titan,(s*.85,.34,0))
 arm.shell(bone,[(-.68,.27,.22,0,.07),(-.42,.6,.49,s*.08,.03),(.23,.57,.44,s*.08,.02),(.58,.33,.24,s*.07,0)],8)
 arm.rod(gold,(s*.49,.04,0),(s*.64,.04,0),.28,.25)
 arm.rod(navy,(s*.61,.04,0),(s*.67,.04,0),.19,.18)
 for j in range(3):arm.block(lead,s*(.03+.11*j),.04,.54,.045,.19,.061)
 for dz in [-.14,.14]:arm.rod(steel,(0,0,dz),(s*.29,-.83,dz),.116)
 arm.rod(lead,(s*.29,-.57,0),(s*.34,-.89,.18),.28,.32)
 arm.rod(bone,(s*.34,-.86,.18),(s*.34,-1.22,.37),.35,.41)
 arm.rod(gold,(s*.34,-1.16,.345),(s*.34,-1.26,.39),.425)
 for j in range(4):arm.block(navy,s*(.09+j*.156),-1.34,.44,.143,.29,.47)
 arm.finish()
 leg=Part('Greave'+side,titan,(s*.35,-.47,0))
 leg.rod(lead,(0,0,0),(s*.1,-.89,0),.218)
 leg.rod(steel,(s*.08,-.43,-.04),(s*.11,-1.02,-.06),.31,.245)
 leg.shell(bone,[(-.14,.24,.28,s*.11,-.79),(.2,.31,.34,s*.11,-.74),(.43,.16,.19,s*.11,-.66)],6)
 leg.block(gold,s*.11,-.69,.428,.17,.085,.062)
 leg.block(navy,s*.11,-1.056,.104,.64,.25,.85)
 leg.block(steel,s*.11,-1.01,.385,.585,.18,.46)
 leg.finish()
k.finish()
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets-source/utopia.blend',compress=True)
bpy.ops.export_scene.gltf(filepath=root+'/public/assets/utopia.glb',export_format='GLB',export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=True)
