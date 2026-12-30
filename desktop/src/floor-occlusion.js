import {DoubleSide,LessEqualDepth,Matrix4} from 'three'

// Opaque top faces authored by buildBook and buildGate. Verify the actual
// two triangles in the current LOD before trusting either rectangle.
const floors=[
 {name:'天一书楼 / 丹楹',h:650,x:24,z0:-630,z1:-599},
 {name:'抱月门 / 镇天',h:642,x:72,z0:-488,z1:-455}
]
const identity=new Matrix4(),owners=new WeakMap(),checked=new WeakMap()
function complete(mesh,floor){
 const g=mesh.geometry,p=g.attributes.position,i=g.index
 if(!p||!i||p.version||i.version||g.groups.length||g.drawRange.start!==0||g.drawRange.count<i.count)return false
 const old=checked.get(g)
 if(old?.index===i&&old.position===p&&old.floor===floor&&old.length===i.count)return old.ok
 const {x,h,z0,z1}=floor
 const corner=(j,a,b)=>p.getX(j)===a&&p.getY(j)===h&&p.getZ(j)===b
 const ix=i.array
 let ok=false
 for(let j=0;j+5<i.count;j+=3){
   if(corner(ix[j],-x,z1)&&corner(ix[j+1],x,z1)&&corner(ix[j+2],x,z0)&&
      ix[j]===ix[j+3]&&ix[j+2]===ix[j+4]&&corner(ix[j+5],-x,z0)){ok=true;break}
 }
 checked.set(g,{index:i,position:p,floor,length:i.count,ok})
 return ok
}

// Only the main world target has both a readable depth texture and a
// symmetric perspective camera. Exclude oblique mirrors, the sun, tiled
// photos, debug materials and any transformed or missing floor.
export function opaqueFloor(renderer,scene,camera,mesh){
 const eye=camera.matrixWorld.elements,x=eye[12],y=eye[13],z=eye[14]
 if(y<642.4||y>660||z< -638||z> -447||Math.abs(x)>80)return null
 const f=z< -550?floors[0]:floors[1],p=camera.projectionMatrix.elements
 if(y<f.h+.4||y>f.h+10||z<f.z0-8||z>f.z1+8||Math.abs(x)>f.x+8||
    !scene?.isScene||scene.userData.mirrorPass||scene.userData.noFloorCull||scene.overrideMaterial||
    !camera.isPerspectiveCamera||camera.isArrayCamera||camera.view?.enabled||camera.reversedDepth||
    p[2]||p[6]||p[8]||p[9]||p[11]!==-1||p[15]!==0||
    !mesh.matrixWorld.equals(identity)||renderer?.clippingPlanes?.length||
    !renderer?.getRenderTarget?.()?.depthTexture?.isDepthTexture)return null
 // Even looking straight down, the entire near rectangle must be above
 // the deck. The matrix columns include pitch, roll and camera scale.
 const near=p[14]/(p[10]-1)
 if(!(near>0&&y-f.h>.06+near*(Math.abs(eye[1]/p[0])+Math.abs(eye[5]/p[5])+Math.abs(eye[9]))))return null
 let owner=owners.get(scene)
 if(owner?.floor!==f||owner.group.parent!==scene||owner.mesh.parent!==owner.group){
   const group=scene.children.find(o=>o.name==='云城 / 工部')
   const panel=group?.children.find(o=>o.name===f.name)
   if(!panel?.isMesh)return null
   owner={group,mesh:panel,floor:f};owners.set(scene,owner)
 }
 const panel=owner.mesh,m=panel.material
 if(!scene.visible||!owner.group.visible||!panel.visible||!camera.layers.test(panel.layers)||
    !panel.matrixWorld.equals(identity)||!m?.isMeshStandardMaterial||!m.visible||!m.depthWrite||
    !m.depthTest||m.depthFunc!==LessEqualDepth||m.side!==DoubleSide||m.wireframe||m.alphaTest||
    m.clippingPlanes?.length||m.polygonOffset||m.transparent||m.displacementMap||!complete(panel,f))return null
 return f
}

// The perspective image of a box strictly below a horizontal plane is
// convex. Check both height extremes of all four corners, including when
// the camera has moved beyond an edge. Leave a wide border for raster error.
export function belowFloor(box,f,eye){
 const a=box.min,b=box.max
 if(b.y>=f.h-.5)return false
 const x=eye[12],y=eye[13],z=eye[14]
 const t=(y-f.h)/(y-a.y),u=(y-f.h)/(y-b.y)
 const l=-f.x+.14-x,r=f.x-.14-x,n=f.z0+.14-z,s=f.z1-.14-z
 return t*(a.x-x)>l&&t*(b.x-x)<r&&t*(a.z-z)>n&&t*(b.z-z)<s&&
        u*(a.x-x)>l&&u*(b.x-x)<r&&u*(a.z-z)>n&&u*(b.z-z)<s
}
