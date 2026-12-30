// The full, rideable M05 rig comes down to the open landing at the
// top of the cloud sea. The motion controller stays untouched.
import * as T from 'three'
const {sin,cos,PI}=Math
const V=T.Vector3,soft=T.MathUtils.smoothstep,mix=T.MathUtils.lerp
const home=[-127,748,-709]
const duration=10.6
const savedFields=['hour','weather','view','site','target','prop','pose','invite','yaw','pitch','bank','flying','mount','ground','speed','vy','onFoot','gaitVx','gaitVz','touchdown','boat','landing','summon','miracle','skill','route','stableReflection','shoulder']
const maskEvent=['keydown','pointerdown','wheel']
// A slim lookout above the book tower. Rounded stone slab, beveled bronze
// binding, engraved radial grooves and weathered mineral grain.
function landing(){
  const mat=new T.MeshStandardMaterial({color:0xbb7150,roughness:.71,metalness:.098})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstone=position;')
    shader.fragmentShader='varying vec3 stone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=stone.xz;
      float r=length(q);
      float a=atan(q.y,q.x);
      float edge=abs(fract(a*5.09296+.5)-.5);
      float groove=1.-smoothstep(.001,.012,edge);
      float inlay=1.-smoothstep(.006,.014,min(abs(r-4.72),abs(r-4.62)));
      float wear=sin(dot(q,vec2(43.,62.)))*sin(r*49.+a*15.);
      diffuseColor.rgb*=.79+.04*wear-.36*groove;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.34,.102),inlay*.69);
    `)
  }
  const profile=[[0,-.84],[4.26,-.84],[4.72,-.41],[4.72,-.34],[4.89,-.26],[4.92,-.14],[5,-.111],[5,-.035],[4.96,0],[0,0]]
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96)
  const o=new T.Mesh(g,mat)
  o.position.fromArray(home);o.position.z-=4.56
  o.castShadow=o.receiveShadow=true
  o.name='书楼云台'
  return o
}
function mist(){
  const g=new T.PlaneGeometry(1,1)
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{breath:{value:0}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float breath;
      void main(){
        vec2 q=(st-.5)*2.;
        float d=dot(q,q);
        float opacity=exp(-4.*d)*(1.-smoothstep(.36,.99,d));
        gl_FragColor=vec4(.86,.935,1.,opacity*breath);
      }`
  })
  const cloud=new T.Group()
  for(let i=0;i<8;i++){
    const puff=new T.Mesh(g,mat.clone())
    cloud.add(puff)
  }
  mat.dispose();cloud.name='青螭 · 吐息'
  return {cloud,
    draw(t,anchor,eye){
      for(let i=0;i<8;i++){
        const puff=cloud.children[i],p=(t-4.31-.088*i)/1.29
        puff.visible=p>0&&p<1
        if(!puff.visible)continue
        puff.position.copy(anchor)
        puff.position.x+=-.396-.164*cos(i*.49)-.252*p
        puff.position.y+=-.16+.092*sin(i*1.8)-.3*p+.53*p*p
        puff.position.z+=.42+.082*cos(i*2.01)-.798*p
        puff.quaternion.copy(eye.quaternion)
        puff.scale.set(.21+.89*p,.125+.46*p,1)
        puff.material.uniforms.breath.value=.175*sin(p*PI)**1.46
      }
    },
    dispose(){cloud.removeFromParent();g.dispose();for(const m of cloud.children)m.material.dispose()}
  }
}
function muzzle(dragon){
  const mesh=dragon.group.children.find(o=>o.isSkinnedMesh),p=mesh.geometry.attributes.position
  const candidates=[]
  for(let i=0;i<p.count;i++)if(p.getZ(i)<-4.38&&p.getY(i)>2.35)candidates.push(i)
  const temp=new V()
  return (group,out)=>{
    group.updateMatrixWorld(true)
    // A fixed patch keeps the face still while a moving support plane
    // limits the fingertip gap. The scale is uniform in all directions.
    let z=Infinity
    for(const i of candidates){
      mesh.getVertexPosition(i,temp).multiply(group.scale).applyQuaternion(group.quaternion)
      z=Math.min(z,temp.z)
    }
    if(!Number.isFinite(z))throw Error('M05 muzzle landmarks unavailable')
    // M05 vertex 237 is the leading point throughout the held bow.
    mesh.getVertexPosition(237,out).multiply(group.scale).applyQuaternion(group.quaternion)
    out.z=z
  }
}
export function createEncounter(s,actors,m,sound=()=>{}){
  let event=null
  const anchor=new V(),out=new V(),first=new V(),last=new V()
  function intercept(e){
    if(!event||e.ctrlKey||e.metaKey||e.altKey)return
    e.preventDefault();e.stopImmediatePropagation()
    if(e.type==='wheel'||e.repeat)return
    if(e.type==='pointerdown'||['Escape','Space','Enter','KeyW','KeyA','KeyS','KeyD'].includes(e.code))skip()
  }
  function listen(on){
    if(typeof window==='undefined')return
    for(const name of maskEvent)window[on?'addEventListener':'removeEventListener'](name,intercept,{capture:true,passive:false})
  }
  function skip(){
    if(!event)return
    const e=event
    listen(false)
    if(e.ready){
      const group=e.dragon.group
      group.removeFromParent();group.scale.setScalar(1);group.rotation.set(0,0,0);group.position.set(0,0,0)
      for(const [obj,visible] of e.tack)obj.visible=visible
      e.haze.dispose()
      e.stone.removeFromParent();e.stone.material.dispose();e.stone.geometry.dispose()
      Object.assign(s,e.saved)
      s.pos.copy(e.savedPos)
      if(e.saved.mount===5)e.parent?.add(group)
    }
    s.encounter=null;event=null
    m.positionCamera()
  }
  async function start(){
    if(event||!s.started||s.photo)return false
    const e=event=s.encounter={ready:false,time:0,reach:0,attention:0,gaze:0,place}
    listen(true)
    try{
      const [dragon]=await Promise.all([actors.mountReady(5),actors.ready])
      if(event!==e)return false
      if(!dragon?.source||!actors.models.C01?.source){skip();return false}
      e.dragon=dragon;e.muzzle=muzzle(dragon)
      e.hero=actors.models.C01.group.children.find(o=>o.isSkinnedMesh)
      e.haze=mist();e.stone=landing()
      e.saved=Object.fromEntries(savedFields.map(k=>[k,s[k]]))
      e.savedPos=s.pos.clone()
      e.parent=dragon.group.parent
      e.tack=dragon.group.children.filter(o=>o.isSkinnedMesh&&o.geometry.userData.regions).map(o=>[o,o.visible])
      for(const [o] of e.tack)o.visible=false
      actors.world.add(e.haze.cloud,e.stone)
      e.ready=true
      Object.assign(s,{hour:16.93,weather:0,view:null,site:1,target:null,prop:0,pose:'idle',invite:null,yaw:PI,pitch:0,bank:0,
        flying:false,mount:0,ground:home[1],speed:0,vy:0,onFoot:true,gaitVx:0,gaitVz:0,touchdown:0,boat:false,
        landing:null,summon:0,miracle:0,skill:0,route:0,stableReflection:false})
      s.pos.fromArray(home)
      sound('wind')
      return true
    }catch(err){
      if(event===e)skip()
      console.warn('青螭未能抵达',err)
      return false
    }
  }
  function step(dt){
    if(!event?.ready)return
    const e=event,t=e.time+dt
    if(t>=duration){skip();return}
    if(e.time<4.22&&t>=4.22)sound('chime')
    if(e.time<7.46&&t>=7.46)sound('wind')
    e.time=t
    const approach=soft(t,.08,4.26),release=soft(t,6.18,9.43)
    e.closeness=approach*(1-release)
    e.attention=soft(t,.19,1.43)*(1-soft(t,8.16,10.54))
    e.gaze=(.35-.171*e.closeness+.057*release)*e.attention
    e.reach=soft(t,2.14,4.24)*(1-soft(t,6.53,8.29))
    e.bow=soft(t,1.37,4.19)*(1-soft(t,6.21,8.19))
    const lens=s.camera,c=soft(t,0,4.78)*(1-soft(t,6.66,10.31))
    const forward=soft(t,0,10.45)
    first.set(-12.7,1.52,3.47);last.set(-6.93,1.075,1.14)
    lens.position.lerpVectors(first,last,c).add(s.pos)
    lens.position.z+=.52*forward
    const look=out.set(0,mix(2.37,1.86,c),mix(3.05,1.87,c)).add(s.pos)
    lens.up.set(0,1,0);lens.lookAt(look)
    lens.fov=mix(49,35.3,c)*Math.max(1,Math.min(1.42,1.35/lens.aspect))
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
  }
  function place(hand){
    if(!event?.ready)return
    const e=event,t=e.time,dragon=e.dragon,g=dragon.group
    if(g.parent!==actors.world)actors.world.add(g)
    const release=soft(t,6.19,10.58),approach=1-soft(t,.03,4.29)
    const drift=release+approach
    const drive=14*drift
    dragon.update({dt:s.dt,t,speed:drive,vy:0,yaw:0,bank:0,flying:true,bow:e.bow,encounter:e})
    g.scale.setScalar(2.83)
    g.rotation.set(-.18-.126*e.bow+.07*sin(t*.88)*drift,.05+.13*drift,.027*cos(t*.78),'YXZ')
    e.muzzle(g,out)
    const close=soft(t,3.17,4.21)*(1-soft(t,6.21,7.18))
    anchor.set(.194,1.446,.668).add(s.pos)
    // C01's leading fingertip after the sleeve is gathered. Read its
    // actual deformed position, including the idle breathing displacement.
    first.copy(hand)
    if(close>0&&actors.models.C01.hands)first.z+=.0015
    else if(close>0&&e.hero?.geometry.attributes.position.count>234618){
      actors.player.updateMatrixWorld(true)
      e.hero.getVertexPosition(234618,first).applyMatrix4(e.hero.matrixWorld)
      first.z+=.0015
    }else first.z=s.pos.z+.654
    anchor.lerp(first,close)
    anchor.z+=6.3*approach+15.7*release
    anchor.y+=4.68*approach+8.62*release+.081*sin(2.87*t)*drift
    anchor.x+=-1.4*approach+2.12*release
    g.position.copy(anchor).sub(out)
    e.haze.draw(t,anchor,s.camera)
    e.nose=anchor
  }
  return {start,step,skip,duration}
}
