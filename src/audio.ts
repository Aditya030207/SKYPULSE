import type {options} from './game/progress'
import {V,clamp,flat} from './game/movement'
const tones:Record<string,number[]>={
 step:[105,44,.064],jump:[180,520,.23],double:[260,810,.27],dash:[460,79,.23],hook:[178,1260,.16],release:[845,358,.2],impact:[270,70,.1],damage:[103,29,.31],break:[171,24,.48],slash:[540,80,.13],fire:[764,84,.18],enemy:[215,45,.29],gem:[730,1510,.32],success:[427,1270,.51],warn:[540,740,.18],thunder:[115,24,.69],land:[88,46,.12],hard:[112,36,.22],ui:[568,881,.06]}
export class Mix{
 ctx?:AudioContext;buffers=new Map<string,AudioBuffer>();channels=new Map<string,GainNode>();pos=new V();yaw=0;track='flight';active=false;wind=0
 constructor(public o:typeof options){}
 async start(){
 if(!this.ctx){
 const c=this.ctx=new AudioContext()
 for(const name of ['flight','wind','storm','forge','leviathan']){
 fetch('./assets/'+name+'.mp3').then(r=>r.arrayBuffer()).then(data=>c.decodeAudioData(data)).then(buffer=>{
 const src=c.createBufferSource(),gain=c.createGain()
 src.buffer=buffer;src.loop=true;src.connect(gain).connect(c.destination);gain.gain.value=0;src.start();this.channels.set(name,gain);this.update()
 }).catch(()=>console.warn('Unavailable track',name))
 }}
 if(this.ctx.state==='suspended')await this.ctx.resume()
 }
 update(){
 const {o,ctx}=this;if(!ctx)return
 for(const [name,g] of this.channels){
 const volume=name==='wind'?o.ambient*(7+this.wind):name===this.track?o.music*.57:0
 g.gain.setTargetAtTime(volume*o.master*(this.active?1:.58),ctx.currentTime,.22)
 }}
 play(id:string,p?:V){
 const {ctx:c,o}=this;if(!c||o.master*o.effects===0)return
 const [a,b,d]=tones[id]||[190,54,.47],t=c.currentTime,amp=c.createGain(),osc=c.createOscillator(),pan=c.createStereoPanner()
 const delta=p?.clone().sub(this.pos)
 pan.pan.value=delta?clamp(delta.dot(flat(this.yaw+Math.PI/2))/14,-1,1):0
 osc.type=['step','break','slash','thunder','damage','enemy','dash'].includes(id)?'sawtooth':'triangle'
 osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+d)
 const v=o.effects*o.master*(id==='step'?.042:.19)/(1+(delta?.length()??0)*.055)
 amp.gain.setValueAtTime(.00001,t);amp.gain.linearRampToValueAtTime(v,t+.008);amp.gain.exponentialRampToValueAtTime(.00001,t+d)
 osc.connect(amp).connect(pan).connect(c.destination);osc.start();osc.stop(t+d)
 }
}
