import {dock} from './port'
import * as T from 'three'
import {Kit,ivory,iron,navy,gold,cyan,rand,TAU} from './mesh'
import {type Deck,V} from '../game/movement'
const stone=0xccbd94,grass=0x89bd41
function tree(k:Kit,x:number,y:number,z:number,h:number,r:()=>number,autumn=false,far=false){
 const trunk=0x674330,a=new V(x,y-.2,z),b=new V(x+h*.08,y+.45*h,z)
 k.beam(trunk,a,b,h*.079,.58)
 for(let j=0;j<(far?4:8);j++){
 const rad=r()*TAU,l=.12+r()*.3,c=b.clone().add(new V(Math.cos(rad)*l,.49-l*.67+r()*.14,Math.sin(rad)*l).multiplyScalar(h))
 k.beam(trunk,b,c,.042*h,.24)
 const f=h*(.16+r()*.14)
 k.rock(autumn?0xd66021:0x317338,c.x,c.y,c.z,f,.64*f,f,far?0:1,rad)
 if(!far){
 k.rock(autumn?0xffa02c:0x77a930,c.x,c.y+.24*f,c.z,f*.92,.61*f,f*.9,1,rad)
 for(let i=0;i<19;i++){
 const u=r()*TAU,d=f*r(),v=c.clone().add(new V(Math.cos(u)*d,f*.67-d*.42,Math.sin(u)*d))
 k.rock(autumn?0xf7972b:[0x509b36,0x93c83c,0x72b334][i%3],v.x,v.y,v.z,f*.35,f*.24,f*.31,0,u)
 }}
 }}
