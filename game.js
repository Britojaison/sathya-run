import * as T from 'three'
import {runner,street,obstacle,group} from './world.js'
import { loadTrees } from './trees.js'
import { loadRunner } from './runner.js'
const $=s=>document.querySelector(s),main=$('main'),home=$('#home'),nav=$('nav'),result=$('#result')
const render=new T.WebGLRenderer({canvas:$('canvas'),antialias:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(57,1,.1,110)
const road=street(scene),next=road.clone()
const placeholder = group(scene)
const pose = loadRunner(scene, placeholder, runner(placeholder))
scene.add(next)
const updateTrees = loadTrees(scene)
function resize(){
 const w=main.clientWidth,h=main.clientHeight
 render.setPixelRatio(Math.min(devicePixelRatio,1.6));render.setSize(w,h)
 cam.aspect=w/h;cam.fov=Math.max(57,2*Math.atan(.285/cam.aspect)*180/Math.PI);cam.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize)
const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x161325,transparent:true,opacity:.42}))
shadow.rotation.x=-Math.PI/2;shadow.scale.set(.48,.68,1);scene.add(shadow)
const token=group(scene)
const disc=new T.Mesh(new T.CylinderGeometry(.27,.27,.082,24),new T.MeshStandardMaterial({color:0xffae00,emissive:0xda6500}))
disc.rotation.x=Math.PI/2;token.add(disc)
const bolt=new T.Shape()
bolt.moveTo(.04,.21);for(const [x,y] of [[-.13,-.03],[-.02,-.03],[-.06,-.21],[.14,.05],[.04,.05]])bolt.lineTo(x,y)
const flash=new T.Mesh(new T.ShapeGeometry(bolt),new T.MeshBasicMaterial({color:0xfff9ae}))
flash.position.z=.045;token.add(flash);scene.remove(token)
const coins=Array.from({length:36},()=>{const c=token.clone();scene.add(c);return c})
const blocks=Array.from({length:9},(_,i)=>obstacle(scene,i%3))
let state='home',distance,x,lane,jump,slide,count,phase,stamp=0
function reset(){
 distance=x=lane=jump=slide=count=phase=0
 blocks.forEach((b,i)=>{b.position.set([0,0,-1,1,-1,0,1,0,-1][i]*2.4,0,-36-19*i)})
 coins.forEach((c,i)=>{c.visible=true;c.position.set([0,-1,1,0,-1,1][Math.floor(i/6)]*2.4,.95,-5-i*3)})
 resume()
}
function resume(){state='run';home.hidden=result.hidden=true;nav.hidden=false;stamp=performance.now()}
function stop(paused){
 state=paused?'pause':'over';nav.hidden=true;result.hidden=false
 const score=Math.floor(distance)+count*10
 let best=0
 try{best=Number(localStorage.sathyaBest||0);if(!paused)localStorage.sathyaBest=best=Math.max(best,score)}catch{}
 $('h1').textContent=paused?'Paused':score+' points'
 $('strong').textContent=Math.floor(distance)+' m  •  '+count+' bolts'+(paused?'':'  •  Best '+best)
 $('#result button').textContent=paused?'RESUME':'PLAY AGAIN'
}
$('#home button').onclick=reset
$('#result button').onclick=()=>state==='pause'?resume():reset()
$('nav button').onclick=()=>stop(true)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')stop(true)})
function action(k){
 if(state!=='run')return
 if(k==='Left'||k==='Right')lane=T.MathUtils.clamp(lane+(k==='Left'?-1:1),-1,1)
 if(k==='Up'&&!jump&&!slide)jump=.84
 if(k==='Down'&&!slide){jump=0;slide=.78}
 if(k==='Escape')stop(true)
}
window.onkeydown=e=>{if(!e.repeat)action(e.key.replace('Arrow',''))}
let start
main.onpointerdown=e=>{start=[e.clientX,e.clientY]}
main.onpointerup=e=>{
 if(!start)return
 const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null
 if(Math.max(Math.abs(dx),Math.abs(dy))>23)action(Math.abs(dx)>Math.abs(dy)?dx>0?'Right':'Left':dy>0?'Down':'Up')
}
function tick(dt){
 const step=dt*Math.min(18,9+distance*.012)
 distance+=step;phase+=dt*Math.min(16,11.8+distance*.006)
 road.position.z=distance%160;next.position.z=road.position.z-160
 x=T.MathUtils.damp(x,lane*2.4,15,dt)
 jump=Math.max(0,jump-dt);slide=Math.max(0,slide-dt)
 const height=jump?1.72*Math.sin(Math.PI*jump/.84):0
 pose(x,height,slide,phase,dt);shadow.position.set(x,.03,0)
 cam.position.set(x*.61,3.18,6);cam.lookAt(x*.6,1.48,-4)
 for(const c of coins){
  c.position.z+=step;c.rotation.y=.6*Math.sin(phase*.35+c.position.z*.4)
  if(c.position.z>4){c.position.z-=108;c.visible=true}
  if(c.visible&&Math.abs(c.position.z)<.65&&Math.abs(x-c.position.x)<.78&&height<1.06){count++;c.visible=false}
 }
 $('nav span').textContent=Math.floor(distance)+' m';$('nav b').textContent='⚡ '+count
 blocks.forEach((b,i)=>{
  b.position.z+=step
  if(b.position.z>6){b.position.z-=171;b.position.x=2.4*(Math.floor(Math.random()*3)-1)}
  if(Math.abs(b.position.z)<(i%3===0?1.38:.37)&&Math.abs(x-b.position.x)<1.23){
   if(i%3===0||(i%3===1&&height<.84)||(i%3===2&&!slide))stop(false)
  }
 })
}
render.setAnimationLoop(now=>{
 if(state!=='run')return
 let dt=Math.min(.12,(now-stamp)/1000);stamp=now
 while(dt>0&&state==='run'){tick(Math.min(dt,1/60));dt-=1/60}
 updateTrees(distance)
 render.render(scene,cam)
})
