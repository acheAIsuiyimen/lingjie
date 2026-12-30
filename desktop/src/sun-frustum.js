import {Box3,Frustum,Matrix4,Vector3} from 'three'

// WebGLShadowMap tests an object immediately before its shadow callback.
// Only lend the test for that one object and that specific light camera.
// An ordinary render or a bypassed sun pass never inherits a previous view.
const rangeTests=new WeakMap(),identity=new Matrix4()
export function sunRangeCaster(mesh){
  return mesh.name==='天一书楼 / 丹楹'||mesh.name==='抱月门 / 镇天'
}
export function sunRangeTest(light,mesh){
  const test=rangeTests.get(light)
  return test?.caster===mesh?test.visible:null
}

// Test B + t*ray against the eye volume. A receiver can only be shadowed
// downstream of a caster and within the finite depth of the directional
// shadow map. Each plane gives a necessary interval of t, using the most
// favourable corner of the box. Reject only when no common interval exists.
function reaches(box,planes,ray,depth,pad){
  const a=box.min,b=box.max
  let lo=0,hi=depth
  for(let i=0;i<6;i++){
    const p=planes[i],n=p.normal
    const h=p.constant+pad+n.x*(n.x<0?a.x:b.x)+n.y*(n.y<0?a.y:b.y)+n.z*(n.z<0?a.z:b.z)
    const rate=n.dot(ray)
    if(rate>0)lo=Math.max(lo,-h/rate)
    else if(rate<0)hi=Math.min(hi,-h/rate)
    else if(h<0)return false
    if(lo>hi)return false
  }
  return true
}

// Only refine this sun's built-in sphere test during the world pass.
// Object bounds and the actual light matrix are current at that point.
// No flags or shadow callbacks on models, actors or other lights change.
export function sunFrustum(sun,camera,architecture){
  const shadow=sun.shadow,light=shadow.camera
  const eye=new Frustum(),reflection=new Frustum(),projection=new Matrix4()
  const ray=new Vector3(),box=new Box3(),bounds=new WeakMap()
  const stats={tested:0,outsideMap:0,outsideView:0}
  let useMirror=false,allowRanges=false,depth=0,pad=0,original

  function reachable(){
    return reaches(box,eye.planes,ray,depth,0)||
      useMirror&&reaches(box,reflection.planes,ray,depth,3.5)
  }
  const range={caster:null,visible(local){
    box.copy(local).expandByScalar(pad)
    return reachable()
  }}

  function intersects(mesh){
    range.caster=null
    if(!original.call(this,mesh))return false
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isBatchedMesh||mesh.isSkinnedMesh||
       mesh.customDepthMaterial||mesh.morphTargetInfluences||!mesh.material?.isMeshStandardMaterial||
       mesh.material.displacementMap)return true
    let owner=mesh.parent
    while(owner&&owner!==architecture)owner=owner.parent
    // Rigid stonework in the separate artefact group has no vertex shader
    // displacement. Transform its original box every draw, including breaths.
    if((!owner&&!mesh.userData.rigidRelief)||mesh.userData.noRangeClip)return true
    const g=mesh.geometry,p=g.attributes.position
    if(!p||p.isGLBufferAttribute||p.version!==0)return true
    let local=g.boundingBox||bounds.get(p)
    if(!local){
      // Near, medium and far indices share the immutable position buffer.
      local=new Box3().setFromBufferAttribute(p)
      bounds.set(p,local)
    }
    stats.tested++
    box.copy(local).applyMatrix4(mesh.matrixWorld).expandByScalar(pad)
    if(!this.intersectsBox(box)){stats.outsideMap++;return false}
    ray.setFromMatrixColumn(light.matrixWorld,2).negate()
    if(!reachable()){stats.outsideView++;return false}
    // The authored timber and gate batches are immutable in world space.
    // Never assume the same for a prop, relief, terrain or moving model.
    if(allowRanges&&mesh.parent===architecture&&mesh.userData.trimStatic&&sunRangeCaster(mesh)&&
       mesh.matrixWorld.equals(identity))range.caster=mesh
    return true
  }

  function draw(lens,s){
    stats.tested=stats.outsideMap=stats.outsideView=0
    const f=shadow.getFrustum()
    if(!sun.isDirectionalLight||!light.isOrthographicCamera||!shadow.autoUpdate||
       !camera.isPerspectiveCamera||camera.isArrayCamera||camera.projectionMatrix.elements[8]||
       s.photo||s.forceMirror||s.settings?.quality==='native'||Object.hasOwn(f,'intersectsObject'))return lens.draw(s)
    camera.updateWorldMatrix(true,false)
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    eye.setFromProjectionMatrix(projection,camera.coordinateSystem,camera.reversedDepth)
    const m=camera.matrixWorld.elements,y=m[13],z=m[14]
    const deck=Math.abs(y-650)<48&&Math.abs(z+614.5)<72
    useMirror=deck||y<99&&Math.abs(z)<104
    // The lacquer samples the preceding sun map. Free turns and shot cuts
    // can invalidate even a padded mirror frustum in a single frame. Keep
    // the original whole-caster policy there, including the river.
    allowRanges=!useMirror||deck&&s.previewWalk&&!s.previewArc&&
      (s.walkScene===0||s.walkScene===1||!!s.lampStudy)&&s.rideFade===0
    if(useMirror){
      // The whole reflected half-space is retained, not just the part
      // visible through a wet patch. Allow room for a cached view in motion.
      const h=deck?650:.02
      reflection.copy(eye)
      for(const p of reflection.planes){
        p.constant+=2*h*p.normal.y
        p.normal.y=-p.normal.y
      }
    }
    const texel=Math.max((light.right-light.left)/shadow.mapSize.x,(light.top-light.bottom)/shadow.mapSize.y)/light.zoom
    // PCF Soft reaches two texels per axis. Reserve more than the entire
    // filter footprint, plus both biases and half a metre of spatial slack.
    pad=.5+(8+shadow.radius)*texel+Math.abs(shadow.normalBias)+Math.abs(shadow.bias)*light.far
    depth=light.far+pad
    original=f.intersectsObject
    f.intersectsObject=intersects
    if(allowRanges)rangeTests.set(light,range)
    try{return lens.draw(s)}
    finally{
      if(allowRanges)rangeTests.delete(light)
      range.caster=null
      delete f.intersectsObject
    }
  }
  return {draw,stats}
}
