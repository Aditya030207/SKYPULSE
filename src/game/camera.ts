import {PerspectiveCamera,Box3} from 'three'
import {Runner,V,aim,flat,clearance,clamp,type Keys} from './movement'
export class Chase extends PerspectiveCamera{
 chasePoint=new V();smooth=false
 follow(player:Runner,k:Keys,walls:Box3[],t:number,alpha:number,fov=63,offset=.65,reduced=false){
 const dir=aim(k),p=player.prev.clone().lerp(player.p,alpha),target=p.add(new V(0,1.48,0)).addScaledVector(flat(k.yaw+Math.PI/2),offset)
 target.addScaledVector(player.v,.023)
 this.chasePoint.lerp(target,this.smooth?1-Math.exp(-18*t):1);this.smooth=true
 const end=this.chasePoint.clone().addScaledVector(dir,-5.1)
 this.position.copy(this.chasePoint).addScaledVector(dir,-clamp(clearance(this.chasePoint,end,walls)-.24,.3,5.1))
 this.lookAt(this.chasePoint)
 if(!reduced){this.rotateZ(clamp(player.v.dot(flat(k.yaw+Math.PI/2))*.002,-.05,.05));if(player.stun)this.position.y+=Math.sin(player.time*90)*.045}
 this.fov+=(fov+(reduced?0:clamp((player.speed-9)*.54,0,10))-this.fov)*(1-Math.exp(-7*t))
 this.updateProjectionMatrix();this.updateMatrixWorld()
 }
}
