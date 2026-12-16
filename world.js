import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,14,10),round=new RoundedBoxGeometry(1,1,1,2,.18),curbGeo=new RoundedBoxGeometry(.23,.22,.982,1,.035)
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
const openingBanners=new Map()
function openingBanner(headline,subline){
 const key=headline+'|'+subline
 if(openingBanners.has(key))return openingBanners.get(key)
 const c=document.createElement('canvas');c.width=512;c.height=128
 const ctx=c.getContext('2d')
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const draw=img=>{
  ctx.fillStyle='#e51b27';ctx.fillRect(0,0,512,128)
  ctx.strokeStyle='#ffbd10';ctx.lineWidth=6;ctx.strokeRect(3,3,506,122)
  // Diagonal hazard stripes on left & right ends
  ctx.save();ctx.beginPath();ctx.rect(6,6,54,116);ctx.rect(452,6,54,116);ctx.clip()
  ctx.fillStyle='#ffbd10'
  for(let x=-40;x<560;x+=28){
   ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+14,0);ctx.lineTo(x-16,128);ctx.lineTo(x-30,128);ctx.closePath();ctx.fill()
  }
  ctx.restore()
  // Sathya circular S emblem
  ctx.save();ctx.beginPath();ctx.arc(102,64,38,0,Math.PI*2);ctx.clip()
  if(img){ctx.drawImage(img,485,0,530,530,64,26,76,76)}
  else{ctx.fillStyle='#ffea00';ctx.fillRect(64,26,76,76)}
  ctx.restore()
  ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(102,64,38,0,Math.PI*2);ctx.stroke()
  // Store opening text
  ctx.textAlign='center'
  ctx.fillStyle='#ffea00';ctx.font='900 22px Arial';ctx.fillText(subline,294,44,290)
  ctx.fillStyle='#ffffff';ctx.font='900 44px Arial';ctx.fillText(headline,294,94,290)
  map.needsUpdate=true
 }
 draw(null)
 const img=new Image();img.src='/assets/logo.png';img.onload=()=>draw(img)
 const mat=new T.MeshBasicMaterial({map})
 openingBanners.set(key,mat);return mat
}
function asphaltMaterial(){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d')
 ctx.fillStyle='#4e525e';ctx.fillRect(0,0,256,256)
 // Subtle darker tyre wear bands & tonal patches
 for(let i=0;i<18;i++){
  ctx.fillStyle=i%2?'rgba(32,35,44,0.14)':'rgba(95,100,112,0.10)'
  ctx.fillRect((i*47)%256,(i*89)%256,28+(i%20),20+(i%24))
 }
 // Fine aggregate stone grain
 for(let i=0;i<2200;i++){
  ctx.fillStyle=i%3===0?'rgba(255,255,255,0.08)':i%3===1?'rgba(18,20,26,0.16)':'rgba(120,124,132,0.10)'
  ctx.fillRect((i*67)%256,(i*131)%256,1+(i%2),1+((i>>1)%2))
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(8,40)
 map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.93})
}
function curbMaterial(bg,grain){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d')
 ctx.fillStyle=bg;ctx.fillRect(0,0,128,128)
 // Faded paint patches & road grime blotches
 for(let i=0;i<14;i++){
  ctx.fillStyle=i%2?'rgba(45,40,32,0.18)':'rgba(255,248,225,0.14)'
  ctx.fillRect((i*37)%116,(i*61)%116,12+(i%14),8+(i%12))
 }
 // Exposed concrete chips along edges and corners
 for(let i=0;i<16;i++){
  ctx.fillStyle=i%2?'#8c8980':'#6e6b63'
  const ex=(i*41)%120,ey=i%3===0?(i*13)%14:i%3===1?112+(i%12):(i*73)%120
  ctx.fillRect(ex,ey,4+(i%8),3+(i%6))
 }
 for(let i=0;i<520;i++){
  ctx.fillStyle=i%3===0?'rgba(255,255,255,0.12)':i%3===1?'rgba(20,18,14,0.18)':grain
  ctx.fillRect((i*53)%128,(i*97)%128,2+(i%3),1+(i%2))
 }
 // Worn edge scuffing & dark seam dirt
 ctx.fillStyle='rgba(30,26,22,0.22)'
 ctx.fillRect(0,0,128,7);ctx.fillRect(0,121,128,7)
 ctx.fillRect(0,0,4,128);ctx.fillRect(124,0,4,128)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.9})
}
function footpathMaterial(){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d')
 ctx.fillStyle='#9b836f';ctx.fillRect(0,0,256,256)
 const shades=['#cbb29d','#c2a892','#d4bca8','#b99e88']
 const rows=4,cols=4,w=256/cols,h=256/rows
 for(let r=0;r<rows;r++){
  const off=(r%2)*(w/2)
  for(let col=-1;col<=cols;col++){
   ctx.fillStyle=shades[(r*3+col+4)%shades.length]
   ctx.fillRect(col*w+off+2,r*h+2,w-4,h-4)
   ctx.fillStyle='rgba(255,248,236,0.16)'
   ctx.fillRect(col*w+off+2,r*h+2,w-4,3)
  }
 }
 for(let i=0;i<700;i++){
  ctx.fillStyle=i%2?'rgba(255,255,255,0.06)':'rgba(40,28,18,0.06)'
  ctx.fillRect((i*73)%256,(i*137)%256,2,2)
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(3,120)
 map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.9})
}
function jayanagarSignMaterial(blockKn,blockEn,roadKn,roadEn,pointLeft){
 const c=document.createElement('canvas');c.width=512;c.height=320
 const ctx=c.getContext('2d')
 // BBMP royal blue background
 ctx.fillStyle='#0648a8';ctx.fillRect(0,0,512,320)
 // Double white border following the arrow/pentagon silhouette
 const tipX=pointLeft?14:498,neckX=pointLeft?96:416,backX=pointLeft?498:14
 const trace=inset=>{
  const t=pointLeft?tipX+inset:tipX-inset
  const n=pointLeft?neckX+inset*.4:neckX-inset*.4
  const b=pointLeft?backX-inset:backX+inset
  ctx.beginPath()
  ctx.moveTo(t,160);ctx.lineTo(n,14+inset);ctx.lineTo(b,14+inset)
  ctx.lineTo(b,306-inset);ctx.lineTo(n,306-inset);ctx.closePath()
 }
 ctx.strokeStyle='#ffffff';ctx.lineWidth=6;trace(0);ctx.stroke()
 ctx.lineWidth=2.5;trace(10);ctx.stroke()
 // Bold white directional chevron on the pointed end
 ctx.strokeStyle='#ffffff';ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round'
 ctx.beginPath()
 if(pointLeft){ctx.moveTo(106,82);ctx.lineTo(44,160);ctx.lineTo(106,238)}
 else{ctx.moveTo(406,82);ctx.lineTo(468,160);ctx.lineTo(406,238)}
 ctx.stroke()
 // Small white Vidhana Soudha / BBMP crest box at top center
 const cx=pointLeft?295:217
 ctx.fillStyle='#ffffff';ctx.fillRect(cx-18,30,36,28)
 ctx.fillStyle='#0648a8';ctx.fillRect(cx-13,38,26,15)
 ctx.fillStyle='#ffffff';ctx.fillRect(cx-6,33,12,6)
 // Bilingual Kannada + English text
 ctx.textAlign='center';ctx.fillStyle='#ffffff'
 ctx.font='700 26px "Noto Sans Kannada",sans-serif';ctx.fillText(blockKn,cx,105,275)
 ctx.font='800 26px Arial,sans-serif';ctx.fillText(blockEn,cx,142,275)
 ctx.fillRect(cx-125,156,250,2)
 ctx.font='700 25px "Noto Sans Kannada",sans-serif';ctx.fillText(roadKn,cx,198,275)
 ctx.font='800 25px Arial,sans-serif';ctx.fillText(roadEn,cx,235,275)
 // Bottom BBMP strip
 ctx.fillStyle='rgba(255,255,255,0.92)';ctx.fillRect(pointLeft?108:32,262,372,26)
 ctx.fillStyle='#0648a8';ctx.font='900 15px Arial,sans-serif';ctx.fillText('BBMP • JAYANAGAR',cx,280,350)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({map})
}
function addJayanagarSign(parent,s,z,blockKn,blockEn,roadKn,roadEn){
 const pointLeft=s<0
 const sg=group(parent,s*4.25,.18,z)
 sg.rotation.y=-s*.28
 const postGeo=new T.CylinderGeometry(.032,.032,1.24,8)
 const postMat=new T.MeshStandardMaterial({color:0x9aa2aa,metalness:.55,roughness:.45})
 for(const px of [-.24,.24]){
  const post=new T.Mesh(postGeo,postMat)
  post.position.set(px,.62,-.04);sg.add(post)
 }
 // Arrow-shaped board using Shape + ExtrudeGeometry
 const tipX=pointLeft?-.74:.74,neckX=pointLeft?-.48:.48,backX=pointLeft?.68:-.68
 const shape=new T.Shape()
 shape.moveTo(tipX,0);shape.lineTo(neckX,.44);shape.lineTo(backX,.44)
 shape.lineTo(backX,-.44);shape.lineTo(neckX,-.44);shape.closePath()
 const boardGeo=new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false})
 const board=new T.Mesh(boardGeo,new T.MeshStandardMaterial({color:0xd8dfe8,metalness:.3,roughness:.5}))
 board.position.set(0,1.62,-.018);sg.add(board)
 // Front & back textured faces mapped to [0..1] UVs matching the arrow silhouette
 const faceGeo=new T.ShapeGeometry(shape)
 const pos=faceGeo.attributes.position,uv=faceGeo.attributes.uv
 for(let i=0;i<pos.count;i++){
  uv.setXY(i,(pos.getX(i)+.74)/1.48,(pos.getY(i)+.44)/.88)
 }
 const faceMat=jayanagarSignMaterial(blockKn,blockEn,roadKn,roadEn,pointLeft)
 const front=new T.Mesh(faceGeo,faceMat);front.position.set(0,1.62,.02);sg.add(front)
}
let flagMat
function featherFlagMaterial(){
 if(flagMat)return flagMat
 const c=document.createElement('canvas');c.width=128;c.height=384
 const ctx=c.getContext('2d')
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const draw=img=>{
  ctx.clearRect(0,0,128,384)
  ctx.save();ctx.beginPath()
  ctx.moveTo(10,380);ctx.lineTo(10,48);ctx.quadraticCurveTo(10,8,64,8)
  ctx.quadraticCurveTo(118,8,118,64);ctx.lineTo(118,350);ctx.quadraticCurveTo(64,384,10,380)
  ctx.closePath();ctx.clip()
  ctx.fillStyle='#e51b27';ctx.fillRect(0,0,128,384)
  ctx.fillStyle='#ffbd10';ctx.fillRect(0,0,22,384);ctx.fillRect(108,0,20,384)
  ctx.save();ctx.beginPath();ctx.arc(64,74,34,0,Math.PI*2);ctx.clip()
  if(img){ctx.drawImage(img,485,0,530,530,30,40,68,68)}
  else{ctx.fillStyle='#ffea00';ctx.fillRect(30,40,68,68)}
  ctx.restore()
  ctx.textAlign='center';ctx.fillStyle='#ffffff';ctx.font='900 22px Arial'
  ctx.fillText('SATHYA',64,142,84)
  ctx.fillStyle='#ffea00';ctx.font='900 18px Arial'
  for(const [idx,word] of ['GRAND','OPENING','•','NOW','OPEN'].entries()){
   ctx.fillText(word,64,188+idx*34,84)
  }
  ctx.restore()
  map.needsUpdate=true
 }
 draw(null)
 const img=new Image();img.src='/assets/logo.png';img.onload=()=>draw(img)
 flagMat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.4,side:T.DoubleSide})
 return flagMat
}
const poleMatDark=new T.MeshStandardMaterial({color:0x1d2b24,metalness:.5,roughness:.5})
const lampGlowMat=new T.MeshBasicMaterial({color:0xfff0b3})
const benchWoodMat=new T.MeshStandardMaterial({color:0x8a4f28,roughness:.85})
const benchStoneMat=new T.MeshStandardMaterial({color:0x949087,roughness:.9})
const binGreenMat=new T.MeshStandardMaterial({color:0x1b8a3e,roughness:.5})
const binBlueMat=new T.MeshStandardMaterial({color:0x1863b8,roughness:.5})
function addFeatherFlag(parent,s,z){
 const fg=group(parent,s*4.36,.18,z)
 fg.rotation.y=-s*.2
 const base=new T.Mesh(new T.CylinderGeometry(.16,.18,.05,8),poleMatDark);base.position.y=.025;fg.add(base)
 const pole=new T.Mesh(new T.CylinderGeometry(.02,.025,2.7,6),poleMatDark);pole.position.y=1.35;fg.add(pole)
 const banner=new T.Mesh(new T.PlaneGeometry(.62,1.88),featherFlagMaterial())
 banner.position.set(-s*.32,1.78,0);fg.add(banner)
}
function addStreetlight(parent,s,z){
 const lg=group(parent,s*4.48,.18,z)
 const base=new T.Mesh(new T.CylinderGeometry(.11,.14,.35,8),poleMatDark);base.position.y=.175;lg.add(base)
 const pole=new T.Mesh(new T.CylinderGeometry(.045,.065,5.1,8),poleMatDark);pole.position.y=2.55;lg.add(pole)
 const arm=new T.Mesh(new T.CylinderGeometry(.032,.038,.9,6),poleMatDark)
 arm.rotation.z=s*1.25;arm.position.set(-s*.4,5.15,0);lg.add(arm)
 const hood=new T.Mesh(new T.BoxGeometry(.34,.08,.2),poleMatDark);hood.position.set(-s*.82,5.28,0);lg.add(hood)
 const bulb=new T.Mesh(new T.BoxGeometry(.26,.04,.14),lampGlowMat);bulb.position.set(-s*.82,5.24,0);lg.add(bulb)
}
function addBench(parent,s,z){
 const bg=group(parent,s*6.35,.18,z)
 bg.rotation.y=-s*Math.PI/2
 for(const lx of [-.65,.65]){
  const leg=new T.Mesh(new T.BoxGeometry(.12,.42,.46),benchStoneMat);leg.position.set(lx,.21,0);bg.add(leg)
  const post=new T.Mesh(new T.BoxGeometry(.08,.44,.08),benchStoneMat);post.position.set(lx,.62,-.2);bg.add(post)
 }
 for(const sz of [-.14,0,.14]){
  const slat=new T.Mesh(new T.BoxGeometry(1.56,.05,.11),benchWoodMat);slat.position.set(0,.44,sz);bg.add(slat)
 }
 for(const by of [.62,.78]){
  const back=new T.Mesh(new T.BoxGeometry(1.56,.10,.05),benchWoodMat);back.position.set(0,by,-.18);bg.add(back)
 }
}
function addTwinBins(parent,s,z){
 const tg=group(parent,s*4.52,.18,z)
 const stand=new T.Mesh(new T.CylinderGeometry(.03,.03,.72,6),poleMatDark);stand.position.y=.36;tg.add(stand)
 const bar=new T.Mesh(new T.BoxGeometry(.05,.05,.72),poleMatDark);bar.position.y=.52;tg.add(bar)
 const binGeo=new T.CylinderGeometry(.15,.13,.52,10)
 const gBin=new T.Mesh(binGeo,binGreenMat);gBin.position.set(0,.48,-.22);tg.add(gBin)
 const bBin=new T.Mesh(binGeo,binBlueMat);bBin.position.set(0,.48,.22);tg.add(bBin)
}
const cartWoodMat=new T.MeshStandardMaterial({color:0x8a5229,roughness:.85})
const cartDarkMat=new T.MeshStandardMaterial({color:0x4a2c16,roughness:.9})
const cartCrateMat=new T.MeshStandardMaterial({color:0xb8844c,roughness:.88})
const wheelTyreMat=new T.MeshStandardMaterial({color:0x22252b,roughness:.9})
const fruitMats=[
 new T.MeshStandardMaterial({color:0xffb81c,roughness:.5}),
 new T.MeshStandardMaterial({color:0xe85a1b,roughness:.55}),
 new T.MeshStandardMaterial({color:0x2d8a3e,roughness:.6}),
 new T.MeshStandardMaterial({color:0xd92638,roughness:.5})
]
let cartAwningMat
function awningMaterial(){
 if(cartAwningMat)return cartAwningMat
 const c=document.createElement('canvas');c.width=128;c.height=64
 const ctx=c.getContext('2d')
 for(let i=0;i<8;i++){
  ctx.fillStyle=i%2?'#fdf2db':'#d94e28'
  ctx.fillRect(i*16,0,16,64)
 }
 ctx.fillStyle='rgba(0,0,0,0.12)';ctx.fillRect(0,56,128,8)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 cartAwningMat=new T.MeshStandardMaterial({map,roughness:.85,side:T.DoubleSide})
 return cartAwningMat
}
function addVendorCart(parent,s,z,variant){
 const cg=group(parent,s*5.9,.18,z)
 // Cart deck & side rails
 const bed=new T.Mesh(new T.BoxGeometry(1.18,.14,2.45),cartWoodMat);bed.position.y=.68;cg.add(bed)
 for(const rx of [-.56,.56]){
  const rail=new T.Mesh(new T.BoxGeometry(.05,.14,2.45),cartDarkMat);rail.position.set(rx,.80,0);cg.add(rail)
 }
 for(const rz of [-1.2,1.2]){
  const end=new T.Mesh(new T.BoxGeometry(1.18,.14,.05),cartDarkMat);end.position.set(0,.80,rz);cg.add(end)
 }
 // Handlebar at back
 const handle=new T.Mesh(new T.CylinderGeometry(.022,.022,1.0,6),cartDarkMat)
 handle.rotation.x=Math.PI/2;handle.position.set(0,.78,1.38);cg.add(handle)
 // Wheels (2 large side wheels + front/back support legs)
 const wheelGeo=new T.CylinderGeometry(.32,.32,.07,12)
 for(const wz of [-.68,.68]){
  const w=new T.Mesh(wheelGeo,wheelTyreMat)
  w.rotation.z=Math.PI/2;w.position.set(-s*.62,.32,wz);cg.add(w)
  const leg=new T.Mesh(new T.BoxGeometry(.07,.62,.07),cartDarkMat)
  leg.position.set(s*.50,.31,wz);cg.add(leg)
 }
 // 4 corner posts + striped fabric canopy
 const postGeo=new T.CylinderGeometry(.026,.026,1.32,6)
 for(const px of [-.54,.54])for(const pz of [-1.14,1.14]){
  const p=new T.Mesh(postGeo,cartDarkMat);p.position.set(px,1.40,pz);cg.add(p)
 }
 const roof=new T.Mesh(new T.BoxGeometry(1.36,.04,2.62),awningMaterial())
 roof.position.set(-s*.04,2.08,0);roof.rotation.z=s*.14;cg.add(roof)
 // 3 wooden crates with realistic sized fruit/coconut clusters
 const crateGeo=new T.BoxGeometry(.92,.14,.68)
 const fruitGeo=new T.SphereGeometry(.095,8,6)
 for(let cIdx=0;cIdx<3;cIdx++){
  const cz=-.76+cIdx*.76
  const crate=new T.Mesh(crateGeo,cartCrateMat);crate.position.set(0,.82,cz);cg.add(crate)
  const fMat=fruitMats[(cIdx+variant)%fruitMats.length]
  for(let r=0;r<2;r++)for(let col=0;col<3;col++){
   const f=new T.Mesh(fruitGeo,fMat)
   f.position.set((col-1)*.24,.91,(r-.5)*.22+cz)
   f.scale.set(1.05,.9,1.05);cg.add(f)
  }
  // Top layer pyramid
  for(let col=0;col<2;col++){
   const f=new T.Mesh(fruitGeo,fMat)
   f.position.set((col-.5)*.22,1.02,cz);cg.add(f)
  }
 }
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
  if(!m.isMesh)continue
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
function landmarkBillboardMaterial(){
 const c=document.createElement('canvas');c.width=512;c.height=256
 const ctx=c.getContext('2d')
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const draw=img=>{
  ctx.fillStyle='#e51b27';ctx.fillRect(0,0,512,256)
  ctx.strokeStyle='#ffbd10';ctx.lineWidth=10;ctx.strokeRect(5,5,502,246)
  if(img){
   ctx.fillStyle='#ffffff';ctx.fillRect(24,20,464,166)
   ctx.drawImage(img,0,0,img.width,img.height,110,24,292,158)
  }else{
   ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.font='900 82px Arial'
   ctx.fillText('SATHYA',256,130)
  }
  ctx.fillStyle='#16203b';ctx.fillRect(24,192,464,46)
  ctx.fillStyle='#ffea00';ctx.textAlign='center';ctx.font='900 24px Arial'
  ctx.fillText('JAYANAGAR • GRAND OPENING',256,223,440)
  map.needsUpdate=true
 }
 draw(null)
 const img=new Image();img.src='/assets/logo.png';img.onload=()=>draw(img)
 return new T.MeshBasicMaterial({map,fog:false})
}
export function sathyaTower(scene){
 const tw=group(scene,0,0,-54)
 // Elevated 3D Sathya Landmark Billboard framed cleanly below the tree canopy and well above the bus
 const frame=new T.Mesh(new T.BoxGeometry(8.1,3.0,.36),new T.MeshBasicMaterial({color:0xb8141e,fog:false}))
 frame.position.set(0,6.0,-.2);tw.add(frame)
 const face=new T.Mesh(new T.PlaneGeometry(7.7,2.75),landmarkBillboardMaterial())
 face.position.set(0,6.0,0);tw.add(face)
 return tw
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
 const g=group(scene),store=photo('store.jpg'),paver=footpathMaterial(),roadMat=asphaltMaterial()
 const curbYellow=curbMaterial('#eab316','rgba(160,110,10,0.18)')
 const curbGreen=curbMaterial('#157a3a','rgba(10,70,30,0.18)')
 const signs=['FILTER COFFEE','4TH BLOCK','JAYANAGAR','FLOWERS'].map((v,i)=>label(v,['#984233','#204370','#096047','#b2264b'][i],'white'))
 box(g,roadMat,0,-.09,-68,32,.18,160)
 for(let i=0;i<40;i++)for(const s of [-1,1])box(g,0xffefcd,s*1.2,.006,8-i*4,.079,.01,1.86)
 for(const s of [-1,1]){
  box(g,paver,s*6,.09,-68,4,.18,160)
  for(let i=0;i<160;i++){
   const jx=((i*17+s*5)%7-3)*.003,jy=((i*23+s*3)%5-2)*.004
   const cb=part(g,curbGeo,i%2?curbGreen:curbYellow,s*4+jx,.109+jy,11.5-i,1,1,1)
   cb.rotation.set(((i*13)%5-2)*.006,((i*19)%5-2)*.008,((i*11)%5-2)*.012)
  }
  for(let i=0;i<16;i++){
   const z=7-i*10,x=s*8.3,h=7+i%4
   if(s===1&&i>=1&&i<=3){
    if(i===2){
     const facade=part(g,new T.PlaneGeometry(),store,8,7.1,z,30,19.25,1);facade.rotation.y=-Math.PI/2
     box(g,red,7.7,4.38,z,.72,.16,25)
    }
   }
   if(i%3===0){
    addVendorCart(g,s,z-3,i)
   }
  }
 }
 const jSigns=[
  [-1,-18,'ಜಯನಗರ 2ನೇ ಬ್ಲಾಕ್','Jayanagar 2nd Block','14ನೇ ಅಡ್ಡ ರಸ್ತೆ','14th Cross Road'],
  [1,-56,'ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್','Jayanagar 4th Block','11ನೇ ಮುಖ್ಯ ರಸ್ತೆ','11th Main Road'],
  [-1,-96,'ಜಯನಗರ 3ನೇ ಬ್ಲಾಕ್','Jayanagar 3rd Block','9ನೇ ಮುಖ್ಯ ರಸ್ತೆ','9th Main Road'],
  [1,-134,'ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್','Jayanagar 4th Block','ಸತ್ಯ ಶೋರೂಂ →','Sathya Showroom']
 ]
 for(const [s,z,bk,be,rk,re] of jSigns)addJayanagarSign(g,s,z,bk,be,rk,re)
 // Sathya Grand Opening feather flags leading up to and framing the showroom
 for(const [s,z] of [[1,4],[1,-28],[-1,-32],[1,-74],[-1,-110]])addFeatherFlag(g,s,z)
 // Jayanagar streetlights every ~65m (staggered on left and right)
 for(const [s,z] of [[-1,-24],[1,-54],[-1,-89],[1,-119]])addStreetlight(g,s,z)
 // Park benches tucked between trees
 for(const [s,z] of [[-1,-12],[1,-52],[-1,-102],[1,-138]])addBench(g,s,z)
 // Classic BBMP green/blue twin dustbins along the footpath
 for(const [s,z] of [[-1,-38],[1,-78],[-1,-118]])addTwinBins(g,s,z)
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
  for(const s of [-1,1]){
   box(g,red,s*.94,h/2,0,.11,h,.18)
   box(g,gold,s*.94,.04,0,.22,.08,.28)
   box(g,gold,s*.94,h+.23,0,.15,.06,.22)
  }
  box(g,gold,0,h,0,2.1,.44,.2)
  const banner=openingBanner(type===1?'GRAND OPENING':'NOW OPEN!','SATHYA • JAYANAGAR')
  part(g,new T.PlaneGeometry(),banner,0,h,.105,2.04,.40,1)
 }
 return g
}
