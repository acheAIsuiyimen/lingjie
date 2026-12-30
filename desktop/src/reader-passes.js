import {inheritBounce} from './bounce.js'
import {BufferAttribute} from 'three'
import {finishProgram} from './actors-finish.js'

// Partition existing C01 triangles in bind space. No vertex edits or
// decimation. Use a separating plane, not just the centre of a triangle:
// even the largest face spanning a boundary must use the richer program.
// The portrait grid maps p to 1.045*p - vec3(0, .9405, 0). Its maximum
// eye/skin field is 77.47 mm by 105.94 mm around (0,.7808,-.092),
// with 42 mm depth. The atlas for locks and collar extends below it.
export function divideReader(p,src){
 const masks=new Uint8Array(p.count)
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   masks[i]=(y<1.299?64:0)|(x<-.078?1:0)|(x>.078?2:0)|
     (y<1.54?4:0)|(y>1.754?8:0)|(z<-.131?16:0)|(z>-.046?32:0)
 }
 const indices=src.array,region=new Uint8Array(src.count/3),counts=[0,0,0]
 for(let j=0,k=0;j<src.count;j+=3,k++){
    const bits=masks[indices[j]]&masks[indices[j+1]]&masks[indices[j+2]]
    const area=bits&64?2:bits?1:0
    region[k]=area;counts[area]+=3
 }
 const list=counts.map(n=>new BufferAttribute(new indices.constructor(n),1))
 const heads=[0,0,0]
 for(let j=0,k=0;j<src.count;j+=3,k++){
    const area=region[k],a=list[area].array,offset=heads[area]
    a[offset]=indices[j];a[offset+1]=indices[j+1];a[offset+2]=indices[j+2]
    heads[area]+=3
 }
 return list
}
export function readerPasses(mesh,full,extra){
 const mat=mesh.material,g=mesh.geometry,p=g.attributes.position
 if(!mat?.isMeshStandardMaterial||mat.transparent||mat.wireframe||g.groups.length||
     !mesh.isSkinnedMesh||mesh.parent?.name!=='C01'||g.morphAttributes.position)return false
 const index=new Map(),version=p.version
 for(const src of [full,extra])if(src){
   const sections=divideReader(p,src)
   if(sections[0].count&&sections[1].count)index.set(src,{sections,v:src.version})
 }
 if(!index.size)return false
 const outer=mat.clone(),robe=mat.clone()
 finishProgram(outer,0,0,'hair')
 finishProgram(robe,0,0,'cloth')
 inheritBounce(mat,[outer,robe])
 const prior=mesh.onBeforeRender,post=mesh.onAfterRender
 let previous,parts
 function reset(){
   if(previous){g.setIndex(previous);previous=null;parts=null}
 }
 mesh.onBeforeRender=function(r,scene,eye,geometry,m,group){
   reset()
   prior.call(this,r,scene,eye,geometry,m,group)
   if(mesh.userData.singlePass||m!==mat||group||geometry!==g||!eye?.isPerspectiveCamera||
     scene?.userData?.mirrorPass||scene?.overrideMaterial||g.drawRange.start||
     g.drawRange.count<g.index?.count||mat.wireframe||mat.transparent||mat.displacementMap||
     g.attributes.position!==p||version!==p.version)return
   const entry=index.get(g.index)
   if(!entry||g.index.version!==entry.v)return
   previous=g.index
   parts=entry.sections
   g.setIndex(parts[0])
 }
 mesh.onAfterRender=function(r,scene,eye,geometry,m,group){
   try{
     // The renderer has just set the object's normal and model-view
     // transforms and updated its skeleton. Share them for both draws.
     if(parts&&geometry===g&&g.index===parts[0]){
       g.setIndex(parts[1])
       r.renderBufferDirect(eye,scene,g,outer,mesh,null)
       if(parts[2].count){
         g.setIndex(parts[2])
         r.renderBufferDirect(eye,scene,g,robe,mesh,null)
       }
     }
   }finally{
     reset()
     post.call(this,r,scene,eye,geometry,m,group)
   }
 }
 mat.addEventListener('dispose',()=>{outer.dispose();robe.dispose()})
 return true
}
