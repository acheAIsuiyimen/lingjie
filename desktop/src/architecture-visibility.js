import {BackSide,BufferAttribute,DoubleSide,DynamicDrawUsage,Frustum,Matrix4,Vector3,Box3} from 'three'

// These meshes are opaque, static, single-material and use their original
// GLB positions in both passes. Keep a single draw per object. Meshlets are
// internal to this index builder, never children of the collision model.
const partitions=new WeakMap()
function partition(g,step,ordered){
 const p=g.attributes.position.array,idx=g.index.array,n=idx.length/3
 const bounds=new Box3().setFromBufferAttribute(g.attributes.position)
 const b=bounds.min,dim=bounds.getSize(new Vector3())
 const nx=Math.floor(dim.x/step)+1,ny=Math.floor(dim.y/step)+1
 const cells=[],lookup=new Map(),ids=new Uint32Array(n),order=ordered?null:new Uint32Array(n)
 const xyz=new Vector3()
 for(let t=0;t<n;t++){
  const a=idx[t*3]*3,u=idx[t*3+1]*3,v=idx[t*3+2]*3
  const x=Math.floor(((p[a]+p[u]+p[v])/3-b.x)/step)
  const y=Math.floor(((p[a+1]+p[u+1]+p[v+1])/3-b.y)/step)
  const z=Math.floor(((p[a+2]+p[u+2]+p[v+2])/3-b.z)/step)
  const key=x+nx*(y+ny*z)
  let cell=lookup.get(key)
  if(!cell){
   cell={i:cells.length,box:new Box3(),from:0,to:0}
   cells.push(cell);lookup.set(key,cell)
  }
  ids[t]=cell.i
  // Enclose the actual triangle, even where it crosses the grid.
  cell.box.expandByPoint(xyz.fromArray(p,a))
  cell.box.expandByPoint(xyz.fromArray(p,u))
  cell.box.expandByPoint(xyz.fromArray(p,v))
  cell.to++
 }
 let at=0
 for(const c of cells){c.from=at;at+=c.to;c.to=ordered?at:c.from}
 // Preserve source order on the small reliefs so that coincident details
 // resolve depth ties exactly like the original index. The much larger
 // palace and bell retain their existing cache-friendly cell order.
 if(!ordered)for(let t=0;t<n;t++)order[cells[ids[t]].to++]=t*3
 // Store oriented planes of the geometric faces, NOT the smoothed normals.
 // This reproduces the renderer's winding test, with a generous guard band.
 const planes=new Float32Array(4*n),u=new Vector3(),v=new Vector3()
 for(let i=0;i<n;i++){
  const j=ordered?i*3:order[i]
  xyz.fromArray(p,idx[j]*3)
  u.fromArray(p,idx[j+1]*3).sub(xyz)
  v.fromArray(p,idx[j+2]*3).sub(xyz)
  u.cross(v).normalize().toArray(planes,4*i)
  planes[4*i+3]=u.dot(xyz)
 }
 const part={cells,order,faceCells:ordered?ids:null,planes,bounds,step,index:g.index}
 partitions.set(g,part)
 return part
}

