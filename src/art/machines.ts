import * as T from 'three'
import {Kit,navy,ivory,iron,gold,cyan,red,TAU,glow} from './mesh'
import {V} from '../game/movement'
import type {Kind} from '../game/levels'
export function machine(type:Kind){
 const k=new Kit(),group=new T.Group(),e=new Kit()
 const heavy=type==='Guardian'||type==='Sentinel',orb=type==='Warden'
 const hue=orb?0xd35bff:red
 k.rock(navy,0,0,0,.74,.65,.61,1);k.ring(gold,0,0,.49,.39,.069)
 k.ring(iron,0,0,.44,.48,.092)
 e.rock(hue,0,0,.53,.326,.32,.19,1);e.ring(0xffd55c,0,0,.67,.214,.037)
 for(const s of [-1,1]){
 k.rock(ivory,s*.45,.32,.09,.44,.32,.51,0,s*.38)
 if(heavy){
 k.rock(iron,s*.36,-.64,-.09,.36,.38,.35,1)
 k.box(navy,s*.41,-1,0,.39,.91,.43)
 k.rock(ivory,s*.39,-1.23,.15,.39,.49,.4)
 k.box(iron,s*.43,-1.51,.15,.59,.23,.78)
 k.rock(gold,s*.88,.25,0,.55,.48,.57,1)
 k.rock(ivory,s*.94,.46,.07,.62,.42,.63)
 k.beam(iron,new V(s*.86,.14,0),new V(s*1.16,-.61,.38),.25)
 k.cyl(navy,s*1.12,-.7,.36,.39,.69,.76)
 k.cyl(gold,s*1.12,-.79,.36,.4,.13)
 e.cyl(red,s*1.12,-.97,.36,.41,.064)
 }else if(type==='Drone'||type==='Ravager'){
 const span=type==='Drone'?1.27:2.8
 k.beam(navy,new V(s*.39,.05,0),new V(s*span,.46,-.48),.39,.07)
 k.rock(iron,s*.94,.12,-.13,.79,.25,.68,0,s*.5)
 k.ring(gold,s*1.17,.38,0,.43,.073,1.32)
 e.ring(hue,s*1.17,.38,0,.32,.038,1.32)
 k.beam(gold,new V(s*.44,-.29,0),new V(s*.34,-.59,.64),.11,.64)
 }else for(let j=0;j<5;j++){
 const a=j*TAU/10+(s>0?0:Math.PI)
 k.box(iron,Math.cos(a),Math.sin(a),0,.19,.51,.34,a)
 e.box(hue,.86*Math.cos(a),.86*Math.sin(a),.05,.04,.44,.26,a)
 k.rock(gold,Math.cos(a)*1.08,Math.sin(a)*1.08,0,.15,.17,.18)
 }
 }
 if(heavy){k.rock(navy,0,.71,0,.39,.37,.4,1);k.box(ivory,0,.85,0,.68,.22,.61);e.box(red,0,.73,.39,.43,.08,.03)}
 const light=glow(hue,1.8);light.position.z=.78
 group.add(k.mesh(),e.mesh(false),light)
 return group
}
export function bracket(){
 const k=new Kit(),e=new Kit(),g=new T.Group()
 k.ring(navy,0,0,0,1,.14);k.ring(gold,0,0,0,1.16,.066)
 for(let i=0;i<4;i++){const a=i*TAU/4;k.box(ivory,1.1*Math.cos(a),1.1*Math.sin(a),0,.6,.25,.39,a)}
 e.ring(cyan,0,0,0,.84,.084);e.rock(cyan,0,0,0,.27,.39,.26)
 g.add(k.mesh(),e.mesh(false),glow(cyan,3));return g
}
export function terminal(){
 const k=new Kit(),e=new Kit(),g=new T.Group()
 for(let i=0;i<4;i++)k.cyl(i%2?gold:navy,0,.13+i*.21,0,1-.16*i,.21,.92,8)
 for(let i=0;i<4;i++){const a=i*Math.PI/2;k.box(ivory,Math.cos(a)*.7,.97,Math.sin(a)*.7,.31,1.13,.31,-.26,a)}
 e.rock(cyan,0,1.46,0,.33,.72,.33);e.ring(cyan,0,1,0,.85,.03,Math.PI/2)
 const s=glow(cyan,2.4);s.position.y=1.45;g.add(k.mesh(),e.mesh(false),s);return g
}
