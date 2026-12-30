import {jadeGate} from './jade-gate.js'
import {preloadDye} from './portrait-dye.js'
import {sunFrustum} from './sun-frustum.js'
import {returningCranes} from './valley-cranes.js'
import {frameBudget} from './frame-budget.js'
import {portraitLife} from './portrait.js'
import {outerPalace} from './far-pavilion.js'
import {skyRide} from './sky-ride.js'
import {heavens} from './celestial.js'
import {createEncounter} from './encounter.js'
import {binding,attach} from './rig-cache.js'
import {lightField} from './bounce.js'
import {createDeckReflection} from './deck-reflection.js'
import {distance,warmIndex} from './distance.js'
import {materialBudget,releaseAfterUpload} from './runtime-maps.js'
import {cabinet} from './studio.js'
import {flightWake} from './wind.js'
import {seekVista} from './vistas.js'
import {createLens} from './lens.js'
import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {sites,npcs,mounts} from './sites.js'
import {buildArchitecture,buildForestCabin,buildSkyRing} from './architecture.js'
import {createActors} from './actors.js'
import {terrain} from './terrain.js'
import {atmosphere} from './sky.js'
import {createMotion} from './motion.js'
import {river,artifacts} from './river.js'
import {createStory} from './story.js'
import {makeAudio} from './sound.js'
import {buildProps} from './story-props.js'
const V=T.Vector3,canvas=document.querySelector('#world'),cover=document.querySelector('#cover'),begin=document.querySelector('#begin')
const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
renderer.setClearColor(0x90acbf)
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.16,7200)
scene.name='灵界 · 借景成灯'
const s={pos:new V(0,650,-605),yaw:Math.PI,pitch:0,bank:0,speed:0,vy:0,t:0,dt:.016,started:false,flying:false,mount:0,site:1,hour:16.78,weather:0,night:0,wind:.24,camera,settings:{},lamps:[],villagers:[],target:null,distance:0,stage:0,prop:0,pose:'idle',shoulder:1,miracle:0,hidePlayer:false,fps:0,ground:650,invite:null,route:0,finale:false}
const audio=makeAudio()
const sky=atmosphere(scene,renderer),land=terrain(scene,sky.noise),arch=buildArchitecture(scene),cabin=buildForestCabin(scene),ring=buildSkyRing(scene)
const farPalace=outerPalace(scene,sky),cranes=returningCranes(scene),gateWind=jadeGate(scene)
const wake=flightWake(scene),water=river(scene,sky),lens=createLens(renderer,scene,camera)
const bounce=lightField(arch,sky),deckReflection=createDeckReflection(renderer,scene,camera,arch)
const direct=sunFrustum(sky.sun,camera,arch.group)
s.floor=(x,z,y)=>Math.max(0,land.floor(x,z,y),arch.floor(x,z,y),cabin.floor(x,z,y))
// Let WebKit present a frame between groups of decoded textures and rig installations.
const sunSide=new V(),sunUp=new V(),up=new V(0,1,0)
function stabilizeSun(){
 const sun=sky.sun,light=s.lightDir,target=sun.target.position
 const width=s.sunSpan=sun.shadow.camera.right
 const units=2*width/sun.shadow.mapSize.x
 sunSide.crossVectors(up,light).normalize()
 sunUp.crossVectors(light,sunSide)
 for(const axis of [sunSide,sunUp]){
  const v=target.dot(axis)
  const snap=Math.round(v/units)*units-v
  sun.position.addScaledVector(axis,snap);target.addScaledVector(axis,snap)
 }
}
const yieldDraw=()=>new Promise(done=>{
 const f=setTimeout(done,54)
 requestAnimationFrame(()=>{clearTimeout(f);done()})
})
let lastInstall=Promise.resolve()
function slot(){
 const next=lastInstall.then(yieldDraw)
 lastInstall=next
 return next
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const res=new Map(), bad=[], readyModels=new Set()
const hint=document.getElementById('hint')
T.DefaultLoadingManager.onProgress=url=>{
 if(!begin.disabled||!url.endsWith('.glb'))return
 readyModels.add(url)
 hint.textContent='已载入 '+readyModels.size+' 件景物 · 正在布光'
}
async function load(id){
 if(res.has(id))return res.get(id)
 const pending=(async()=>{
  try{
   const [g,data]=await Promise.all([loader.loadAsync('assets/models/'+id+'.glb'),binding(id),preloadDye(id)])
   let o=g.scene
   const staged=id.startsWith('C')&&id!=='C01'
   if(staged)await slot()
   await materialBudget(o,id)
   if(data)attach(o,id,data)
   if(staged)await slot()
   o.traverse(m=>{if(m.isMesh){
    m.castShadow=true;m.receiveShadow=true
    m.material.normalScale?.setScalar(/^[BL]/.test(id)?.89:.71)
    if(m.material.map)m.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
   }})
   releaseAfterUpload(o)
   return o
  }catch(e){console.error('模型载入失败',id,e);bad.push(id);return null}
 })()
 res.set(id,pending);return pending
}
const celestial=heavens(scene,loader,sky)
const actors=createActors(scene,load,npcs,s.floor,['R01','R02','R04','R05','R07','R09','R10','R14','R16']),art=artifacts(scene,actors,arch,load)
const m=createMotion(s,actors,land,arch,cabin,audio.sound,art)
const encounter=createEncounter(s,actors,m,audio.sound)
const props=buildProps(scene,actors)
let acclimate=0,savedAt=0,nextWeather=390,miracleEnd=0,forcedTime=false
const saveKey='lingjie.journey.1'
const presets=[[0,16],[1,5.5],[0,20.25],[4,22]]
function save(){if(s.encounter||!s.started||story.paused||s.boat)return
 try{localStorage.setItem(saveKey,JSON.stringify(m.snapshot()))}catch{}
}
function miracle(n){
 s.miracle=n;miracleEnd=s.t+115
 if(n===1){seekVista(m,s,1)}
 if(n===2&&!s.finale){seekVista(m,s,3)}
 if(n===3){m.restore({pos:[1232,206,-153],yaw:-2.78,camYaw:-2.74,camPitch:.165,pitch:0,hour:22,mount:0,weather:4,zoom:1.6})}
 if(n){s.weather=presets[n][0];s.hour=presets[n][1];forcedTime=true;audio.sound('chime')}
}
const api={state:s,encounter:()=>encounter.start(),vista:i=>{miracle(0);forcedTime=true;nextWeather=s.t+395;return seekVista(m,s,i)},travel:id=>{m.travel(id);story.reached();audio.sound('wind')},mount:m.mount,setTime:h=>{s.hour=h;forcedTime=true},setWeather:n=>{s.weather=n;nextWeather=s.t+419},miracle,capture,
 pose:v=>v==='boat'?m.boat():(s.pose=v),equip:n=>s.prop=n,name:n=>s.name=n,reset:m.reset,route:n=>s.route=n,invite:v=>s.invite=v,
 place:n=>props?.place(n,s),clearPlaced:()=>props?.clearPlaced(),
 restore:p=>{m.restore(p);forcedTime=true},frameBridge:m.frameBridge,sound:audio.sound}
const story=createStory(api)
m.bind(story,canvas)
const warm=Promise.all([celestial.ready,bounce.ready,arch.mountGate?.(load),lens.ready,actors.ready,art.bring('L01'),art.bring('L02'),art.bring('A15'),art.bring('L03')])
// Start the silent audio cache while models are in flight. It must never
// hold the title buttons behind another asynchronous readiness condition.
const prepareAudio=setTimeout(()=>audio.prepare(),0)
const studio=cabinet(renderer,scene,begin)
const ride=skyRide(scene,s,m,actors,cover,audio,studio,()=>{sync();fit()})
// Warm the actual wardrobe and materials while the title is visible;
 // every step yields to input and subsequent calls share the load promises.
const initialized=new WeakSet()
async function prepareObject(root){
 if(!root)return
 const maps=new Set()
 root.traverse(o=>{
  if(o.isMesh)for(const mat of [o.material].flat())for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap']){
   const tex=mat[k]
   if(tex?.image&&!initialized.has(tex)){maps.add(tex);initialized.add(tex)}
  }
 })
 for(const tex of maps){
  await slot()
  if(!renderer.getContext().isContextLost())renderer.initTexture(tex)
 }
 await slot()
 bounce.update(s,actors)
 await lens.prime(root)
}
// Shader compilation can finish before Metal has issued a first draw.
// Poll without blocking the UI. A failed sync cannot lock the title.
async function drainUploads(){
 const gl=renderer.getContext()
 if(gl.isContextLost())return
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!fence)return
 gl.flush()
 const end=performance.now()+3000
 try{
   do{
     await slot()
   }while(!gl.isContextLost()&&performance.now()<end&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
 }finally{gl.deleteSync(fence)}
}
// A shader compiled for the daylight title does not warm the transparent
// sleeves in the river, the koi depth pass, or the blossom shadow casters.
// Exercise their actual material/geometry combinations without moving the
// player's camera, advancing the walk, or touching the save and audio clocks.
function primeNightBridge(eye,target){
 const shadows=renderer.shadowMap,auto=shadows.autoUpdate,refresh=shadows.needsUpdate
 const sample={...s,dt:0,previewRide:true,previewWalk:true,rideTime:17,
   camera:eye,pos:new V(-14,.57,1.55),hour:19.48,hidePlayer:true,flying:true,ground:0}
 eye.position.set(-32,2.73,-2.29);eye.lookAt(1.5,9.55,0)
 eye.fov=41.9;eye.updateProjectionMatrix();eye.updateMatrixWorld(true)
 function stage(frame){
  sky.update(frame);arch.update(frame);land.update(frame);celestial.update(frame)
  art.update(frame);actors.update(frame);art.afterActors(frame);props.update(frame)
  distance(frame,actors);water.update(frame);bounce.update(frame,actors)
 }
 try{
  shadows.autoUpdate=true
  stage(sample)
  renderer.setRenderTarget(target)
  renderer.render(scene,eye)
  // The first pose positions the carriers. Their four poles depend on the
  // hand matrices updated by the scene pass. Redraw once with those visible.
  art.afterActors(sample)
  renderer.render(scene,eye)
 }finally{
  shadows.autoUpdate=auto;shadows.needsUpdate=refresh
  stage({...s,dt:0})
  water.update(s)
  stabilizeSun()
 }
}
async function stock(){
 await slot()
 await Promise.all([lens.prime(scene),warmIndex(actors.models.C01,'C01')])
 // All three statues have a near and a far mesh. Their first visible
 // frame is a fast tilt into the sky. Upload both ranges before takeoff.
 await prepareObject(celestial.root)
 // Overlap decoding, but keep all uploads on the same bounded queue.
 const list=['C02','C03','M04','M05','C05','C06','C04','M01','M02','M03']
 const step=async()=>{
   while(list.length){
     const id=list.shift()
     const obj=await actors.preload(id)
     if(obj?.source){await Promise.all([prepareObject(obj.group),warmIndex(obj,id)])}
   }
 }
 // These two reliefs can first appear during a rapid gallery pan or
 // the cut to the bridge. Upload them at title time, off the motion path.
 const town=art.bring('A26').then(()=>prepareObject(art.art.A26))
 await Promise.all([actors.prepareCrowd(()=>story.villagers,slot,prepareObject),step(),step(),town,prepareObject(art.art.L03)])
 await slot()
 // Draw the actual bridge and gate materials once on a small HDR target.
 // The title camera, journey, input state and save slot remain untouched.
 const target=new T.WebGLRenderTarget(96,54,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,samples:2})
 const prev=renderer.getRenderTarget(),eye=new T.PerspectiveCamera(84,16/9,.16,7200)
 const vis=new Map()
 const include=o=>{if(o&&!vis.has(o)){vis.set(o,o.visible);o.visible=true}}
 try{
  for(const e of actors.crowd)include(e.root)
  for(const [id,o] of Object.entries(actors.people)){include(o);include(actors.models[id]?.pins)}
  // The hand props are created lazily when their owner is visible.
  props.update(s)
  const light=renderer.shadowMap.autoUpdate
  try{
   renderer.shadowMap.autoUpdate=false
   for(const o of Object.values(art.art))include(o)
   for(const [x,y,z,a,b,c] of [[0,6,-23,0,8,0],[-31,3.18,-2.12,0,9,0],[0,644,-492,0,650,-461],[-527,560,-314,-580,505,310],[0,650,-603,-80,2134,743]]){
    eye.position.set(x,y,z);eye.lookAt(a,b,c)
    eye.updateMatrixWorld()
    const sample={...s,dt:0,camera:eye,pos:eye.position}
    // Include the inlaid floor and both sets of pennants in the gate pass.
    arch.update(sample);land.update(sample);celestial.update(sample);gateWind(sample)
    renderer.setRenderTarget(target)
    renderer.render(scene,eye)
   }
   // Exercise both vertex layouts even when the title hides the upper tier.
   for(const {o,levels} of celestial.figs.slice(0,3)){
    include(o);for(const level of levels)include(level)
   }
   renderer.render(scene,eye)
   if(actors.models.C01?.lampPalm)ride.warm(renderer,eye)
   // Bind each skinned mount to a temporary root for one tiny draw.
   // The live saddle stays unoccupied and no movement cycles advance.
   const stand=new T.Group(),ringOrigin=wake.iris.position.clone()
   stand.position.copy(s.pos);scene.add(stand)
   try{
    for(const id of ['M01','M02','M03','M04','M05']){
     const model=actors.models[id]?.group
     if(model&&!model.parent)stand.add(model)
    }
    // Compiling the regular outfit misses the actual saddle buffers and
    // draw state. Submit the seated tunic, both trains, summoning ring
    // and speed trail to the same small target as the mounts. Leave the
    // rig, wind history, camera and gameplay clocks untouched.
    for(const part of actors.models.C01.group.children)if(part.isSkinnedMesh&&!part.visible)include(part)
    include(wake.mesh);include(wake.iris)
    wake.iris.position.copy(s.pos)
    eye.position.copy(s.pos).add(new V(7,2,4));eye.lookAt(s.pos)
    eye.updateMatrixWorld()
    renderer.shadowMap.autoUpdate=light
    renderer.render(scene,eye)
   }finally{
    wake.iris.position.copy(ringOrigin)
    stand.clear();stand.removeFromParent()
   }
  }finally{renderer.shadowMap.autoUpdate=light;arch.update(s);land.update(s);celestial.update(s);gateWind(s)}
  for(const [o,state] of vis)o.visible=state
  primeNightBridge(eye,target)
 }finally{
  renderer.setRenderTarget(prev)
  for(const [o,state] of vis)o.visible=state
  target.dispose()
 }
 await drainUploads()
 await slot()
 await slot()
}
const budget=frameBudget()
s.frameHealth=budget.health
let lastWidth=0,lastHeight=0,lastMode
function fit(force=false){
 const q=(s.rideSettings||story.settings).quality,ratio=innerWidth/innerHeight
 if(q!==lastMode){budget.reset();lastMode=q}
 const w=q==='low'?1120:q==='high'?1920:1440
 const dpr=s.rideSettings?.quality==='high'?Math.max(2,window.devicePixelRatio||1):window.devicePixelRatio||1
 const factor=q==='native'?Math.min(dpr,Math.sqrt(8847360/(innerWidth*innerHeight)),renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)):Math.min(w/innerWidth,(w*.625)/innerHeight,dpr)
 const width=Math.round(innerWidth*factor/2)*2,height=Math.round(innerHeight*factor/2)*2
 if(lastWidth!==width||lastHeight!==height||force){
  renderer.setSize(width,height,false);lastWidth=width;lastHeight=height;
  const badge=document.querySelector('#lj-size')
  const rideBadge=document.querySelector('#rideSize')
  if(rideBadge)rideBadge.textContent=width+'×'+height
  if(badge)badge.textContent=width+' × '+height+' px'
  camera.aspect=ratio;camera.updateProjectionMatrix()
 }
}
addEventListener('resize',()=>fit(true))
let frames=0,previous=performance.now(),drawn=0,sec=previous
function sync(){
 const d=story.state
 s.settings=s.rideSettings||story.settings;s.storyPage=story.page;s.stage=d.stage;s.target=story.target;s.finale=story.finale;s.lamps=story.lamps;s.hidePlayer=story.hidePlayer||(!story.photo&&s.view?.index===3);s.photo=story.photo;s.villagers=story.villagers;s.accessories=d.accessories;s.trained=d.mountSteps
}
function update(delta){
 sync()
 s.dt=story.paused?0:delta
 s.t+=s.dt
 arch.terraceBell(s)
 art.update(s) // Advance moving obstacle meshes before sampling their transforms.
 if(!s.encounter&&!s.previewZenith&&!s.previewRide)m.tick(delta)
 if(s.started&&!story.paused&&!s.encounter){
  if(s.view&&(s.mount||Math.hypot(s.pos.x-s.view.pos[0],s.pos.y-s.view.pos[1],s.pos.z-s.view.pos[2])>3))s.view=null
  if(!forcedTime&&s.stage<=2)s.hour=T.MathUtils.damp(s.hour,16.78+2.03*(1-T.MathUtils.smoothstep(s.pos.y,6,642)),.39,s.dt)
  else s.hour=(s.hour+s.dt/120)%24
  if(s.t>nextWeather){
   let sequence=[1,4,1,3,2,0]
   s.weather=sequence[acclimate++%sequence.length];nextWeather=s.t+360+Math.random()*190
   if(s.settings.subtitles)story.toast(['云收天青','云影正移过朱墙','江雾上岸','檐外落了细雨','风起，宜借势而行','初雪'][s.weather])
  }
  if(s.miracle&&s.t>miracleEnd)miracle(0)
  if(s.t-savedAt>3){save();savedAt=s.t}
 }
 if(s.previewRide)ride.frame();else if(s.encounter)encounter.step(s.dt);else m.positionCamera()
 sky.update(s);stabilizeSun();celestial.update(s);arch.update(s);cabin.update(s);land.update(s);water.update(s);farPalace(s);cranes(s);gateWind(s)
 portraitLife(s);actors.update(s);ride.track();if(!s.encounter&&(!s.previewRide||s.previewWalk))m.resolvePeople?.();art.afterActors?.(s);distance(s,actors);props?.update(s);wake.update(s)
 if(s.previewRide)audio.update(s,actors.models.C01?.gait)
 if(s.started){audio.update(s,actors.models.C01?.gait);if(!s.encounter)story.update(s)}
 renderer.toneMappingExposure=(s.photo?.exposure||1)*(s.lampStudy?.834:1.06+.28*s.night)
}
function draw(){
 bounce.update(s,actors);deckReflection.update(s);direct.draw(lens,s)
}
async function capture(opts){
 const max=story.settings.quality==='low'?1600:story.settings.quality==='native'?Math.min(3840,Math.max(2560,lastWidth)):2560,wi=Math.min(max,Math.floor(max*camera.aspect)),he=Math.round(wi/camera.aspect)
 try{
  renderer.setSize(wi,he,false);update(0);draw()
  return canvas.toDataURL('image/jpeg',.99)
 }finally{fit(true);draw()}
}
function frame(now){
 // The static cover hides the world while stock() warms the shaders.
 // Keep the upload queue running without rendering the hidden valley.
 if(begin.disabled){previous=now;requestAnimationFrame(frame);return}
 if(!s.started&&!s.previewRide&&!s.previewZenith&&!studio.active&&now-previous<31){requestAnimationFrame(frame);return}
 const frameMS=now-previous,dt=Math.min(.067,Math.max(.0001,frameMS*.001));previous=now
 if(studio.active){studio.draw();requestAnimationFrame(frame);return}
 if(document.hidden){budget.reset();requestAnimationFrame(frame);return}
 update(dt)
 if(lastMode!==s.settings.quality)fit()
 budget.step(frameMS,s)
 if(story.paused&&!story.photo&&drawn++%9!==0){requestAnimationFrame(frame);return}
 draw()
 frames++
 if(now-sec>1100){
  s.fps=frames*1000/(now-sec)
  sec=now;frames=0
 }
 requestAnimationFrame(frame)
}
function start(){
 if(s.started||s.previewRide||s.previewZenith||begin.disabled)return
 s.started=true;cover.classList.add('hide');audio.start()
 m.travel(1)
 if(story.stage>0){
  try{const previous=JSON.parse(localStorage.getItem(saveKey));if(previous){m.restore(previous);forcedTime=s.stage>2}}catch{}
 }
 m.tick(0);m.positionCamera();story.start()
 if(story.stage===0)story.toast('走到窗前，按 E 接住那盏灯',4400)
 setTimeout(()=>cover.hidden=true,920)
}
begin.onclick=start
// The title preview uses the same two live vista cameras. Never start a new
// journey, run its triggers or save the preview location over a player's slot.
const toHeavens=document.getElementById('toHeavens'),skyNav=document.getElementById('skyNav')
let previewStart=null
function watchHeavens(i){
 if(s.started||studio.active||begin.disabled)return
 if(!previewStart)previewStart=m.snapshot()
 s.previewZenith=true
 cover.inert=true;cover.classList.add('hide');skyNav.hidden=false
 seekVista(m,s,10+i)
 for(let j=0;j<2;j++)skyNav.children[j].setAttribute('aria-pressed',String(j===i))
 skyNav.children[i].focus({preventScroll:true})
}
function exitHeavens(){
 if(!previewStart)return
 s.previewZenith=false;s.view=null
 m.restore(previewStart);previewStart=null
 skyNav.hidden=true;cover.inert=false;cover.classList.remove('hide');toHeavens.focus({preventScroll:true})
}
toHeavens.onclick=()=>watchHeavens(0)
skyNav.children[0].onclick=()=>watchHeavens(0)
skyNav.children[1].onclick=()=>watchHeavens(1)
skyNav.children[2].onclick=exitHeavens
window.addEventListener('keydown',e=>{
 if(s.started||s.previewRide||studio.active)return
 if(s.previewZenith){
  if(e.code==='Enter'||e.code==='Space'){e.stopImmediatePropagation();return}
  e.preventDefault();e.stopImmediatePropagation()
  if(e.code==='Escape')exitHeavens()
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')watchHeavens(s.view.index===10?1:0)
 }else if(e.code==='Enter'&&!e.target.closest('a')&&e.target!==toHeavens&&e.target.id!=='toStudio'&&e.target.id!=='toRide'&&e.target.id!=='toWalk'&&e.target.id!=='toArc'&&e.target.id!=='toLamp'&&e.target.id!=='toWing'){e.preventDefault();start()}
},true)
addEventListener('pagehide',event=>{
 save()
 if(!event.persisted){clearTimeout(prepareAudio);audio.dispose()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();audio.pause()}else if(s.started||s.previewRide)audio.resume()})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();save();let target=document.querySelector('#error');target.textContent='图形环境正在恢复，游历已保存。';target.hidden=false})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
fit(true)
update(0);draw()
requestAnimationFrame(frame)
warm.then(async()=>{
 document.querySelector('#hint').textContent='正在备好飞骑与灯火'
 await stock().catch(e=>console.warn('预载中断，改为按需载入',e))
 document.querySelector('#toWing').hidden=![1,2,3,4,5].every(k=>actors.models['M0'+k]?.source)
 document.querySelector('#toRide').hidden=!actors.models.M04?.source
 document.querySelector('#toArc').hidden=!actors.models.C01?.source
 document.querySelector('#toLamp').hidden=!actors.models.C01?.lampPalm
 document.querySelector('#toWalk').hidden=!actors.models.C01?.source
 update(0);draw()
 begin.disabled=false;toHeavens.hidden=false;document.getElementById('toStudio').hidden=false
 document.getElementById('cover').classList.remove('opening')
 begin.textContent=story.stage?'续游灵界':'入画启程'
 hint.textContent=bad.length?'部分景物未载入，可刷新重试':story.stage?'山河卷已存于此机':'按回车键，或点击入画'
}).catch(error=>{
 console.error('场景初始化失败',error)
 window.showGameFailure()
})
