import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clamp} from '../game/movement'
import type {Game} from '../game/game'
import {glow,noise} from './mesh'
export async function character(){
 const {scene}=await new GLTFLoader().loadAsync('./assets/runner.glb')
 const joints:Record<string,T.Object3D>={},plates=new Set<T.MeshStandardMaterial>()
 scene.traverse(o=>{joints[o.name]=o;if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true
 const m=o.material as T.MeshStandardMaterial
 if(m.name==='plate')plates.add(m)
 if(m.name!=='energy')m.map=noise
 }})
 const core=glow(0x00fbff,.56);core.position.set(0,.319,.25);joints.chest.add(core)
 let stride=0
 function update(g:Game,t:number,alpha:number){
 const {r,fight}=g,time=r.time,air=!r.ground,run=clamp(r.speed/10,0,1),leap=air?1:0,fly=r.glide||r.dash>.3
 const smooth=1-Math.exp(-t*18),sin=Math.sin
 function pose(key:string,x=0,y=0,z=0){const o=joints[key].rotation;o.x+=(x-o.x)*smooth;o.y+=(y-o.y)*smooth;o.z+=(z-o.z)*smooth}
 for(const m of plates)m.color.set([0xf4e8d0,0xff7031,0x26bcda][g.s.skin])
 scene.position.lerpVectors(r.prev,r.p,alpha)
 const diff=-r.facing-scene.rotation.y
 scene.rotation.y+=Math.atan2(sin(diff),Math.cos(diff))*smooth
 stride+=t*Math.min(18,r.speed*1.72)
 const swing=sin(stride)*run,attack=fight.slash?(fight.combo===2?.44:.29)-fight.slash:-1
 joints.hips.position.y=.964+(air?0:Math.abs(sin(stride))*.065*run+.008*sin(time*4))-r.land*.39
 pose('hips',g.death?-1.5:r.stun?.26:fly?-.98:r.rope?.29:air?-.23:0,0,r.wall?.57:0)
 pose('chest',-.035-run*.17-r.land*.7,attack>=0?1.4-attack*8:-swing*.17)
 pose('head',fly?.74:air?.13:run*.17,0,.035*sin(time*3))
 pose('tail',.83-run*.87+sin(time*9)*.23,.18*sin(time*6))
 pose('scarf',.98-run*.78+sin(time*10)*.13,.4*sin(time*5),.3)
 for(const s of [-1,1]){
 const k=s===1?'R':'L',cycle=s*swing
 pose('thigh'+k,air?(fly?-.08:s>0?.95:-.22):cycle*.83+.11*run+r.land*1.5,0,s*(.075+leap*.15))
 pose('shin'+k,air?(fly?-.32:s>0?-1.17:-.77):-Math.max(0,-s*Math.cos(stride))*.99*run-.05-r.land*2)
 const arm=s>0&&(r.rope||fight.shot>.06||attack>=0)
 pose('arm'+k,g.state==='ending'?2.65:arm?(r.rope?2.3:1.4):fly?-.2:air?.25:-cycle*.74-.14,attack>=0&&s>0?1.1-attack*7:0,s*(arm?.1:fly?1.42:air?.88:.16))
 pose('fore'+k,arm?.17:air?.2:.23+run*.86)
 joints['wing'+k].visible=r.wings||g.s.skills.includes('Cable')
 pose('wing'+k,0,0,s*(r.glide?1.43:.08));joints['wing'+k].scale.y=r.glide?3.6:1
 }
 joints.blade.visible=attack>=0||(!air&&!fight.shot)
 pose('blade',attack>=0?Math.PI:0,attack>=0?-.72:.36)
 core.scale.setScalar((r.over?1.4:.44)+r.energy*.003+sin(time*6)*.06)
 }
 return {scene,update}
}
