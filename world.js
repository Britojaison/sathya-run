import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,14,10),round=new RoundedBoxGeometry(1,1,1,2,.18)
const materials=new Map()
function part(parent,geo,color,x,y,z,w,h,d){
 if(!materials.has(color))materials.set(color,color.isMaterial?color:new T.MeshStandardMaterial({color}))
 const m=new T.Mesh(geo,materials.get(color))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const box=(p,...a)=>part(p,cube,...a),oval=(p,...a)=>part(p,orb,...a),soft=(p,...a)=>part(p,round,...a)
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
function label(text,bg,fg){
 const c=document.createElement('canvas');c.width=512;c.height=128
 const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128)
 ctx.fillStyle=fg;ctx.textAlign='center';ctx.font='900 68px Arial';ctx.fillText(text,256,88,480)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map})
}
function photo(name){
 const map=new T.TextureLoader().load('/assets/'+name);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({map,transparent:true})
}
const logo=photo('logo.png'),red=0xe51b27,gold=0xffbd10,navy=0x16203b,skin=0xbd6943
export function runner(scene){
 const root=group(scene),body=group(root,0,.94),limbs=[]
 oval(body,red,0,.31,0,.29,.41,.195)
 oval(body,skin,0,.84,-.04,.18,.228,.18)
 oval(body,0x221820,0,.94,-.03,.208,.188,.196)
 for(let i=0;i<7;i++)oval(body,0x2d2021,(i-3)*.046,1.055+.04*Math.cos(i),-.09,.083,.085,.12)
 soft(body,0x9a1126,0,.36,.19,.43,.56,.22)
 soft(body,gold,0,.33,.301,.388,.39,.046)
 soft(body,red,0,.33,.317,.363,.363,.05)
 part(body,new T.PlaneGeometry(),logo,0,.35,.345,.3,.19,1)
 for(const s of [-1,1]){
  const leg=group(body,s*.134,0),knee=group(leg,0,-.438),arm=group(body,s*.31,.54)
  oval(leg,navy,0,-.2,0,.123,.286,.136)
  oval(knee,navy,0,-.18,0,.095,.264,.098)
  soft(knee,0xfff9e7,0,-.393,-.065,.192,.15,.33)
  soft(knee,red,0,-.44,-.06,.196,.06,.335)
  oval(arm,red,0,-.11,0,.112,.193,.111)
  oval(arm,gold,s*.099,-.104,0,.018,.129,.025)
  oval(arm,skin,0,-.28,0,.083,.183,.079)
  oval(arm,skin,0,-.39,-.128,.072,.078,.203)
  oval(arm,skin,0,-.38,-.313,.079,.086,.092)
  limbs.push({leg,knee,arm,s})
 }
 return (x,y,slide,t)=>{
  root.position.set(x,y,0);body.position.y=slide?.41:.945+.065*Math.abs(Math.sin(t))
  body.rotation.x=slide?-1.15:-.14;body.rotation.y=.09*Math.sin(t)
  for(const {leg,knee,arm,s} of limbs){
   const a=s*Math.sin(t)
   leg.rotation.x=slide?1.4:.27+a*.84;knee.rotation.x=slide?-.35:-.52-.47*s*Math.cos(t)
   arm.rotation.x=slide?-.6:-a*.95
  }
 }
}
// Batch repeated street details into instanced draws.
function batch(g){
 const batches=new Map()
 for(const m of [...g.children]){
  const key=m.material.uuid+m.geometry.uuid
  if(!batches.has(key))batches.set(key,[])
  batches.get(key).push(m)
 }
 for(const list of batches.values()){
  if(list.length<2)continue
  const m=new T.InstancedMesh(list[0].geometry,list[0].material,list.length)
  list.forEach((v,i)=>{v.updateMatrix();m.setMatrixAt(i,v.matrix);g.remove(v)});g.add(m)
 }
}
export function street(scene){
 const sky = document.createElement('canvas')
 sky.width = 2
 sky.height = 256
 const context = sky.getContext('2d')
 const gradient = context.createLinearGradient(0, 0, 0, sky.height)
 gradient.addColorStop(0, '#9ed9fb')
 gradient.addColorStop(0.38, '#ffefcc')
 context.fillStyle = gradient
 context.fillRect(0, 0, sky.width, sky.height)
 scene.background = new T.CanvasTexture(sky)
 scene.background.colorSpace = T.SRGBColorSpace
 scene.fog=new T.FogExp2(0xffefcc,.024)
 scene.add(new T.HemisphereLight(0xfff7e8,0xc3b6af,1.65))
 const sun=new T.DirectionalLight(0xffe3ac,2.15);sun.position.set(-8,12,5);scene.add(sun)
 const g=group(scene),store=photo('store.jpg')
 const signs=['FILTER COFFEE','4TH BLOCK','JAYANAGAR','FLOWERS'].map((v,i)=>label(v,['#984233','#204370','#096047','#b2264b'][i],'white'))
 box(g,0x515562,0,-.09,-68,32,.18,160)
 for(let i=0;i<40;i++)for(const s of [-1,1])box(g,0xffefcd,s*1.2,.006,8-i*4,.079,.01,1.86)
 for(const s of [-1,1]){
  box(g,0xc2a995,s*6,.09,-68,4,.18,160)
  for(let i=0;i<160;i++)box(g,i%2?0x25283a:0xffefd9,s*4,.109,11.5-i,.23,.22,1)
  for(let i=0;i<16;i++){
   const z=7-i*10,x=s*8.3,h=7+i%4
   if(s===1&&i>=1&&i<=3){
    if(i===2){
     const facade=part(g,new T.PlaneGeometry(),store,8,7.1,z,30,19.25,1);facade.rotation.y=-Math.PI/2
     box(g,red,7.7,4.38,z,.72,.16,25)
    }
   }
   if(i%3===0){
    box(g,0x965535,s*5.9,.64,z-3,1.15,.86,2.55)
    for(let k=0;k<15;k++)oval(g,[0xffbf16,0xf66610,0xff4171][k%3],s*(5.4+.33*(k%3)),1.13,z-4+Math.floor(k/3)*.49,.24,.24,.27)
   }
  }
 }
 batch(g);return g
}
let rickshawModel
function loadRickshaw() {
  if (rickshawModel) return rickshawModel
  const loader = new GLTFLoader()
  rickshawModel = Promise.all([
    loader.loadAsync('/assets/auto-rickshaw.glb'),
    loader.loadAsync('/assets/auto-rickshaw-mid.glb'),
    loader.loadAsync('/assets/auto-rickshaw-far.glb'),
  ]).then(([near, middle, far]) => {
    const lod = new T.LOD()
    lod.name = 'Sathya auto-rickshaw'
    // Use the full source mesh's pivot and width. The cropped shells have different bounds.
    const scale = 1.7 / 0.606024
    for (const model of [near.scene, middle.scene, far.scene]) {
      model.rotation.y = Math.PI
      model.scale.setScalar(scale)
      model.position.set(0.000224, 0.343142, -0.006531).multiplyScalar(scale)
    }
    lod.addLevel(near.scene, 0)
    lod.addLevel(middle.scene, 12, 0.06)
    lod.addLevel(far.scene, 24, 0.1)
    return lod
  })
  return rickshawModel
}
let busModel
function loadBus() {
  if (busModel) return busModel
  busModel = new GLTFLoader().loadAsync('/assets/shops/bus.glb').then(({ scene: bus }) => {
    // Rotate so the rear (+X in Blender) faces +Z toward the player/camera.
    bus.rotation.y = -Math.PI / 2
    const bounds = new T.Box3().setFromObject(bus)
    const size = bounds.getSize(new T.Vector3())
    const center = bounds.getCenter(new T.Vector3())
    bus.position.set(-center.x, -bounds.min.y, -center.z)
    const root = new T.Group()
    root.add(bus)
    // Match real BMTC bus proportions inside a 2.4m road lane: 2.25m wide, 3.05m tall, 8.2m long.
    root.scale.set(2.25 / size.x, 3.05 / size.y, 8.2 / size.z)
    return root
  })
  return busModel
}
export function obstacle(scene,type){
 const g=group(scene)
 if(type===0){
  soft(g,0x058254,0,.64,0,1.65,.86,2)
  soft(g,gold,0,1.37,0,1.71,1.03,2.03)
  soft(g,0x172d3c,0,1.4,1,1.27,.54,.085)
  box(g,gold,0,.53,1.02,.51,.17,.04)
  for(const s of [-1,1]){
   soft(g,0x191d28,.62*s,.27,0,.31,.55,1.85)
   soft(g,red,.65*s,.69,1.02,.17,.25,.085)
  }
  loadRickshaw().then(model => {
    g.clear()
    g.add(model.clone())
  }).catch(error => console.warn('Auto-rickshaw model unavailable', error))
 }else if(type===3){
  soft(g,0x164a94,0,.6,0,2.2,1.2,8.2)
  soft(g,0xf2f3ef,0,2.1,0,2.2,1.8,8.2)
  soft(g,0x1e252b,0,2.2,4.11,1.85,.75,.05)
  box(g,gold,0,.42,4.12,.62,.24,.04)
  loadBus().then(model => {
    g.clear()
    g.add(model.clone())
  }).catch(error => console.warn('Bus model unavailable', error))
 }else{
  const h=type===1?.63:1.72
  for(const s of [-1,1])box(g,0xd55326,s*.94,h/2,0,.103,h,.17)
  box(g,gold,0,h,0,2.1,.42,.2)
  for(let i=-2;i<=2;i++)box(g,navy,i*.39,h,.105,.19,.44,.02).rotation.z=-.46
 }
 return g
}
