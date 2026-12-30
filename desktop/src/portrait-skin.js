import {ShaderChunk} from 'three'

// Keep Three's four named matrices and both original accumulation shaders.
// A zero weight can occur in ANY slot, even before a nonzero contribution.
// Build a private version of the chunk. Other materials keep the stock one.
const include='#include <skinbase_vertex>'
let slots=''
const guarded=ShaderChunk.skinbase_vertex.replace(
 /mat4\s+(boneMat[XYZW])\s*=\s*getBoneMatrix\(\s*skinIndex\.([xyzw])\s*\)\s*;/g,
 (original,name,axis)=>{
   if(name[7]!==axis.toUpperCase())return original
   slots+=axis
   return `mat4 ${name} = mat4(0.0);
   if (skinWeight.${axis} != 0.0) ${name} = getBoneMatrix(skinIndex.${axis});`
 })

export function portraitSkin(shader,enabled=true){
 if(!enabled||slots!=='xyzw'||!shader.vertexShader.includes(include))return false
 shader.vertexShader=shader.vertexShader.replace(include,guarded)
 return true
}

// Install after finishSurface has assigned its two callbacks. Toggling this
// only changes the material's program key, never the rig or geometry.
const installed=new WeakMap()
export function setPortraitSkin(material,enabled=true){
 if(!material?.isMaterial||slots!=='xyzw')return false
 let state=installed.get(material)
 if(!state){
   if(!enabled)return false
   state={active:false}
   installed.set(material,state)
   const compile=material.onBeforeCompile,cache=material.customProgramCacheKey
   material.onBeforeCompile=function(shader,renderer){
     compile.call(this,shader,renderer)
     portraitSkin(shader,state.active)
   }
   material.customProgramCacheKey=function(){
     return cache.call(this)+(state.active?'|skin-nonzero-v1':'')
   }
 }
 if(state.active!==!!enabled){
   state.active=!!enabled
   material.needsUpdate=true
 }
 return state.active
}
