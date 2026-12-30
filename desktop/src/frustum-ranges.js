import {Box3,Vector3,Matrix4,Frustum,BufferAttribute,DynamicDrawUsage} from 'three'
import {opaqueFloor,belowFloor} from './floor-occlusion.js'
import {sunRangeCaster,sunRangeTest} from './sun-frustum.js'

// The static terrain and timber courses are authored in contiguous runs.
// Bound each run by its real vertices, including bridge supports, not by
// centroids. Retain the original order of overlapping stone/trim faces.
const size=128*3,proj=new Matrix4(),frustum=new Frustum(),point=new Vector3()
function ranges(geometry,caster){
 const src=geometry.index,p=geometry.attributes.position,boxes=[]
 for(let i=0;i<src.count;i+=size){
   const b=new Box3(),end=Math.min(i+size,src.count)
   for(let j=i;j<end;j++)b.expandByPoint(point.fromBufferAttribute(p,src.array[j]))
   boxes.push(b.expandByScalar(.09))
 }
 const make=()=>({active:new Uint8Array(boxes.length).fill(1),index:src,buffer:null})
 const eye=make(),light=make(),mirror=make()
 // Allocate a single shadow buffer even if the first pass has the range
 // filter disabled. At the gate a fifth of the batch still costs 24k tris.
 const lightLimit=sunRangeCaster(caster) ? .84 : .69
 const flags=new Uint8Array(boxes.length)
 function select(mesh,cam,floor){
   const pass=cam.isOrthographicCamera?light:cam.projectionMatrix.elements[2]||cam.projectionMatrix.elements[6]?mirror:eye
   const casts=pass===light&&sunRangeTest(cam,mesh)
   proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(mesh.matrixWorld)
   frustum.setFromProjectionMatrix(proj)
   let added=!!casts!==!!pass.filtered,kept=0,lost=0
   pass.filtered=!!casts
   for(let i=0;i<boxes.length;i++){
    const seen=frustum.intersectsBox(boxes[i])&&(!casts||casts(boxes[i]))&&
      (!floor||!belowFloor(boxes[i],floor,cam.matrixWorld.elements))
    flags[i]=+seen
    if(seen){kept++;if(!pass.active[i])added=true}
    else lost+=pass.active[i]
   }
   // Dropping stale ranges can wait. Always include newly visible ones.
   if(!added&&lost<=kept*.18)return pass.index
   if(kept*size>src.count*(casts?lightLimit:.69)){
     // All groups are now in the source buffer, including those currently
     // outside the shadow volume. Remember this when the eye pans back.
     if(casts)pass.active.fill(1)
     else pass.active.set(flags)
     return pass.index=src
   }
   pass.active.set(flags)
   if(!pass.buffer){
     const buffer=new BufferAttribute(new src.array.constructor(Math.ceil(src.count*(pass===light?lightLimit+.01:.70))),1)
     pass.buffer=buffer.setUsage(DynamicDrawUsage)
     buffer.onUpload(()=>buffer.clearUpdateRanges())
   }
   let count=0
   for(let i=0;i<boxes.length;){
     if(!flags[i]){i++;continue}
     const first=i*size
     while(i<boxes.length&&flags[i])i++
     const last=Math.min(src.count,i*size)
     pass.buffer.array.set(src.array.subarray(first,last),count)
     count+=last-first
   }
   const b=pass.buffer
   b.count=count;b.clearUpdateRanges()
   if(count){b.addUpdateRange(0,count);b.needsUpdate=true}
   return pass.index=b
 }
 return {src,select}
}
export function trimStatic(mesh,fallback){
 if(!mesh?.geometry?.index)return
 const valley=!!mesh.geometry.attributes.section&&mesh.material.isShaderMaterial
 const ground=valley||/^(山麓与汀岸|天堑|溪谷|照川群峰|远山)$/.test(mesh.name)
 const small=mesh.geometry.index.count<36000
 if(small&&!valley&&!fallback)return
 const levels=new WeakMap()
 let last
 function begin(cam,g,mat,renderer,scene){
  const original=fallback?.(renderer,scene,cam,mat)
  if(original&&g.index!==original){last=g.index;g.setIndex(original)}
  if(g.index?.count<21000||mat.displacementMap||mat.wireframe||g.groups.length||mesh.userData.noRangeClip)return
  const floor=ground&&scene&&opaqueFloor(renderer,scene,cam,mesh)
  if(small&&!floor)return
  // A regional variant may temporarily carry the full flight index during
  // a reflection or shadow pass. Keep its range cache separate.
  const key=fallback?g.index:g
  let record=levels.get(key)
  if(!record){record=ranges(g,mesh);levels.set(key,record)}
  if(g.index!==record.src)return
  last??=record.src
  g.setIndex(record.select(mesh,cam,floor))
 }
 const end=()=>{if(last){mesh.geometry.setIndex(last);last=null}}
 mesh.onBeforeRender=(r,s,c,g,m)=>begin(c,g,m,r,s)
 mesh.onBeforeShadow=(r,o,cam,sun,g,m)=>begin(sun,g,m)
 mesh.onAfterRender=mesh.onAfterShadow=end
 mesh.userData.trimStatic=true
}
