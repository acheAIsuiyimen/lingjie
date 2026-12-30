import {BufferAttribute,BufferGeometry,FrontSide,DoubleSide,Matrix4,Vector3} from 'three'
import {trimStatic} from './frustum-ranges.js'

// Fixed camera volumes around the terraces, river town and old forest.
// A view can turn freely inside one volume. No repartition or index upload
// on every camera move. Outside them the regular flight geometry still works.
const terraces=[0,584,-506,180,164,228]
const volumes=[
 [0,645,-598,90,46,92], [0,640,-476,56,32,42],
 [-86,568,-425,48,48,52], [86,614,-494,46,39,48],
 [0,520,-396,72,58,70], [32,14,-16,166,46,119],
 [1270,100,-10,236,205,176]
]
const identity=new Matrix4()
function contains([x,y,z,w,h,d],a,b,c){
 return ((a-x)/w)**2+((b-y)/h)**2+((c-z)/d)**2<=1
}

// In valley.js the first 239 vertices form the north edge. Each subsequent
// row connects to the last with upward-facing pairs of triangles. Verify a
// continuous corridor across the valley before trusting the occlusion proof.
function corridor(group){
 const {position:p,uv}=group.children[0].geometry.attributes
 let left=-Infinity,right=Infinity,top=-Infinity
 for(let i=0;i<p.count&&uv.getX(i)===0;i+=239){
  const z=p.getZ(i)
  if(i+238>=p.count||z<88||i&&z<=p.getZ(i-239))return null
  left=Math.max(left,p.getX(i));right=Math.min(right,p.getX(i+238))
  for(let j=i;j<i+239;j++){
   if(uv.getX(j)!==0||p.getZ(j)!==z||j>i&&p.getX(j)<=p.getX(j-1))return null
   if(!i)top=Math.max(top,p.getY(j))
  }
 }
 const [x,y,z,w,h,d]=terraces
 if(left+2>=x-w||right-2<=x+w||top>=65||y-h<=top||z+d>=p.getZ(0))return null
 return {left:left+2,right:right-2,north:p.getZ(0),group,parts:group.children.slice()}
}

// A back-facing point on the two-sided height field is necessarily behind
// another piece of that same field if the ray entered ABOVE its north edge.
// Both endpoints stay within the common X span and above the edge height.
// Keep every bridge, house, side strip and low triangle unconditionally.
function fieldFace(bounds,uv,idx,j,a,b,c){
 return !uv.getX(idx[j])&&!uv.getX(idx[j+1])&&!uv.getX(idx[j+2])&&
   Math.min(a.x,b.x,c.x)>bounds.left&&Math.max(a.x,b.x,c.x)<bounds.right&&
   Math.min(a.y,b.y,c.y)>=65
}
function variants(g,cells,bounds){
 const p=g.attributes.position,src=g.index.array
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
 const lists=cells.map(()=>({indices:new src.constructor(src.length),size:0}))
 for(let j=0;j<src.length;j+=3){
  a.fromBufferAttribute(p,src[j]);b.fromBufferAttribute(p,src[j+1]);c.fromBufferAttribute(p,src[j+2])
  const eligible=!bounds||fieldFace(bounds,g.attributes.uv,src,j,a,b,c)
  n.crossVectors(b.sub(a),c.sub(a)).normalize()
  for(let i=0;i<cells.length;i++){
   // The support of the ellipsoid along the geometric face normal is the
   // maximum change in signed distance from its centre. Retain grazing faces.
   const [x,y,z,w,h,d]=cells[i]
   if(eligible&&(!bounds||n.y>0)&&
     (a.x-x)*n.x+(a.y-y)*n.y+(a.z-z)*n.z>Math.sqrt((w*n.x)**2+(h*n.y)**2+(d*n.z)**2)+.6)continue
   const v=lists[i],dst=v.indices
   dst[v.size++]=src[j];dst[v.size++]=src[j+1];dst[v.size++]=src[j+2]
  }
 }
 return lists.map(({indices,size})=>{
  if(!size||size===src.length)return g
  const part=new BufferGeometry()
  for(const name in g.attributes)part.setAttribute(name,g.attributes[name])
  part.boundingBox=g.boundingBox;part.boundingSphere=g.boundingSphere
  part.setIndex(new BufferAttribute(indices.slice(0,size),1))
  return part
 })
}

// A near clip or a disabled reach could remove the would-be occluder.
// Check the entire near rectangle in world Z, including roll and pitch.
function continuous(bounds,cam,mat){
 const p=cam.projectionMatrix.elements,e=cam.matrixWorld.elements
 const near=p[14]/(p[10]-1)
 if(p[8]||p[9]||cam.reversedDepth||!(near>0&&
   e[14]+near*(Math.abs(e[2]/p[0])+Math.abs(e[6]/p[5])+Math.abs(e[10]))<bounds.north-1))return false
 for(const m of bounds.parts){
  if(!m.visible||m.parent!==bounds.group||m.material!==mat||!cam.layers.test(m.layers)||
    m.geometry.drawRange.start||m.geometry.drawRange.count!==Infinity)return false
 }
 return true
}
function prepare(mesh,cells,bounds){
 const g=mesh.geometry,material=mesh.material,choices=variants(g,cells,bounds)
 let current=-1
 // Fallback passes also run the original range filter, with independent
 // records. In particular, do not project a camera's winding onto the sun.
 trimStatic(mesh,(renderer,scene,cam,mat)=>{
  const span=bounds&&material.uniforms.northSpan.value
  if(span)span.set(1,-1)
  if(current<0)return
  const e=cam.matrixWorld.elements,p=cam.projectionMatrix.elements
  if(!scene||scene.userData.mirrorPass||scene.overrideMaterial||!cam.isPerspectiveCamera||
    cam.isArrayCamera||p[2]||p[6]||p[11]!==-1||p[15]!==0||!mesh.matrixWorld.equals(identity)||
    !contains(cells[current],e[12],e[13],e[14])||
    mat!==material||mat.wireframe||mat.displacementMap||mat.side!==(bounds?DoubleSide:FrontSide)||
    (bounds&&(renderer?.clippingPlanes?.length||mat.clippingPlanes?.length||!continuous(bounds,cam,mat)||
       !mat.depthWrite||!mat.depthTest||mat.transparent||mat.alphaTest)))return g.index
  if(span)span.set(bounds.left,bounds.right)
  if(mesh.userData.noRangeClip)return g.index
 })
 return i=>{
  if(current===i)return
  current=i;mesh.geometry=choices[i]||g
 }
}

export function terrainViews(scene,mat,wood,close){
 const land=[],field=[]
 const river=scene.getObjectByName('回天廊 · 曲水和稻田')
 if(river){
  const bounds=corridor(river)
  if(bounds)for(const m of river.children)field.push(prepare(m,[terraces],bounds))
 }
 scene.traverse(m=>{
  // Nearby roots and twigs only draw in the forest. They can face the
  // eye from either side on that path, so keep just their spatial ranges.
  if(close.includes(m)){trimStatic(m);return}
  if(m.isMesh&&(m.material===mat||m.material===wood)&&m.geometry.index?.count>=27000&&
     !m.isInstancedMesh&&!m.geometry.isInstancedBufferGeometry&&!m.geometry.groups.length)
   land.push(prepare(m,volumes,null))
 })
 return ({x,y,z})=>{
  let area=-1
  for(let i=0;i<volumes.length;i++)if(contains(volumes[i],x,y,z)){area=i;break}
  const view=contains(terraces,x,y,z)?0:-1
  for(const select of land)select(area)
  for(const select of field)select(view)
 }
}