const inv=new Matrix4(),proj=new Matrix4(),frustum=new Frustum(),eye=new Vector3()
function cache(cells){
 return {selection:new Uint8Array(cells.length),from:new Vector3(),tolerance:0,sign:0,ortho:false,buffer:null,draw:null}
}
function select(mesh,camera,mat,part,pass){
 const {cells,step,index,order,faceCells,planes,bounds}=part
 const ortho=!!camera.isOrthographicCamera
 const sign=mat.side===BackSide?-1:1
 inv.copy(mesh.matrixWorld).invert()
 if(ortho)eye.setFromMatrixColumn(camera.matrixWorld,2).transformDirection(inv)
 else eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv)
 proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
 frustum.setFromProjectionMatrix(proj)
 const active=pass.selection
 const refresh=pass.sign!==sign||pass.ortho!==ortho||pass.from.distanceToSquared(eye)>pass.tolerance**2
 let gained=0,lost=0,count=0
 for(let i=0;i<cells.length;i++){
  const c=cells[i],before=active[i]&1,now=frustum.intersectsBox(c.box)?1:0
  if(now)count+=c.to-c.from
  if(now>before)gained++
  if(before>now)lost+=c.to-c.from
  active[i]=before|(now<<1)
 }
 // Invisible cells are safe to leave in the last index for a few frames.
 // A newly visible cell must always be submitted before the next draw.
 if(!refresh&&!gained&&lost<=count*.12)return pass.draw
 // Signed plane distance changes by at most the length of eye movement.
 // The analogous bound for parallel rays is their unit direction delta.
 const margin=ortho ? .045 : Math.max(step*.24,bounds.distanceToPoint(eye)*.071)
 pass.from.copy(eye);pass.tolerance=margin;pass.ortho=ortho;pass.sign=sign
 const src=index.array
 if(!pass.buffer){
  // Most passes keep less than half the triangles. Cap dynamic storage;
  // a nearly front-facing view always falls back to the entire source.
  const capacity=Math.ceil(src.length*2/9)*3
  pass.buffer=new BufferAttribute(new src.constructor(capacity),1).setUsage(DynamicDrawUsage)
  // The first upload covers the entire allocation, independent of count.
  pass.buffer.onUpload(()=>pass.buffer.clearUpdateRanges())
 }
 const dst=pass.buffer.array
 const x=sign*eye.x,y=sign*eye.y,z=sign*eye.z,w=ortho?0:sign
 let len=0
 for(let i=0;i<cells.length;i++)active[i]>>=1
 const runs=faceCells?1:cells.length
 for(let k=0;k<runs;k++){
  if(!faceCells&&!active[k])continue
  const first=faceCells?0:cells[k].from,last=faceCells?faceCells.length:cells[k].to
  for(let i=first;i<last;i++){
   if(faceCells&&!active[faceCells[i]])continue
   const j=i*4
   if(planes[j]*x+planes[j+1]*y+planes[j+2]*z-planes[j+3]*w< -margin-.0005)continue
   if(len===dst.length)return pass.draw=index
   const a=faceCells?i*3:order[i]
   dst[len++]=src[a];dst[len++]=src[a+1];dst[len++]=src[a+2]
  }
 }
 const buf=pass.buffer
 buf.count=len;buf.clearUpdateRanges()
 if(len){buf.addUpdateRange(0,len);buf.needsUpdate=true}
 return pass.draw=buf
}

// Three reads the index between paired callbacks. Shadow passes use their
// OWN camera and depth material (typically BackSide), including casters
// behind the player's camera. No draw ranges or vertex attributes change.
export function selectiveIndex(mesh,step,{ordered=false}={}){
 const g=mesh.geometry,full=g.index,pos=g.attributes.position
 if(!full||!pos||pos.isInterleavedBufferAttribute||pos.itemSize!==3||
    Array.isArray(mesh.material)||mesh.isSkinnedMesh||g.groups.length)return
 const part=partitions.get(g)||partition(g,step,ordered)
 const view=cache(part.cells),shadow=cache(part.cells)
 function use(pass,cam,geom,mat){
  if(mesh.userData.noRangeClip||geom!==g||geom.index!==full||mat.wireframe||mat.side===DoubleSide||mat.displacementMap)return
  geom.setIndex(select(mesh,cam,mat,part,pass))
 }
 const restore=()=>{if(g.index===view.buffer||g.index===shadow.buffer)g.setIndex(full)}
 mesh.onBeforeRender=(r,s,cam,geom,mat)=>use(view,cam,geom,mat)
 mesh.onBeforeShadow=(r,o,cam,sun,geom,mat)=>use(shadow,sun,geom,mat)
 mesh.onAfterRender=mesh.onAfterShadow=restore
 return restore
}