function pillar(k:Kit,x:number,y:number,z:number,h:number,r:number,c:number){
 k.box(c,x,y+h*.5,z,r*1.5,h,r*1.5)
 k.box(stone,x,y+h*.55,z+r*.78,r*.74,h*.67,r*.13)
 k.box(gold,x,y+h*.52,z+r*.88,r*.16,h*.52,r*.11)
 for(const [a,w,b] of [[0,2.5,c],[.08,2.1,stone],[.15,1.88,gold],[.82,1.72,gold],[.9,2,c],[1,2.26,c]])k.box(b,x,y+h*a,z,r*w,r*.35,r*w)
}
function flag(k:Kit,x:number,y:number,z:number,h:number,color:number){
 k.box(gold,x,y,z,h*.52,.09,.15)
 const w=h*.19
 k.box(color,x,y-h*.44,z,w*2,h*.87,.06)
 for(const s of [-1,1]){
 k.tri(new V(x+s*w,y-h*.43,z),new V(x,y-h*.84,z),new V(x+s*w,y-h,z),color)
 k.box(gold,x+s*w*.87,y-h*.45,z+.039,.035,h*.87,.025)
 k.box(ivory,x,y-h*.41,z+.05,.05,h*.26,.02,s*.6)
 }
 k.ring(ivory,x,y-h*.4,z+.07,h*.083,h*.009)
}
export function arch(k:Kit,x:number,y:number,z:number,w:number,c=ivory){
 for(const s of [-1,1])pillar(k,x+s*w,y,z,w*1.16,w*.24,c)
 for(let j=0;j<17;j++){
 const a=Math.PI*(j+.5)/17
 k.box(j===8?gold:c,x+Math.cos(a)*w,y+1.16*w+Math.sin(a)*w,z,w*.36,w*.18,w*.38,a)
 }
 k.ring(gold,x,y+1.16*w,z,w*.84,w*.036,0,Math.PI)
 k.ring(cyan,x,y+2.14*w,z+w*.21,w*.14,w*.03)
 k.ring(gold,x,y+2.14*w,z+w*.19,w*.21,w*.045)
 flag(k,x-w,y+w,z+w*.32,w*.84,0xc84a1f)
}
function ground(k:Kit,w:number,d:number,r:()=>number,region:number,far:boolean){
 const c=region===2?0x413557:region===3?ivory:region===1?iron:grass
 const rock=region===2?0x322942:0x777678
 const xs=[-1,-.87,.86,1,1,.88,-.89,-1],zs=[-.85,-1,-1,-.88,.86,1,1,.89]
 for(let i=0;i<8;i++){
 const a=new V(xs[i]*w,0,zs[i]*d),b=new V(xs[(i+1)%8]*w,0,zs[(i+1)%8]*d)
 k.tri(new V(),b,a,c,.87)
 k.tri(a,b,new V(0,-1.65*w,0),rock,.34)
 const n=far?3:6
 for(let j=0;j<n;j++){
 const p=a.clone().lerp(b,j/n),size=w*(.09+r()*.12)
 k.rock(rock,p.x*.86,-size*1.6,p.z*.86,size*1.38,size*1.94,size*1.38,0,r())
 k.rock(c,p.x,-.45,p.z,size,.49+r()*.28,size,0,r())
 if(!far&&region===0)for(let z=0;z<3;z++){
 const q=p.clone().multiplyScalar(1.03+r()*.075)
 k.beam(0x43792e,q,q.clone().setY(-1-r()*4),.18,.07)
 }
 }}
 for(let i=0;i<(far?12:26);i++){
 const a=TAU*r(),s=w*(.1+r()*.25),h=w*(.4+r()*.51)
 k.rock(i%3?rock:0x565666,Math.cos(a)*w*.55,-h,Math.sin(a)*d*.55,s,h*.91,s,0,r()*2)
 }
}
export function isle(b:Deck,id:number,region:number,last:number,q:number){
 const group=new T.Group(),k=new Kit(),r=rand(14+id*872),{w,d}=b
 if(region===1)dock(k,b,id);else ground(k,w,d,r,region,false)
 if(region===0){
 for(let i=0;i<12;i++){
 const a=r()*TAU,rad=r()*w*.73
 k.rock(i%2?0x9cc94c:0x71ac45,Math.cos(a)*rad,-.033,Math.sin(a)*rad,.3+r()*2,.052,.8+r()*1.5)
 }
 for(let i=0;i<6;i++){
 const s=i%2?1:-1;tree(k,s*(w-.4-r()*1.6),0,(i*.34-.8)*d,3.4+r()*3.4,r)
 }
 for(let i=0;i<(q+1)*630;i++){
 const x=(r()-.5)*w*2,z=(r()-.5)*d*2
 if(Math.abs(x)<2+r()*.8||Math.abs(x/w)+Math.abs(z/d)>1.86)continue
 const h=.13+r()*.36,c=[0x8cc739,0x558e27,0xabc839,0x498638][i%4]
 for(let j=0;j<4;j++){
 const u=x+r()*.24,v=z+r()*.24
 k.tri(new V(u-.046,0,v),new V(u+.057,0,v+.04),new V(u+(r()-.42)*.37,h*r()+.16,v+r()*.2),c,1.9)}
 if(i%8===0)for(let j=0;j<3;j++)k.rock([0xffcc36,0xfffcdd,0xb081ff][i%3],x+r()*.27,h+.14,z+r()*.26,.09,.067,.07)
 }
 if(id===0||id===2||id===last)arch(k,0,0,-d*.58,4.1)
 for(let i=0;i<4;i++)pillar(k,(i%2?-1:1)*(w-2.2),0,i<2?d*.64:-d*.67,1+r()*3,.69,ivory)
 }
 if(region===3){
 for(const s of [-1,1]){
 for(let i=0;i<5;i++){
 const z=d*(i*.42-.84)
 pillar(k,s*(w-1),0,z,9+3*Math.sin(i*2),1.2,ivory)
 k.beam(gold,new V(s*(w-1),8,z),new V(s*(w-1),17,z),.86,.03)
 }
 k.box(gold,s*2.21,.085,0,.27,.08,2*d)
 k.box(cyan,s*2.54,.093,0,.14,.074,2*d)
 }
 for(let i=0;i<4;i++)k.ring(gold,0,.075,0,w*(.3+i*.17),.072,Math.PI/2)
 if(id!==last)arch(k,0,0,-d*.66,5.5)
 }
 if(region===2){
 for(const s of [-1,1]){
 for(let j=0;j<17;j++){
 const x=s*(w-1+r()*3),z=(r()-.5)*d*1.8,h=2+r()*7
 k.rock(0x372747,x,h*.23,z,1.3,h,.98,0,s*r()*2)
 k.beam(0xe455e3,new V(x,0,z),new V(x-s*1.1,h*.7,z),.087,.46)
 }
 for(let j=0;j<7;j++){
 k.box(0xd272fe,s*2.26,.09,-d+j*d*.3,.13,.05,2)
 k.box(0x2f273d,s*4,.01,-d+j*d*.3,2.8,.17,2.65)
 }
 }
 if(id%2===0){
 for(let i=0;i<23;i++){const a=i*Math.PI/22
 if(i===5||i===7||i===17)continue
 k.box(iron,7*Math.cos(a),7*Math.sin(a),-d*.54,1.7,.9,1.8,a)}
 k.ring(0xdd82ff,0,0,-d*.54,6.2,.074,0,Math.PI)
 }
 }
 const c=region===3?ivory:region===2?0x514361:region===1?iron:0xd4c79f
 for(let z=-d+1;z<d;z+=1.45){
 for(let s of [-1,1])k.box(r()>.5?c:region?c:0xbaac8c,s*1.04,.014,z,2-r()*.12,.08,1.39,r()*.017,r()*.045)
 }
 if(id<=last)for(const s of [-1,1]){
 const x=(w-2)*s,h=5+id%3*2
 k.box(region?navy:stone,x,h/2,-2,2,h,7.6)
 for(let j=0;j<5;j++)k.box(c,x,h*.5,j*1.5-5,2.09,h-.24,1.44)
 k.box(gold,x-s*1.06,1.45,-2,.04,.15,7.6)
 k.box(c,x,h,-2,2.38,.28,8)
 flag(k,x,h-.28,1.98,3.1,region===2?0x882d72:0xe65b21)
 }
 if(id===last&&region!==3){
 k.ring(gold,0,3.1,-2,3.24,.2);k.ring(cyan,0,3.1,-2,2.98,.09)
 for(let i=0;i<16;i++)k.box(ivory,3.3*Math.cos(i*TAU/16),3.1+3.3*Math.sin(i*TAU/16),-2,.7,.52,.6,i*TAU/16)
 }
 group.add(k.mesh())
 group.position.copy(b.p);return group
}
export function horizon(region:number){
 const k=new Kit(),r=rand(800+region)
 for(let i=0;i<62;i++){
 const sign=i%2?-1:1,x=sign*(38+r()*125),z=65-r()*340,y=r()*60-34,w=5+r()*17
 const sub=new Kit()
 ground(sub,w,w*.88,r,region,true)
 if(region===0||region===3)for(let j=0;j<3;j++)tree(sub,w*(r()-.5),0,w*(r()-.5),w*.52,r,region===3,true)
 for(let j=0;j<4;j++)pillar(sub,(r()-.5)*w,0,(r()-.5)*w,w*(.4+r()),w*.075,region===0||region===3?ivory:iron)
 if(i%3===0){sub.ring(gold,0,w,0,w*.72,.42,1.31);sub.cyl(cyan,0,w*2,0,.16,w*4)}
 for(let j=0;j<sub.xyz.length;j+=3){k.xyz.push(sub.xyz[j]+x,sub.xyz[j+1]+y,sub.xyz[j+2]+z);k.rgb.push(sub.rgb[j],sub.rgb[j+1],sub.rgb[j+2]);k.uv.push(0,0)}
 }
 return k.mesh(true,false)
}
