// Do not keep 4K grayscale channels resident for every visitor to the
// bridge. Only change runtime sampling, leaving the GLB and studio intact.
export async function materialBudget(root,id){
 const diffuse=/^C|^A0/.test(id)?4096:id[0]==='R'?1024:2048
 const detail=diffuse===4096?2048:id[0]==='R'?512:1024
 const grouped=new Map()
 root.traverse(m=>{
  if(!m.isMesh)return
  for(const mat of [m.material].flat()){
   for(const key of ['map','normalMap','metalnessMap','roughnessMap','aoMap','emissiveMap']){
    const tex=mat[key]
    if(!tex?.image)continue
    const prev=grouped.get(tex.image)||{src:new Set(),n:0}
    prev.n=Math.max(prev.n,key==='map'||key==='emissiveMap'?diffuse:key==='normalMap'?detail:id[0]==='R'?512:1024)
    prev.src.add(tex.source);grouped.set(tex.image,prev)
   }
  }
 })
 for(const [img,{src,n}] of grouped){
  const ratio=n/Math.max(img.width,img.height)
  if(ratio>=1)continue
  const w=Math.max(1,Math.round(img.width*ratio)),h=Math.max(1,Math.round(img.height*ratio))
  let small
  try{
    small=await createImageBitmap(img,{resizeWidth:w,resizeHeight:h,resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'})
  }catch{}
  if(!small||small.width!==w||small.height!==h){
    small?.close?.()
    const buffer=document.createElement('canvas')
    buffer.width=w;buffer.height=h
    const ctx=buffer.getContext('2d',{alpha:false})
    if(!ctx)continue
    ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h)
    small=buffer
  }
  for(const entry of src){entry.data=small;entry.needsUpdate=true}
  img.close?.()
 }
}

// These are immutable GLB textures for the single world renderer. The
// wardrobe uses a separate loader. Context restoration reloads the scene.
// Wait for *all* samplers of a given bitmap, including shared ORM channels.
export const materialStats={tracked:0,released:0,rgbaBytes:0}
export function releaseAfterUpload(root){
 const images=new Map()
 root.traverse(mesh=>{
   if(!mesh.isMesh)return
   for(const material of [mesh.material].flat()){
     for(const tex of Object.values(material)){
       if(!tex?.isTexture||tex.isRenderTargetTexture)continue
       const image=tex.image
       if(!image?.close||!image.width)continue
       if(!images.has(image))images.set(image,new Set())
       images.get(image).add(tex)
     }
   }
 })
 for(const [image,textures] of images){
   materialStats.tracked++
   for(const tex of textures){
     const previous=tex.onUpdate
     tex.onUpdate=function(t){
       this.onUpdate=previous
       previous?.call(this,t)
       textures.delete(tex)
       if(textures.size===0){
         materialStats.rgbaBytes+=image.width*image.height*4
         image.close()
         materialStats.released++
       }
     }
   }
 }
}
