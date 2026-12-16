import * as T from 'three'
import { loadShops } from './shops.js'
import {runner,street,obstacle,group,sathyaTower} from './world.js'
import { loadTrees } from './trees.js'
import { loadRunner } from './runner.js'
const $=s=>document.querySelector(s),main=$('main'),home=$('#home'),nav=$('nav'),result=$('#result')
const render=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,powerPreference:'high-performance'})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(57,1,.1,140)
const road=street(scene),next=road.clone()
sathyaTower(scene)
const placeholder = group(scene)
const pose = loadRunner(scene, placeholder, runner(placeholder))
scene.add(next)
const updateTrees = loadTrees(scene)
const updateShops = loadShops(scene)
function resize(){
 const w=main.clientWidth,h=main.clientHeight
 render.setPixelRatio(Math.min(devicePixelRatio,1.25));render.setSize(w,h)
 cam.aspect=w/h;cam.fov=Math.max(57,2*Math.atan(.285/cam.aspect)*180/Math.PI);cam.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize)
const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x161325,transparent:true,opacity:.42}))
shadow.rotation.x=-Math.PI/2;shadow.scale.set(.48,.68,1);scene.add(shadow)
const token=group(scene)
const disc=new T.Mesh(new T.CylinderGeometry(.29,.29,.082,32),new T.MeshStandardMaterial({color:0xe51b27,emissive:0x7a0c12,roughness:.35,metalness:.25}))
disc.rotation.x=Math.PI/2;token.add(disc)
const coinCanvas=document.createElement('canvas');coinCanvas.width=coinCanvas.height=256
const coinCtx=coinCanvas.getContext('2d')
coinCtx.fillStyle='#ffea00';coinCtx.beginPath();coinCtx.arc(128,128,126,0,Math.PI*2);coinCtx.fill()
const coinMap=new T.CanvasTexture(coinCanvas);coinMap.colorSpace=T.SRGBColorSpace
const coinImg=new Image();coinImg.src='/assets/logo.png'
coinImg.onload=()=>{
 coinCtx.clearRect(0,0,256,256);coinCtx.save();coinCtx.beginPath();coinCtx.arc(128,128,126,0,Math.PI*2);coinCtx.clip()
 coinCtx.drawImage(coinImg,485,0,530,530,0,0,256,256);coinCtx.restore();coinMap.needsUpdate=true
}
const faceMat=new T.MeshBasicMaterial({map:coinMap})
for(const s of [1,-1]){
 const face=new T.Mesh(new T.CircleGeometry(.285,32),faceMat)
 face.position.z=s*.043;if(s<0)face.rotation.y=Math.PI;token.add(face)
}
scene.remove(token)
const coins=Array.from({length:36},()=>{const c=token.clone();scene.add(c);return c})
const blockTypes=[3,1,2,0,1,2,3,1,2]
const blocks=blockTypes.map(type=>obstacle(scene,type))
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
 $('strong').textContent=Math.floor(distance)+' m  •  '+count+' coins'+(paused?'':'  •  Best '+best)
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
 const step=dt*Math.min(22,9.5+distance*.022)
 distance+=step;phase+=dt*Math.min(19,12+distance*.012)
 road.position.z=distance%160;next.position.z=road.position.z-160
 x=T.MathUtils.damp(x,lane*2.4,15,dt)
 jump=Math.max(0,jump-dt);slide=Math.max(0,slide-dt)
 const height=jump?1.72*Math.sin(Math.PI*jump/.84):0
 for(const c of coins){
  c.position.z+=step;c.rotation.y=.6*Math.sin(phase*.35+c.position.z*.4)
  if(c.position.z>4){c.position.z-=108;c.visible=true}
  if(c.visible&&Math.abs(c.position.z)<.65&&Math.abs(x-c.position.x)<.78&&height<1.06){count++;c.visible=false}
 }
 $('nav span').textContent=Math.floor(distance)+' m';$('nav b').textContent='🪙 '+count
 blocks.forEach((b,i)=>{
  b.position.z+=step
  if(b.position.z>6){b.position.z-=171;b.position.x=2.4*(Math.floor(Math.random()*3)-1)}
  const t=blockTypes[i]
  if(Math.abs(b.position.z)<(t===3?4.2:t===0?1.38:.37)&&Math.abs(x-b.position.x)<1.23){
   if(t===0||t===3||(t===1&&height<.84)||(t===2&&!slide))stop(false)
  }
 })
 return height
}
render.setAnimationLoop(now=>{
 if(state!=='run')return
 const frameDt=Math.min(.1,Math.max(1/240,(now-stamp)/1000));stamp=now
 let dt=frameDt,height=0
 while(dt>0&&state==='run'){height=tick(Math.min(dt,1/60));dt-=1/60}
 pose(x,height,slide,phase,frameDt);shadow.position.set(x,.03,0)
 cam.position.set(x*.61,3.18,6);cam.lookAt(x*.6,1.48,-4)
 updateTrees(distance)
 updateShops(distance)
 render.render(scene,cam)
})
