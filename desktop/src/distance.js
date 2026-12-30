import {readerPasses} from './reader-passes.js'
import {installCrop,croppedIndex} from './portrait-cull.js'
import {BufferAttribute,Vector3} from 'three'
// Only alternate triangle indices. The original vertices, skinning,
// cloth motion, material channels and skeleton stay shared at every range.
export const packVersion=0x31444f4c
const center=new Vector3(),baseTan=Math.tan(55*Math.PI/360)
export function signature(g){
 let hash=2166136261
 const index=g.index.array,p=g.attributes.position
 for(let i=0;i<index.length;i+=251)hash=Math.imul(hash^index[i],16777619)
 for(let i=0;i<p.count;i+=83)hash=Math.imul(hash^Math.round(p.getY(i)*1000000),16777619)
 return hash>>>0
}
const records=new WeakMap()
// In this Three.js renderer the sun uses an orthographic shadow camera.
// renderBufferDirect reads the index between these paired callbacks. Never
// add a duplicate mesh: the actor's current pose, cut and visibility apply.
function shadowIndex(entry,part){
 const {mesh,g,low,full}=part
 if(Array.isArray(mesh.material)||g.groups.length>1)return
 // Reflection passes shade subpixel ripples. They use the same rig at
 // every distance, with the compact index only while the mirror draws.
 const prior=mesh.onBeforeRender,post=mesh.onAfterRender
 mesh.onBeforeRender=function(renderer,scene,camera,geometry,mat,group){
   prior.call(this,renderer,scene,camera,geometry,mat,group)
   if(entry.reflections&&scene?.userData?.mirrorPass&&geometry===g&&g.index===full&&!group){
     part.mirrored=true
     g.setIndex(low)
   }
 }
 mesh.onAfterRender=function(renderer,scene,camera,geometry,mat,group){
   if(part.mirrored){part.mirrored=false;g.setIndex(full)}
   post.call(this,renderer,scene,camera,geometry,mat,group)
 }
 const before=mesh.onBeforeShadow,after=mesh.onAfterShadow
 mesh.onBeforeShadow=function(renderer,object,camera,shadowCamera,geometry,depth,group){
   before.call(this,renderer,object,camera,shadowCamera,geometry,depth,group)
   if(entry.proxy&&shadowCamera?.isOrthographicCamera&&geometry===g&&g.index===full&&!group&&!depth?.wireframe){
     part.shadow=true
     g.setIndex(low)
   }
 }
 mesh.onAfterShadow=function(renderer,object,camera,shadowCamera,geometry,depth,group){
   if(part.shadow){part.shadow=false;g.setIndex(full)}
   after.call(this,renderer,object,camera,shadowCamera,geometry,depth,group)
 }
}
function prepare(actor,id){
 const meshes=actor.group.children.filter(o=>o.isSkinnedMesh&&o.geometry.index?.count>210000)
 const parts=meshes.map(mesh=>({mesh,g:mesh.geometry,full:mesh.geometry.index,shadow:false}))
 const entry={parts,far:false,ready:false,proxy:false}
 records.set(actor,entry)
 if(!parts.length)return entry
 entry.loaded=(async()=>{
   const res=await fetch('assets/lod/'+id+'.vol')
   if(!res.ok)return
   const data=new Uint32Array(await res.arrayBuffer())
   if(data[0]!==packVersion||data[1]!==+id.slice(1)||data[2]!==parts.length)return
   let cursor=3
   for(const part of parts){
     const g=part.g,n=data[cursor++],full=data[cursor++],hash=data[cursor++],len=data[cursor++]
     if(n!==g.attributes.position.count||full!==part.full.count||hash!==signature(g)||!len||len%3||len>=full||cursor+len>data.length)return
     const low=data.subarray(cursor,cursor+len)
     for(let j=0;j<len;j++)if(low[j]>=n)return
     part.low=new BufferAttribute(low,1)
     cursor+=len
   }
   if(cursor!==data.length)return
   for(const part of parts)shadowIndex(entry,part)
   // Prepare once while the title is loading. The regular index gets
   // restored before the next shadow, reflection or gameplay camera.
   if(id==='C01'){
     const body=parts.find(({mesh})=>mesh.visible)
     if(body)installCrop(body.mesh,body.full)
     for(const {mesh,full} of parts)readerPasses(mesh,full,croppedIndex(mesh))
   }
   entry.ready=true
 })().catch(()=>{}) // Missing optional indices always retain the original mesh.
 return entry
}
// Load the fitted index before any material is first seen on a route.
// The original skinned attributes and collision geometry stay in memory.
export function warmIndex(actor,id){
 if(!actor?.source||!/^C0[1-6]$/.test(id))return
 return (records.get(actor)||prepare(actor,id)).loaded
}
export function distance(s,actors){
 const eye=s.camera?.position
 if(!eye||!actors?.models)return
 const q=s.settings?.quality||'auto'
 const enabled=(q==='low'||q==='auto'||q==='high')&&!s.photo&&s.storyPage!=='talk'
 // In the broad 214 m gallery the sun texels cover ~10 cm. Keep
 // all the face detail in colour and use the fitted index for shadows.
 const reflect=q!=='native'&&!s.photo&&s.storyPage!=='talk'&&s.sunSpan!=null
 const broad=s.sunSpan>=45&&!s.photo&&s.storyPage!=='talk'
 const zoom=Math.max(1,(s.camera.zoom||1)*baseTan/Math.tan((s.camera.fov||55)*Math.PI/360))
 for(let k=1;k<=6;k++){
  const id='C0'+k,actor=actors.models[id],pivot=k===1?actors.player:actors.people?.[id]
  if(!actor?.source||!pivot)continue
  let e=records.get(actor)
  if(!e){
    if(!(enabled||broad||reflect)||!pivot.visible)continue
    e=prepare(actor,id)
  }
  if(!e.ready)continue
  // The seated rider is above the pivot. Resolve through the saddle,
  // including its changing height and bank, before estimating screen size.
  const p=actor.group.localToWorld(center.set(0,.91,0))
  const range=(eye.x-p.x)**2+(eye.y-p.y)**2+(eye.z-p.z)**2
  const cut=((q==='low'?11:q==='high'?14.5:14)-(e.far?1.5:0))*zoom
  const far=enabled&&(q!=='high'||k>1)&&range>cut*cut
  // The sun is orthographic. In the 46 m gate atlas a shadow texel is
  // 22 mm wide. The fitted index retains the silhouette at this scale.
  const shadowCut=s.sunSpan>=20?(e.proxy?2.16:2.45):(e.proxy?3.18:3.5)*zoom
  e.reflections=reflect
  e.proxy=!far&&(broad||enabled&&range>shadowCut*shadowCut)
  // Backstop for an interrupted shadow draw (e.g. a lost WebGL context).
  for(const part of e.parts)if(part.shadow||part.mirrored){part.shadow=part.mirrored=false;part.g.setIndex(part.full)}
  if(e.far===far)continue
  e.far=far
  for(const part of e.parts)part.g.setIndex(far?part.low:part.full)
 }
}
