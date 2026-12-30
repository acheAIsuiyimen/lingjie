import {preloadDye} from './portrait-dye.js'
import {lanternBackdrop,sittings} from './cabinet-light.js'
import {refineForm} from './portrait-form.js'
import {filigree} from './filigree.js'
import {jewelry,faces} from './portrait.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import library from './studio-index.json'
import './studio.css'
// Load a separate copy of each runtime mesh so gallery changes never affect the player.
export function cabinet(r,world,begin){
 const el=document.createElement('section')
 el.id='cabinet';el.hidden=true;el.setAttribute('aria-label','观物 · 景物鉴赏')
 document.body.appendChild(el)
 el.innerHTML=`<header><span>灵 界　 /　观 物</span><button data-back>返回　Esc</button></header>
 <div class="cx-info"><small></small><h2></h2><p></p><div class="cx-opts"><button data-face>近看</button><button data-mood aria-pressed="false" title="照影 · 人像布光">照影</button><button data-clay>白模</button><button data-light>换光</button><button data-reset>全貌</button></div></div>
 <div class="cx-status" role="status"></div>
 <div class="cx-foot"><p>拖动旋转　·　滚轮缩放　·　按住 ⇧ 拖动平移　·　双击看细节</p><nav>${library.map(({name},i)=>'<button data-i="'+i+'">'+name+'</button>').join('')}</nav></div>`
 const status=el.querySelector('.cx-status'),title=el.querySelector('h2'),summary=el.querySelector('.cx-info p')
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const studio=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.015,40),pivot=new T.Group()
 const key=new T.DirectionalLight(0xffdfc1,2.1),rim=new T.DirectionalLight(0xffce98,4.15),bounce=new T.DirectionalLight(0xc5dbff,.69)
 key.castShadow=true;key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-1.08,right:1.08,top:1.08,bottom:-1.08,near:1,far:9})
 key.shadow.normalBias=.0017;key.shadow.bias=-.000055;key.shadow.camera.updateProjectionMatrix()
 studio.add(pivot,key,rim,bounce,new T.HemisphereLight(0xc5deff,0xb6a188,.62))
 studio.environment=world.environment;studio.environmentIntensity=.325
 // Opaque cabinet shadows never sample the colour atlas. Keep their depth
 // uniforms independent of the world after the bitmaps are closed.
 const opaqueDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.BackSide})
 const clay=new T.MeshStandardMaterial({color:0xdac4a6,roughness:.72,metalness:0})
 const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader:`varying vec2 v;void main(){
   vec2 p=v-vec2(.558,.515);
   float h=exp(-11.*dot(p,p));
   float shade=exp(-221.*abs(p.y+.38)-44.*p.x*p.x);
   vec3 col=mix(vec3(.036,.061,.085),vec3(.296,.359,.358),h);
   float glow=exp(-9.*dot(p-vec2(.154,.12),p-vec2(.154,.12)));
   col+=vec3(.33,.215,.105)*glow;
   col+=vec3(.082,.053,.023)*exp(-49.*abs(.31*p.y-p.x+.17))*smoothstep(-.36,.35,p.y);
   col+=vec3(.015,.016,.013)*sin(p.y*7.+p.x*11.);
   gl_FragColor=vec4(col*(1.-.73*shade),1.);
  }`}))
 bg.frustumCulled=false;bg.renderOrder=-5;studio.add(bg)
 const gaze=new T.Vector3(),veil=lanternBackdrop(),moodButton=el.querySelector('[data-mood]')
 studio.add(veil.plane)
 let mood=false
 let ornaments=null,framed=false,oldSize
 let active=false,seq=0,index=0,model=null,yaw=0,tilt=0,zoom=1,panX=0,panY=0,lit=0,white=false,pressed=null,dirty=true,lastSize=0
 const reset=()=>{
   if(mood){mood=false;illuminate()}
   moodButton.hidden=index>5;moodButton.setAttribute('aria-pressed','false')
   framed=false;zoom=1;panX=panY=0;yaw=.24;tilt=library[index].id[0]==='C'?.028:.136;dirty=true
   el.querySelector('[data-face]').hidden=library[index].id[0]==='A'
 }
 const portrait=()=>{
   reset();framed=true
   if(index>=8){tilt=-.076;yaw=-.20;zoom=[2.53,2.73,3.02][index-8];return}
   tilt=-.018;yaw=[.152,-.19,.17,-.227,.24,-.19][index]
   zoom=[3.58,3.21,3.18,3.39,3.51,3.48][index]
 }
 const portraitOrFull=()=>index<6?portrait():reset()
 const illuminate=()=>{
   const framedMood=mood&&index<6
   bg.visible=!framedMood;veil.plane.visible=framedMood
   gaze.set(0,0,0)
   if(framedMood){
     gaze.set([-1.44,6.7,7.8,0,-4,2.9][index],[.3,.72,.19,0,0,0][index],[0,.14,.098,0,0,0][index])
     const side=sittings[index][4],factor=[1.,.9,1.08][lit]
     key.position.set(side,1.84+lit*.57,-1.59);key.intensity=[1.62,1.19,1.28,.94,1.47,1.51][index]*factor
     rim.position.set(-side*.749,1.96,3.11);rim.intensity=[5.92,7.35,6.8,7.28,5.74,5.21][index]*factor
     bounce.position.set(-side,.65,-2.89);bounce.intensity=.87
     key.color.setHex([0xffe6ca,0xffcc9e,0xfff5e7][lit])
     rim.color.setHex([0xffc999,0xffdfb0,0xffac74,0xffe8bd,0xffc992,0xffda99][index])
     bounce.color.setHex([0xc9dcff,0xffe3c9,0xbfd6ff][lit])
     studio.environmentIntensity=.267
     if(index===0){
       key.position.set(4.03,2.86,-.45);key.intensity=2.03*factor
       rim.position.set(2.69,3.08,3.61);rim.intensity=7.24*factor
       rim.color.setHex(0xffc584);bounce.intensity=.64
       studio.environmentIntensity=.221
     }
     dirty=true;return
   }
   studio.environmentIntensity=.325;rim.color.setHex(0xffce98);bounce.color.setHex(0xc5dbff)
   const x=[3.32,-4.6,.78][lit]
   key.position.set(x,lit===2?4.4:2.94,lit===2?-1.36:-3.07)
   key.intensity=[2.07,2.48,2.63][lit]
   rim.intensity=[3.2,4.4,3.12][lit];bounce.intensity=[.79,.81,1.1][lit]
   rim.position.set(-x,2.2,3.1);bounce.position.set(-x,.23,-2.46)
   key.color.setHex([0xffe0cb,0xffce91,0xfff5e6][lit])
   dirty=true
 }
 function moodFrame(){
   if(index>=6)return
   portrait();mood=true
   yaw=sittings[index][0];tilt=sittings[index][1];zoom=sittings[index][3]
   if(white){white=false;if(model)apply()}
   moodButton.setAttribute('aria-pressed','true');illuminate()
 }
 function dispose(o){
   if(!o)return
   if(o===model&&ornaments){const last=ornaments;ornaments=null;dispose(last)}
   pivot.remove(o)
   const textures=new Set()
   o.traverse(m=>{if(m.isMesh||m.isPoints){
    m.geometry.dispose()
    for(const mat of [m.userData.orig||m.material].flat()){
     for(const tx of Object.values(mat))if(tx?.isTexture)textures.add(tx)
     mat.dispose()
    }
   }})
   for(const tx of textures){tx.dispose();tx.image?.close?.()}
 }
 function apply(){
   model?.traverse(m=>{if(m.isMesh)m.material=white?clay:m.userData.orig})
   if(ornaments)ornaments.visible=!white
   el.querySelector('[data-clay]').textContent=white?'彩绘':'白模';dirty=true
 }
 let chain=Promise.resolve()
 function pick(i){
   index=(i+library.length)%library.length
   const ticket=++seq,entry=library[index]
   status.textContent='正在展开画卷';title.textContent=entry.name
   el.querySelector('small').textContent=entry.id+'　／　'+(entry.id[0]==='C'?'人物':entry.id[0]==='S'?'造像':'器物')
   summary.textContent=''
   for(let b of el.querySelectorAll('[data-i]'))b.setAttribute('aria-current',String(+b.dataset.i===index))
   el.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
   if(mood&&index<6)moodFrame();else portraitOrFull()
   el.dataset.loaded='';dispose(model);model=null
   chain=chain.then(async()=>{
     if(ticket!==seq)return
     const [{scene:obj}]=await Promise.all([loader.loadAsync('assets/'+entry.file+'.glb'),preloadDye(entry.id)])
     if(ticket!==seq){dispose(obj);return}
     let count=0
     obj.traverse(m=>{if(m.isMesh){count+=(m.geometry.index||m.geometry.attributes.position).count/3;m.userData.orig=m.material
       if(m.material.map)m.material.map.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy())
     }})
     summary.textContent=count.toLocaleString('zh-CN')+' 三角面'
     // The sky meshes face +Z in the landscape. The gallery camera looks from -Z.
     obj.rotation.y=entry.id[0]==='S'?Math.PI:entry.id==='A15'?-Math.PI/2:0
     let bounds=new T.Box3().setFromObject(obj),size=bounds.getSize(new T.Vector3())
     const fac=(entry.id[0]==='A'?1.664:1.881)/Math.max(size.x,size.y,size.z)
     obj.scale.setScalar(fac);obj.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-fac)
     obj.updateMatrixWorld(true)
     obj.traverse(m=>{if(m.isMesh){
      m.castShadow=m.receiveShadow=true
      if([m.material].flat().every(v=>!v.alphaTest&&!v.alphaMap&&!v.displacementMap&&!v.alphaToCoverage))
       m.customDepthMaterial=opaqueDepth
      if(index<6)refineForm(m.geometry,index,m.matrixWorld)
      if(index<6)for(const mat of [m.material].flat())jewelry(mat,m.matrixWorld.clone(),index,gaze)
     }})
     if(index<6){ornaments=filigree(obj,index);pivot.add(ornaments)}
     pivot.add(obj);model=obj;apply();status.textContent=''
     el.dataset.loaded=entry.id
   }).catch(e=>{if(ticket===seq){console.error(e);status.textContent='未能载入景物，请切换后重试'}})
 }
 function draw(){
   const aspect=innerWidth/innerHeight
   const width=Math.min(2432,Math.round(1520*aspect)),height=Math.round(width/aspect)
   if(r.domElement.width!==width||r.domElement.height!==height)r.setSize(width,height,false)
   let w=r.domElement.width,h=r.domElement.height
   if(!dirty&&lastSize===w*65536+h)return
   dirty=false;lastSize=w*65536+h
   cam.aspect=w/h;cam.zoom=zoom;cam.position.set(0,0,-4.31);cam.lookAt(0,0,0)
   cam.updateProjectionMatrix();pivot.rotation.set(-tilt,yaw,mood?sittings[index][2]:0,mood?'ZXY':'XYZ')
   if(mood)veil.apply(index,cam.aspect)
   const glints=ornaments?.getObjectByName('金线流光')
   if(glints)glints.visible=mood&&!white
   pivot.position.set(-.142*cam.aspect/zoom-panX/zoom,.111/zoom+panY/zoom,0)
   if(framed){
    const anchor=index>=8?new T.Vector3(0,[.57,.52,.6][index-8],[-.094,-.11,-.08][index-8]).applyQuaternion(pivot.quaternion):new T.Vector3(0,[.735,.663,.656,.702,.709,.733][index],faces[index][4]).applyQuaternion(pivot.quaternion)
    pivot.position.sub(anchor)
   }
   r.toneMappingExposure=mood?sittings[index][5]:library[index].id[0]==='C'?.956:1.015;r.setRenderTarget(null);r.render(studio,cam)
 }
 function close(){
   if(mood)reset()
   ++seq;active=false;pressed=null;el.hidden=true;document.body.classList.remove('museum-open')
   dispose(model);model=null;el.dataset.loaded=''
   if(oldSize)r.setSize(oldSize[0],oldSize[1],false)
   window.dispatchEvent(new Event('resize'));begin.focus({preventScroll:true})
 }
 document.getElementById('toStudio').onclick=()=>{
   if(begin.disabled)return
   oldSize=[r.domElement.width,r.domElement.height]
   active=true;pressed=null;el.hidden=false;document.body.classList.add('museum-open')
   illuminate();pick(index);el.querySelector('[data-back]').focus({preventScroll:true})
 }
 el.onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   const k=b.dataset
   if('back' in k)close()
   else if('i' in k)pick(+k.i)
   else if('reset' in k)reset()
   else if('face' in k)portrait()
   else if('mood' in k)mood?portrait():moodFrame()
   else if('clay' in k){white=!white;apply()}
   else if('light' in k){lit=(lit+1)%3;illuminate()}
 }
 el.onpointerdown=e=>{
   if(e.target.closest('button'))return
   pressed=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
   if(!pressed)return
   const dx=e.clientX-pressed[0],dy=e.clientY-pressed[1]
   pressed=[e.clientX,e.clientY]
   if(e.shiftKey||e.buttons===2){panX+=2.47*dx/innerHeight;panY-=2.47*dy/innerHeight}
   else{yaw+=dx*.008;tilt=T.MathUtils.clamp(tilt+dy*.006,-1.42,1.42)}
   dirty=true
 }
 el.oncontextmenu=e=>e.preventDefault()
 el.onlostpointercapture=el.onpointerup=el.onpointercancel=()=>pressed=null
 const magnify=(e,z)=>{
   const f=T.MathUtils.clamp(z,.64,10)/zoom
   panX=panX*f+(1-f)*2.47*(e.clientX-innerWidth*.558)/innerHeight
   panY=panY*f+(1-f)*2.47*(.455-e.clientY/innerHeight);zoom*=f;dirty=true
 }
 el.onwheel=e=>{if(!e.target.closest('nav')){e.preventDefault();magnify(e,zoom*Math.exp(-e.deltaY*.0021))}}
 el.ondblclick=e=>{if(!e.target.closest('button'))zoom>5?portraitOrFull():magnify(e,framed?5.2:3.42)}
 addEventListener('keydown',e=>{
   if(!active)return
   e.stopImmediatePropagation()
   if(e.code==='Escape')close()
   else if(e.code==='ArrowLeft')pick(index-1)
   else if(e.code==='ArrowRight')pick(index+1)
 },true)
 return {get active(){return active},draw}
}
