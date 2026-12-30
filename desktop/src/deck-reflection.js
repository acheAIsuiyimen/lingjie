import * as T from 'three'
import {deckCoatUniforms,deckCoatLight} from './architecture-finishes.js'

// The launch balcony is a single horizontal face of the large timber batch.
// Disable the coating while drawing that batch into its own reflection pass.
const height=650
const floorBox=new T.Box3(new T.Vector3(-24,height-.012,-630),new T.Vector3(24,height+.012,-599))
const bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
const up=new T.Vector3(0,1,0)

export function createDeckReflection(renderer,scene,camera,arch){
  const wood=arch.group.getObjectByName('天一书楼 / 丹楹')
  if(!wood?.isMesh)return {update(){},dispose(){}}
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const target=new T.WebGLRenderTarget(16,16,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
  })
  target.texture.name='天一书楼 / 漆面回光'
  const mirror=new T.PerspectiveCamera(),frustum=new T.Frustum()
  const origin=new T.Vector3(),look=new T.Vector3(),projection=new T.Matrix4()
  const plane=new T.Plane(),clip=new T.Vector4(),farCorner=new T.Vector4()
  const prev=new T.Vector3(),orientation=new T.Quaternion(),lastProjection=new T.Matrix4()
  const film=new T.Vector4(),texel=new T.Vector2(),matrix=new T.Matrix4()
  const uniforms={deckMirror:{value:target.texture},deckFilm:{value:film},deckProject:{value:matrix},deckTexel:{value:texel}}
  const base=wood.material,finish=base.clone()
  const key=base.customProgramCacheKey()
  finish.customProgramCacheKey=()=>key+'|deck-reflection-v1'
  finish.name='天一书楼 / 缎光木'
  finish.onBeforeCompile=(shader,webgl)=>{
    base.onBeforeCompile.call(base,shader,webgl)
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=deckCoatUniforms+shader.fragmentShader.replace('#include <opaque_fragment>',deckCoatLight+'\n#include <opaque_fragment>')
  }
  wood.material=finish
  const viewport=new T.Vector4(),scissor=new T.Vector4(),hidden=[]
  const stats={frames:0,active:false,width:0,height:0,triangles:0,coverage:0}
  let last=-Infinity,busy=false,valid=false,wasHidden=false,previousHour=0

  // A long, thin floor box can intersect each of the six half-spaces
  // separately even when the entire balcony is below the picture. Clip
  // the actual top face, retaining the world positions for cached frames.
  const polygon=()=>Array.from({length:12},()=>new T.Vector3())
  let vertices=polygon(),scratch=polygon()
  const projected=new T.Vector4(),windowPx=new T.Vector4()
  function clipDeck(){
    vertices[0].set(-24,height,-630);vertices[1].set(24,height,-630)
    vertices[2].set(24,height,-599);vertices[3].set(-24,height,-599)
    let count=4
    for(const p of frustum.planes){
      let n=0,a=vertices[count-1],da=p.distanceToPoint(a)
      for(let i=0;i<count;i++){
        const b=vertices[i],db=p.distanceToPoint(b)
        if((da<0)!==(db<0))scratch[n++].copy(a).lerp(b,da/(da-db))
        if(db>=0)scratch[n++].copy(b)
        a=b;da=db
      }
      if(n<3)return 0
      const swap=vertices;vertices=scratch;scratch=swap;count=n
    }
    return count
  }
  // Use the same world-to-texture transform as the lacquer shader. The
  // cached transform may belong to an earlier view, even during a pan.
  // Include the coarsest trilinear footprint, +/- vertical highlight taps,
  // and full rain/wood distortion. Keep mip sizes integral on NPOT targets.
  function footprint(count,write){
    const {width:w,height:h}=target
    let l=1,r=0,b=1,t=0
    for(let i=0;i<count;i++){
      const a=vertices[i]
      projected.set(a.x,a.y,a.z,1).applyMatrix4(matrix)
      if(projected.w<.001){l=b=0;r=t=1;break}
      const x=projected.x/projected.w,y=projected.y/projected.w
      l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
    }
    const lod=T.MathUtils.clamp(3.88+Math.log2(w/512),.65,5)
    const level=Math.ceil(lod)
    const dx=1.65*w/Math.max(1,w>>level)+.01*w+3
    const dy=1.65*h/Math.max(1,h>>level)+.01*h+.86*2**lod+3
    // Reserve a little more room on the redraw than on the reuse check.
    // This avoids forcing a refresh for each pixel of camera motion.
    const lead=write?Math.ceil(.025*Math.max(w,h)):0
    const x=Math.max(0,Math.floor(l*w-dx)-lead),y=Math.max(0,Math.floor(b*h-dy)-lead)
    const right=Math.min(w,Math.ceil(r*w+dx)+lead),top=Math.min(h,Math.ceil(t*h+dy)+lead)
    if(write)windowPx.set(x,y,right-x,top-y)
    return x>=windowPx.x&&y>=windowPx.y&&right<=windowPx.x+windowPx.z&&top<=windowPx.y+windowPx.w
  }

  function reflect(){
    mirror.position.copy(origin)
    mirror.position.y=2*height-origin.y
    camera.getWorldDirection(look).reflect(up).add(mirror.position)
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1).normalize().reflect(up)
    mirror.lookAt(look)
    mirror.near=camera.near;mirror.far=camera.far
    mirror.layers.mask=camera.layers.mask
    mirror.updateMatrixWorld(true)
    const proj=mirror.projectionMatrix.copy(camera.projectionMatrix)
    // The real deck masks everything below its underside. Moving the near
    // plane up a centimetre also excludes its own coplanar fragments.
    plane.set(up,-height-.018).applyMatrix4(mirror.matrixWorldInverse)
    const n=plane.normal,e=proj.elements
    // Reflection reverses the camera's horizontal basis, including a
    // possible off-axis lens or a view offset for tiled photographs.
    e[8]=-e[8]
    clip.set(n.x,n.y,n.z,plane.constant)
    farCorner.set((Math.sign(n.x)+e[8])/e[0],(Math.sign(n.y)+e[9])/e[5],-1,(1+e[10])/e[14])
    const span=clip.dot(farCorner)
    if(span<.0001)return false
    clip.multiplyScalar(2/span)
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
    mirror.projectionMatrixInverse.copy(proj).invert()
    matrix.copy(bias).multiply(proj).multiply(mirror.matrixWorldInverse)
    return true
  }
  function temporary(o,on){
    if(o&&o.visible!==on){hidden.push(o,o.visible);o.visible=on}
  }
  function omit(o){temporary(o,false)}
  function isolate(){
    // Retain the player, the living sky, lights and the two adjacent towers.
    // Exclude all water reflectors even when the river is out of the frustum.
    for(const o of scene.children){
      if(!o.visible||o.isLight||o.isCamera)continue
      if(o.isReflector){omit(o);continue}
      if(o===arch.group){
        for(const child of o.children){
          if(!/^(天一书楼|抱月门)/.test(child.name)||child.name.endsWith('兽面錾铜'))omit(child)
        }
        // At 140 metres only the outline of the distant roof resolves in
        // the rough reflection. The main camera still sees its carved tiles.
        if(arch.gateModel?.visible){
          omit(arch.gateModel)
          temporary(arch.group.getObjectByName('抱月门 / 远檐'),true)
        }
        continue
      }
      if(o.name==='同行 · 生灵'||o.name==='月轮与卷云')continue
      if(o.name==='三地器物'){
        for(const child of o.children)if(/^(B0|A|L0|星河)/.test(child.name)||child.isInstancedMesh||child.isPoints)omit(child)
        continue
      }
      if(o.isMesh||o.isGroup||o.isPoints||o.isLine)omit(o)
    }
    for(const o of arch.group.children)if(o.name.endsWith('兽面錾铜')){
      const proxy=arch.group.getObjectByName(o.name.split(' / 兽面錾铜')[0])
      temporary(proxy,true)
    }
  }
  function render(){
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    const xr=renderer.xr.enabled,shadows=renderer.shadowMap
    const auto=shadows.autoUpdate,refresh=shadows.needsUpdate,test=renderer.getScissorTest()
    const hadMirror=Object.hasOwn(scene.userData,'mirrorPass'),prior=scene.userData.mirrorPass,material=wood.material
    renderer.getViewport(viewport);renderer.getScissor(scissor)
    busy=true
    try{
      isolate()
      wood.material=base
      renderer.xr.enabled=false
      shadows.autoUpdate=false;shadows.needsUpdate=false
      target.scissor.copy(windowPx);target.scissorTest=true
      renderer.setRenderTarget(target)
      renderer.state.buffers.depth.setMask(true)
      if(!renderer.autoClear)renderer.clear()
      scene.userData.mirrorPass=true
      renderer.render(scene,mirror)
      stats.frames++;stats.triangles=renderer.info.render.triangles
    }finally{
      if(hadMirror)scene.userData.mirrorPass=prior
      else delete scene.userData.mirrorPass
      for(let i=hidden.length-2;i>=0;i-=2)hidden[i].visible=hidden[i+1]
      hidden.length=0
      wood.material=material
      shadows.autoUpdate=auto;shadows.needsUpdate=refresh
      renderer.xr.enabled=xr
      target.scissorTest=false;target.scissor.set(0,0,target.width,target.height)
      renderer.setRenderTarget(old,face,mip)
      if(!old){
        renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(test)
      }
      busy=false
    }
  }
  function update(s){
    if(busy)return
    camera.updateWorldMatrix(true,false)
    origin.setFromMatrixPosition(camera.matrixWorld)
    const distance=floorBox.distanceToPoint(origin)
    stats.active=false;stats.coverage=0;film.x=0
    if(origin.y<height+.04||distance>30){valid=false;return}
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    const count=clipDeck()
    if(!count){valid=false;return}
    const wet=Math.max(s.wetness||0,(s.rain||0)*.75)
    const q=s.settings?.quality,low=q==='low',high=q==='high'||q==='native'
    const photo=!!s.photo||!!s.forceMirror
    const width=Math.min(renderer.domElement.width,photo?1024:low?320:high?704:wet<.025?320:512)
    const h=Math.max(80,Math.round(width/Math.max(.45,camera.aspect)))
    const resized=target.width!==width||target.height!==h
    if(resized){
      target.setSize(width,h);texel.set(1/width,1/h);stats.width=width;stats.height=h
    }
    const t=s.t||0,age=t-last
    const budget=(low?.158:high?.085:.116)*(1-.48*wet)
    const translation=origin.distanceToSquared(prev),turn=orientation.angleTo(camera.quaternion)
    const moved=translation>(wet>.4?.035:.12)**2||turn>.037
    const cut=turn>.19||translation>.48**2
    const changed=lastProjection.elements.some((v,i)=>Math.abs(v-camera.projectionMatrix.elements[i])>((i===0||i===5)&&!high&&!photo&&wet<.025?Math.max(.008,Math.abs(v)*.009):.008))||wasHidden!==!!s.hidePlayer||Math.abs((s.hour||0)-previousHour)>.04
    // Dry timber has a broad, soft highlight. Reproject it between updates
    // for a moving camera. Rain, cuts and the photo pass remain immediate.
    const motionBudget=q==='high'&&wet<.025&&!photo?.041:budget*.31
    if(!valid||photo||resized||changed||cut||age<0||age>budget||moved&&age>motionBudget||!footprint(count,false)){
      valid=false
      if(!reflect())return
      footprint(count,true)
      render()
      valid=true;last=t;prev.copy(origin);orientation.copy(camera.quaternion)
      lastProjection.copy(camera.projectionMatrix)
      wasHidden=!!s.hidePlayer;previousHour=s.hour||0
    }
    stats.active=true
    stats.coverage=windowPx.z*windowPx.w/(width*h)
    film.set((1-T.MathUtils.smoothstep(distance,13,30))*(1-.87*(s.snow||0)),wet,s.rain||0,t)
  }
  return {update,stats,dispose(){wood.material=base;finish.dispose();target.dispose()}}
}
