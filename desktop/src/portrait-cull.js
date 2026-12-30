import {BufferAttribute,Matrix4} from 'three'

// The low part is hidden only when every influencing bone maps its whole
// candidate box below the *same* clipping plane. Skinning is a convex
// combination, so this covers vertices and every point inside each face.
const installed=new WeakSet(),cropped=new WeakMap()
export const croppedIndex=mesh=>cropped.get(mesh)
export function installCrop(mesh,full){
 const g=mesh.geometry,skeleton=mesh.skeleton
 if(installed.has(mesh)||!mesh.isSkinnedMesh||!skeleton||!full||g.index!==full||
   mesh.parent?.name!=='C01'||Array.isArray(mesh.material)||
   g.groups.length||g.morphAttributes.position||mesh.material.displacementMap)return false
 const {position:p,skinIndex:id,skinWeight:w}=g.attributes
 if(!p||!id||!w||p.itemSize!==3||id.itemSize!==4||w.itemSize!==4||id.count!==p.count||w.count!==p.count||
   p.isInterleavedBufferAttribute||id.isInterleavedBufferAttribute||w.isInterleavedBufferAttribute||
   p.normalized||id.normalized||w.normalized||!(p.array instanceof Float32Array)||!(w.array instanceof Float32Array))return false
 const index=full.array,bones=skeleton.bones
 const coord=p.array,weights=w.array,joints=id.array
 const bins=Array.from(bones,(_,i)=>({i,x:Infinity,y:Infinity,z:Infinity,X:-Infinity,Y:-Infinity,Z:-Infinity}))
 const cut=.958
 // Include every low vertex even if its triangles straddle the seam.
 // This overestimate is safe and keeps preparation sequential.
 const below=new Uint8Array(p.count)
 for(let k=0;k<p.count;k++){
  const y=coord[3*k+1]
  if(!(y<cut))continue
  below[k]=1
  const x=coord[3*k],z=coord[3*k+2]
  let total=0
  for(let c=k*4;c<k*4+4;c++){
   const v=weights[c]
   if(v===0)continue
   const b=bins[joints[c]]
   if(!(v>0&&b))return false
   total+=v
   b.x=Math.min(b.x,x);b.y=Math.min(b.y,y);b.z=Math.min(b.z,z)
   b.X=Math.max(b.X,x);b.Y=Math.max(b.Y,y);b.Z=Math.max(b.Z,z)
  }
  if(!(Math.abs(total-1)<1e-6))return false
 }
 let count=0
 for(let j=0;j<index.length;j+=3){
  if(!(below[index[j]]&below[index[j+1]]&below[index[j+2]]))count+=3
 }
 if(count>index.length*.86||!count)return false
 const list=new index.constructor(count)
 for(let j=0,l=0;j<index.length;j+=3){
  const a=index[j],b=index[j+1],c=index[j+2]
  if(below[a]&below[b]&below[c])continue
  list[l++]=a;list[l++]=b;list[l++]=c
 }
 const short=new BufferAttribute(list,1),boxes=bins.filter(b=>b.y!==Infinity)
 const view=new Matrix4(),clip=new Matrix4(),transform=new Matrix4()
 const pv=p.version,iv=id.version,wv=w.version,fv=full.version
 function hidden(camera){
  if(!camera?.isPerspectiveCamera||camera.isArrayCamera||camera.projectionMatrix.elements[5]<3.36)return false
  view.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld)
  const a=view.elements
  if(!(a[12]*a[12]+a[13]*a[13]+a[14]*a[14]<16))return false
  clip.multiplyMatrices(camera.projectionMatrix,view).multiply(mesh.bindMatrixInverse)
  // Extra room for skinning and GPU matrix rounding, even in the high palace.
  const margin=.025*Math.hypot(1,camera.projectionMatrix.elements[5])
  for(const b of boxes){
   transform.multiplyMatrices(clip,bones[b.i].matrixWorld)
    .multiply(skeleton.boneInverses[b.i]).multiply(mesh.bindMatrix)
   const e=transform.elements
   const x=e[1]+e[3],y=e[5]+e[7],z=e[9]+e[11]
   if(!(x*(x>0?b.X:b.x)+y*(y>0?b.Y:b.y)+z*(z>0?b.Z:b.z)+e[13]+e[15]<-margin))return false
  }
  return true
 }
 const before=mesh.onBeforeRender,after=mesh.onAfterRender
 function restore(){if(g.index===short)g.setIndex(full)}
 mesh.onBeforeRender=function(renderer,scene,camera,geometry,mat,group){
  restore()
  before.call(this,renderer,scene,camera,geometry,mat,group)
  if(mesh.userData.noCrop||geometry!==g||g.index!==full||group||scene?.userData?.mirrorPass||scene?.overrideMaterial||
    mat!==mesh.material||mat.wireframe||mat.displacementMap||mesh.skeleton!==skeleton||
    g.drawRange.start||g.drawRange.count<index.length||g.morphAttributes.position||
    g.attributes.position!==p||g.attributes.skinIndex!==id||g.attributes.skinWeight!==w||
    p.version!==pv||id.version!==iv||w.version!==wv||full.version!==fv)return
  if(hidden(camera))g.setIndex(short)
 }
 mesh.onAfterRender=function(renderer,scene,camera,geometry,mat,group){
  restore()
  after.call(this,renderer,scene,camera,geometry,mat,group)
 }
 installed.add(mesh)
 cropped.set(mesh,short)
 return true
}
