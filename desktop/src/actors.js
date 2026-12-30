import {addSuhengNeck} from './suheng-neck.js'
import * as T from 'three'
import {makeHuman,villagers} from './actors-tailor.js'
import {residentMotion} from './resident-motion.js'
import {makeMount} from './actors-beasts.js'
import {Form,clamp,palette} from './actors-rig.js'
import {filigree} from './filigree.js'
export {villagers}
const {sin,cos,abs,PI,atan2}=Math

// Plain paths keep the labour crowd out of stalls. Paths across the arch
// sample the same walkable parabola as the collision surface.
const paths=[
  [-21,2,-25,5,0],[10,2,-22,17,0],[-17,2,-20,4,0],
  [-2.2,9,-5,0,9],[2.45,9,9,0,4],[1.87,9,-11,0,6],
  [52,2.04,18,4,0],[39.2,2,22.9,3.14,0],[-12,2,21,6,0],[-2.28,9,12,0,3],
  [-13,650,-602,4,0],[86,617,-494,0,3],[-14,642,-479.71,9,0],
  [1179,1,7.91,2.6,-.52],[1250.91,6,-31.91,2.13,0],[1316,53,-46,2,0]
]
const finalePaths=[
  [-20,2,-25,3,0],[-9,2,-23,3,0],[-18,2,-20,2,0],[-2.4,9,-5,0,1],[2.55,9,8,0,2],[1.97,9,-10,0,2],
  [9,2,21,3,0],[14,2,23,2,0],[-8,2,20,2,0],[-2.4,9,10,0,2],
  paths[10],[12,2,-23,5,0],paths[12],[7,2,-20,5,0],paths[14],paths[15]
]
const gala=[[1.81,8.952,0],[-1.28,8.812,2.95],[1.88,8.745,-3.43],[1.63,7.641,7.93],[-1.7,7.41,-8.58]]
const normalAngle=[PI/2,0,0,Math.PI/2,-.84]
const near=(p,q,d)=>p.distanceToSquared(q)<d*d
const angle=(n)=>atan2(sin(n),cos(n))
const ease=(dt,k)=>1-Math.exp(-dt*k)
const bridge=(x,z)=>9-7*(z/18)**2
const onArch=p=>abs(p.x)<3.92&&abs(p.z)<18.01&&abs(p.y-bridge(p.x,p.z))<.58
const aimAt=(a,b)=>atan2(a.x-b.x,a.z-b.z)
function facing(e,target,dt,limit=2.08){
  const error=angle(target-e.root.rotation.y)
  const omega=clamp(error*4.3,-limit,limit)
  e.omega=((e.omega||0)*(1-ease(dt,10))+omega*ease(dt,10))
  e.root.rotation.y+=e.omega*dt
  return error
}
// A closed track with straight lanes and semicircular ends. Distance is
// arc length in metres, so a return trip never flips the facing by 180°.
function sampleTrack(track,distance){
  const [cx,y,cz,dx,dz]=track
  const half=Math.hypot(dx,dz),r=Math.min(y===9?.492:.756,half*.49)
  const straight=2*(half-r),span=straight+PI*r,perimeter=2*span
  const q=((distance%perimeter)+perimeter)%perimeter
  const reverse=q>span,station=reverse?q-span:q,sign=reverse?-1:1
  const arc=Math.max(0,(station-straight)/r)
  const u=sign*(Math.min(station,straight)-straight*.5+r*sin(arc))
  const v=-sign*r*cos(arc),a=dx/half,b=dz/half
  return {x:cx+a*u-b*v,z:cz+b*u+a*v,y,perimeter,arc,
    tx:sign*(a*cos(arc)-b*sin(arc)),tz:sign*(b*cos(arc)+a*sin(arc)),turnIn:straight-station,r}
}
function moveInfo(e,s,x,z,walking=true){
  const root=e.root,p=root.position,dt=s.dt||0
  const m=e.motion??={}
  m.pos=p;m.yaw=root.rotation.y;m.scale=root.scale.y
  const dx=p.x-x,dz=p.z-z
  const rate=dt>0&&walking&&(dx*dx+dz*dz)<.16?1/dt:0
  m.gaitVx=dx*rate;m.gaitVz=dz*rate
  m.floor=onArch(p)?bridge:abs(p.x)>1100?s.floor:undefined
  return Math.hypot(m.gaitVx,m.gaitVz)
}
function heightAt(s,x,y,z,base){
  if(base===9&&abs(x)<3.96&&abs(z)<18.02)return bridge(x,z)
  if(!s.floor)return y
  const h=s.floor(x,z,y+.12)
  return Number.isFinite(h)&&abs(h-y)<.62?h:y
}
function allowed(e,s,x,y,z){
  return !s.canStand||s.canStand(x,y,z,e.root.scale.y,e.root)
}
function softFoot(){
  const g=new T.RingGeometry(.001,.5,28,8),p=g.attributes.position,col=[]
  for(let i=0;i<p.count;i++){
    const f=clamp(Math.hypot(p.getX(i),p.getY(i))*2)
    const core=Math.exp(-f*f*9.4),penumbra=(1-f*f)**3
    col.push(.017,.009,.014, .47*core+.326*penumbra)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(col,4))
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}))
  m.rotation.x=-PI/2;m.position.y=.031;m.scale.set(1.39,1.068,1)
  return m
}
const vertical=new T.Vector3(0,1,0),sideAxis=new T.Vector3(1,0,0),slope=new T.Quaternion()
function groundShadow(m,p){
  const {x,z,y}=p.position
  if(abs(x)<3.94&&abs(z)<18&&abs(y-(9-7*(z/18)**2))<.36){
    m.quaternion.setFromAxisAngle(vertical,-p.rotation.y)
      .multiply(slope.setFromAxisAngle(sideAxis,-PI/2+Math.atan(14*z/324)))
  }else m.rotation.set(-PI/2,0,0)
}
function umbrella(){
  const d=new Form(),H=1.964
  d.lathe(0xa74933,0,[[H-.17,.6,.6],[H-.165,.607,.607,0,0,0xebbb72],[H-.13,.574,.574],[H-.038,.306,.306],[H,.066,.066],[H+.03,.005,.005]],14)
  d.path(0x65421f,0,[[0,H+.05,0,.015],[0,.712,0,.012]],8)
  d.lathe(0xe4be85,0,[[.701,.014,.014],[.73,.02,.02],[.74,.018,.018]],8)
  for(let j=0;j<14;j++){
    const a=2*PI*j/14,x=cos(a),z=sin(a)
    d.path(0xb27c40,0,[[.014*x,H-.027,.014*z,.006],[.297*x,H-.054,.297*z,.005],[.602*x,H-.167,.602*z,.004]],5)
    d.path(0xa07242,0,[[0,H-.287,0,.004],[.401*x,H-.083,.401*z,.004]],4)
    d.oval(0xe6c082,0,x*.606,H-.176,z*.606,.009,.018,.009,5,4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(d.x,3));g.setAttribute('color',new T.Float32BufferAttribute(d.c,3))
  g.setIndex(d.i);g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  m.position.set(-.317,0,-.1);m.rotation.z=-.119;m.castShadow=true
  return m
}

// Nine wardrobes share 16 roles, with independent colours, hats and gestures.
// Each region streams its own base textures; distant residents keep no active rig work.
const bodies=['R01','R02','R02','R04','R05','R09','R07','R04','R09','R10','R09','R04','R07','R14','R02','R16']
// Also the first four entries in story-festival's constant carrier list.
// If the parade changes at runtime the live assignment always takes priority.
const carriers=[3,4,5,9]
const emptyWardrobe=Object.freeze({})
// These roots already use the game's visibility gate. A full scene pass
// otherwise recomputes every joint and inverse bind of every distant actor,
// including for reflection cameras. Explicit world-space queries still use
// Object3D.updateWorldMatrix, and the next visible pass always propagates.
class ResidentRoot extends T.Group{
  updateMatrixWorld(force){
    if(this.visible)super.updateMatrixWorld(force)
  }
}
// Map the cabinet's 1.881 m head study back into the normalized 1.8 m
// bind pose. Anchor to the head joint so that each ornament follows gaze.
function dressPins(actor,k){
  const skin=actor.group.children.find(m=>m.isSkinnedMesh)
  const study=new T.Mesh(skin.geometry,skin.material)
  study.scale.setScalar(1.881/1.8)
  study.position.y=-.9405
  study.updateMatrixWorld(true)
  const pins=filigree(study,k)
  pins.position.y=.9-1.49
  pins.scale.setScalar(1.8/1.881)
  pins.visible=k===0
  actor.group.getObjectByName('head').add(pins)
  const dispose=actor.dispose
  actor.dispose=()=>{
    for(const p of pins.children){p.material.dispose();p.geometry.dispose()}
    dispose()
  }
  if(k===3)addSuhengNeck(actor,skin,pins)
  return pins
}
export function createActors(scene,load,npcs,floor,residentIds=[]){
  const world=new T.Group()
  world.name='同行 · 生灵';scene.add(world)
  const models=Object.create(null),people=Object.create(null)
  const heights=[1.06,3.775,1.571,1.807,2.261,3.043],distances=[4.8,9.35,6.7,5.4,5.8,12.65]
  const pending={},serial={},feet=softFoot(),oil=umbrella()
  const sources={},revisions={},residents=new Set(residentIds)
  const player=new T.Group(),flight=new T.Group(),saddle=new T.Group()
  player.name='执卷人';player.userData.hand=new T.Group()
  player.userData.lampGrip=new T.Vector3()
  world.add(player);player.add(flight);flight.add(saddle)
  const contact=feet.clone();player.add(contact)
  // The broad robe shadow stays under the torso. Each shoe has a second,
  // narrow contact patch at its loaded heel or ball. The foot solver has
  // already sampled the ground and chosen the rocker for the current gait.
  const steps=[-1,1].map(()=>{
    const patch=feet.clone()
    patch.material=feet.material.clone()
    patch.name='履底 · 贴地影'
    patch.visible=false;player.add(patch)
    return patch
  })
  function shoeShade(s,lead,walking){
    const c=cos(s.yaw),d=sin(s.yaw),p=s.pos
    for(let i=0;i<2;i++){
      const patch=steps[i],f=lead.gait?.feet[i]
      patch.visible=false
      if(!walking||!f||!Number.isFinite(f.lift)||f.lift>=.174)continue
      const pitch=clamp(f.pitch*2.88,-1,1)
      const mid=.5*(f.L.heel+f.L.ball)-.016
      const z=mid+.066*pitch
      const x=f.x+(f.L.center??.104*f.a)+sin(f.yaw)*z
      const dz=f.z+cos(f.yaw)*z
      const X=p.x+c*x+d*dz,Z=p.z+c*dz-d*x
      const y=s.floor?.(X,Z,p.y+.06)??p.y
      if(!Number.isFinite(y)||abs(y-p.y)>.49)continue
      const h=Math.max(0,f.lift)
      patch.visible=true
      patch.position.set(x,y-p.y+.011,dz)
      patch.scale.set(.246+h*.84,.48-.128*abs(pitch)+h*.76,1)
      patch.material.opacity=.93*(1-T.MathUtils.smoothstep(h,.006,.174))
      const bridgeAngle=abs(X)<3.94&&abs(Z)<18&&abs(y-bridge(X,Z))<.19?Math.atan(14*Z/324):0
      patch.rotation.set(-PI/2+bridgeAngle,-s.yaw,s.yaw+f.yaw,'YXZ')
    }
  }
  const entries=npcs.map(({name,id,x,y,z},i)=>{
    const root=new ResidentRoot();root.name=name;root.position.set(x,y,z);root.rotation.y=normalAngle[i]
    root.userData.hand=new T.Group()
    const shade=feet.clone();root.add(shade)
    world.add(root);people[id]=root
    return {id,root,shade,x,y,z,station:0,pace:0,gaze:0}
  })
  const crowd=villagers.map((v,i)=>{
    const root=new ResidentRoot(),shade=feet.clone(),cover=oil.clone()
    root.name=v.name;root.position.fromArray(paths[i]);root.add(shade,cover)
    root.visible=false;cover.visible=false;world.add(root)
    return {root,id:v.id,body:bodies[i],shade,cover,kit:null,cycle:i*1.235,yaw:0,pace:0,gaze:0}
  })
  const walkers=[...entries,...crowd]
  let current=0,rolling=0,pitch=0,bob=0
  function install(id,src){
    if(id.startsWith('R')){
      residents.add(id)
      sources[id]=src
      revisions[id]=(revisions[id]||0)+1
      return src
    }
    const isBeast=id[0]==='M',isHero=id==='C01',k=Number(id.slice(1))
    const target=isHero?player:people[id]
    const next=isBeast?makeMount(k,src):makeHuman(id,src,{},target.userData.hand)
    if(src&&!isBeast&&k>=1&&k<=4)next.pins=dressPins(next,k-1)
    models[id]?.dispose()
    models[id]=next
    if(isBeast){
      if(src)heights[k]=next.seat+.524
      if(current===k)saddle.add(next.group)
    }else(isHero?saddle:target).add(next.group)
    return next
  }
  async function replace(id,src=null){
    const n=serial[id]=(serial[id]||0)+1
    try{
      const result=src||await load(id)
      if(n===serial[id]&&(result||id.startsWith('R')))return install(id,result)
    }catch(error){console.warn('未能装配角色',id,error)}
    if(n===serial[id]&&id.startsWith('R'))return install(id,null)
    return models[id]
  }
  function preload(id){return pending[id]??=(replace(id))}
  function crowdReady(){return Promise.all([...residents].map(preload))}
  function mountReady(k){
    if(!k)return Promise.resolve(null)
    const id='M0'+k
    if(!models[id])install(id,null)
    return preload(id)
  }
  install('C01',null)
  const ready=preload('C01')
  for(const {id} of entries)install(id,null)
  function updatePlayer(s){
    const k=s.mount||0,dt=s.dt,id='M0'+k
    // An interrupted meeting may reparent M05 just before the player
    // travels. Reconcile against the live saddle, even when current=0.
    if(k!==5&&models.M05?.group.parent===saddle)models.M05.group.removeFromParent()
    if(k!==current){
      if(current)models['M0'+current].group.removeFromParent()
      current=k
      if(k){mountReady(k);saddle.add(models[id].group)}
    }
    player.visible=!s.hidePlayer
    player.position.copy(s.pos);player.rotation.y=s.yaw
    contact.visible=!s.flying&&(!(s.ground>=0)||abs(s.pos.y-s.ground)<.23)
    contact.scale.set(k?2.24:1.53,k?2.74:1.17,1)
    if(contact.visible)groundShadow(contact,player)
    const fly=s.flying?1:0,weight=ease(dt,7)
    const room=k===5&&Number.isFinite(s.ground)?clamp((s.pos.y-s.ground-.19)/3.6):1
    rolling+=((s.bank||0)*fly*(.29+.71*room)-rolling)*weight
    pitch+=((s.pitch||0)*.54*clamp(s.speed/15)*fly*room-pitch)*weight
    bob+=((k?models[id].update(s):fly*.062*sin(s.t*2))-bob)*ease(dt,11)
    const seat=k?models[id].seat:0
    const pivot=k?seat:1
    flight.position.y=pivot+bob
    flight.rotation.set(pitch,0,rolling)
    saddle.position.y=-pivot
    const lead=models.C01
    const sit=lead.update(s,fly||k?0:s.speed,k,fly,s.pose,0,0,pitch,rolling,s,bob)
    if(lead.pins){lead.pins.visible=true;lead.pins.userData.updateLocks?.(s)}
    // Never rotate the seated body about its former foot pivot. The hip
    // remains fixed to the tack; bank compensation starts above the belt.
    lead.group.position.y=k?seat-.822:sit
    shoeShade(s,lead,contact.visible&&!k&&s.onFoot!==false&&!s.hidePlayer)
    if(s.receiveLamp||s.encounter?.ready){
      const grip=player.userData.lampGrip
      const elbow=lead.group.getObjectByName('elbow.-1')
      if(lead.hands)lead.hands.contact(grip)
      else elbow.localToWorld(grip.set(.037,-.344,-.097))
      s.encounter?.place?.(grip)
    }
  }
  function updateNPCs(s,eye){
    for(let i=0;i<entries.length;i++){
      const e=entries[i],{id,root,shade,x,y,z}=e
      const pos=root.position,px=pos.x,pz=pos.z
      const invited=s.invite===id
      const view=s.view?.index===4
      const anchored=!!(s.finale||s.invite||s.photo||view||s.storyPage==='talk')
      const close=pos.distanceToSquared(s.pos)
      const perform=i===1&&(s.finale||view||(close>49&&s.night>.37))
      if(invited){
        root.position.copy(s.pos)
        const k=s.mount||0,steed=k&&models['M0'+k]
        const spread=k<3&&steed?steed.measure.w*.5+.89:k===5?2.79:k===4?1.92:k===3?1.52:1.04
        root.position.x+=cos(s.yaw)*spread;root.position.z-=sin(s.yaw)*spread
        if(steed)root.position.y+=steed.seat+bob+.084
      }else if(s.finale)root.position.fromArray(gala[i])
      else if(anchored||e.anchored||!root.visible)root.position.set(x,y,z)
      if(anchored||e.anchored||!root.visible){e.station=0;e.pace=0;e.omega=0}
      e.anchored=anchored
      if(!anchored&&root.visible&&near(pos,eye,128)){
        // Named characters keep their interaction locations. A few quiet
        // steps on a small curved path, followed by a pause and a glance.
        const clock=(s.t+i*4.37)%(14.74+i*.72)
        const waiting=close<18.49||clock>4.98||perform
        const desired=waiting?0:.445+.046*sin(i*2.8)
        e.pace+=clamp(desired-e.pace,-1.43*s.dt,1.04*s.dt)
        if(e.pace>0){
          const radius=.267+.011*i,a=normalAngle[i],c=i%2?1:-1
          const station=e.station+e.pace*s.dt/radius
          const nx=x+c*radius*(cos(a+station*c)-cos(a))
          const nz=z-c*radius*(sin(a+station*c)-sin(a))
          const ny=heightAt(s,nx,pos.y,nz,i===0?9:y)
          if(allowed(e,s,nx,ny,nz)&&Math.hypot(nx-px,nz-pz)<.19){
            pos.set(nx,ny,nz);e.station=station
          }else e.pace=0
        }
      }
      if(near(root.position,eye,192))preload(id)
      if((!invited||!s.flying&&!s.mount)&&near(root.position,eye,128)&&s.floor){
        const h=s.floor(root.position.x,root.position.z,root.position.y)
        if(Number.isFinite(h)&&abs(h-root.position.y)<3)root.position.y=h
      }
      root.visible=near(root.position,eye,128)
      if(!root.visible)continue
      if(models[id].pins)models[id].pins.visible=near(pos,eye,s.photo?14:9)
      const friend=near(root.position,s.pos,5.45)
      const aim=invited?eye:s.pos
      const heading=normalAngle[i]+e.station*(i%2?1:-1)
      const a=invited||friend?aimAt(pos,aim):heading
      const err=angle(a-root.rotation.y)
      const headingTo=friend&&!invited&&abs(err)<.52?root.rotation.y:a
      if(invited)root.rotation.y=a
      else facing(e,headingTo,s.dt,2.36)
      e.gaze+=(clamp(err,-.59,.59)-e.gaze)*ease(s.dt,6.72)
      const speed=moveInfo(e,s,px,pz,!anchored)
      let pose=perform?'dance':friend&&i===0?'lamp':'idle'
      if(id==='C05'){
        // One greeting per approach. Wait for him to finish turning and
        // settling both feet, then let the cloth follow his wrist back down.
        if(!friend)e.welcomeAt=null
        else if(!anchored&&!s.flying&&!s.mount&&speed<.15&&abs(err)<.55){
          e.welcomeAt??=s.t
          if(s.t-e.welcomeAt<1.76&&close>1.65)pose='wave'
        }
      }
      models[id].update(s,speed,0,0,pose,e.gaze,i*.83,0,0,e.motion)
      shade.visible=!invited||(!s.flying&&!s.mount)
      if(shade.visible)groundShadow(shade,root)
    }
  }
  // Prepare a resident off camera while approaching a district. Reuse
  // the same rig and carried objects when the actor enters the frustum.
  function dressResident(e,v,procession,i){
    const p=e.root
    const src=sources[e.body]
    const kit=e.kit,version=revisions[e.body],carrier=!!procession,item=carrier?'':v.item
    // Dyes, face scale and stature are live controls. Only replace a rig if
    // its geometry changes. Compare fields, not wardrobe object identity:
    // the editor can also mutate a single item in place.
    if(!kit||version!==kit.version||kit.carrier!==carrier||kit.item!==item||
       kit.hat!==v.hat||kit.hair!==v.hair||
       (!src&&(kit.color!==v.color||kit.skin!==v.skin||kit.face!==v.face))){
      const rig=makeHuman(e.id,src,procession?{...v,item:''}:v,null,e.body)
      models[e.id]?.dispose()
      if(rig.canopy){
        rig.canopy.add(e.cover)
        e.cover.rotation.set(.195,0,.192)
        e.cover.position.set(.159,-.789,-.16)
      }else{
        p.add(e.cover)
        e.cover.rotation.set(0,0,-.119)
        e.cover.position.set(-.317,0,-.1)
      }
      e.carry=procession?null:residentMotion(rig,v.item??villagers[i].item,e.cover,i)
      e.kit={version,carrier,item,hat:v.hat,hair:v.hair,color:v.color,skin:v.skin,face:v.face}
      e.gripJoint=carrier?rig.group.getObjectByName('grip'):null
      models[e.id]=rig;p.add(rig.group)
    }
    models[e.id].tailor?.(v)
  }
  async function prepareCrowd(settings,pause,upload){
    for(const i of [...carriers,0,2,1,8,6,7,10,11,12,13,14,15]){
      const e=crowd[i]
      if(!e||!residents.has(e.body))continue
      await preload(e.body)
      await pause()
      if(!models[e.id]&&sources[e.body]){
        // Prime the actual pole carrier here, before the first bridge
        // frame. Priming everyday wares would discard four uploaded rigs.
        dressResident(e,settings()[i]||emptyWardrobe,carriers.includes(i),i)
        if(upload)await upload(models[e.id].group)
      }
    }
  }
  function updateCrowd(s,eye){
    for(let i=0;i<crowd.length;i++){
      const e=crowd[i],p=e.root,v=s.villagers?.[i]||emptyWardrobe
      const station=s.finale?finalePaths[i]:paths[i]
      const [x,y,z]=station
      const old=p.visible
      const range=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
      if(residents.has(e.body)&&range<154**2)preload(e.body)
      p.visible=range<106**2&&!(s.view?.index===5&&range<11**2)
      if(!p.visible)continue
      if(residents.has(e.body)&&!(e.body in sources)){p.visible=false;continue}
      const procession=s.parade?.people?.find(q=>(q.index??q.idx)===i)
      dressResident(e,v,procession,i)
      p.scale.setScalar(clamp(v.scale??1,.71,1.28))
      const rain=s.weather===3
      e.cover.visible=rain&&![2,5,10].includes(i)&&(v.item??villagers[i].item)!=='pole'
      const dt=clamp(s.dt,0,.08),pos=p.position
      if(procession){
        const {x,y,z,dir}=procession,ox=pos.x,oz=pos.z
        if(e.id==='R05')p.scale.multiplyScalar(1.128)
        const forward=dir>0?PI:0
        e.cover.visible=false
        if(!old||e.track!=='parade'){p.rotation.y=forward;e.omega=0;e.track='parade'}
        else facing(e,forward,dt,3.13)
        pos.set(x,y,z)
        const speed=moveInfo(e,s,ox,oz,Math.hypot(x-ox,z-oz)<.29)
        const rig=models[e.id],tilt=.15*sin(s.t*.81+i)
        rig.update(s,speed,0,0,'procession',tilt,i*.831,0,0,e.motion)
        if(!Object.hasOwn(e,'grip')){
          const socket=new T.Vector3()
          Object.defineProperty(e,'grip',{get(){
            return e.gripJoint?e.gripJoint.getWorldPosition(socket):null
          }})
        }
        groundShadow(e.shade,p)
        continue
      }
      if(!old||e.track!==station){
        e.track=station;e.pace=0;e.omega=0;e.wait=0
        const perimeter=sampleTrack(station,0).perimeter
        e.station=(e.cycle*.159154943+.194)%1*perimeter
        let spawn
        for(let j=0;j<18;j++){
          spawn=sampleTrack(station,e.station)
          const h=heightAt(s,spawn.x,y,spawn.z,y)
          if(allowed(e,s,spawn.x,h,spawn.z)){
            spawn.y=h;break
          }
          e.station+=perimeter/18
        }
        pos.set(spawn.x,spawn.y,spawn.z)
        p.rotation.y=atan2(-spawn.tx,-spawn.tz)
      }
      const px=pos.x,pz=pos.z
      const here=sampleTrack(station,e.station)
      const ahead=sampleTrack(station,e.station+.26+e.pace*.22)
      const onBridge=y===9,greeting=near(pos,s.pos,2.19)
      const pause=greeting||s.lamps?.some(l=>l.site===6&&onBridge&&abs(pos.z)<1.34)||((i+2)*3.73+s.t)%(19.4+sin(i)*2.5)<2.137
      let vx=ahead.x-px,vz=ahead.z-pz
      let target=pause?0:(rain?1.24:1.034)+.144*sin(1.99*i)+.042*sin(s.t*1.33+.7*i)
      if(here.turnIn<.68)target=Math.min(target,here.r*1.56+Math.max(here.turnIn,0)*.77)
      // Predict other walkers' closest approach. Start yielding before
      // the hard body test; the slight right bias separates head-on pairs.
      for(const other of walkers){
        if(other===e||!other.root.visible)continue
        const o=other.root.position
        let rx=o.x-px,rz=o.z-pz
        if(abs(o.y-pos.y)>1.73||rx*rx+rz*rz>2.74*2.74)continue
        const rxv=(other.motion?.gaitVx||0)-here.tx*e.pace
        const rzv=(other.motion?.gaitVz||0)-here.tz*e.pace
        const when=clamp(-(rx*rxv+rz*rzv)/(rxv*rxv+rzv*rzv+.001),0,.81)
        const lateral=rx*here.tz-rz*here.tx
        rx+=rxv*when;rz+=rzv*when
        const space=Math.hypot(rx,rz),margin=.62*(p.scale.y+other.root.scale.y)
        if(space<margin){
          const urgency=clamp((margin-space)*1.86)
          const sign=lateral<-.091?1:-1
          vx+=here.tz*sign*urgency*.57;vz-=here.tx*sign*urgency*.57
          if((o.x-px)*here.tx+(o.z-pz)*here.tz>0)target*=1-urgency*(i%3?.56:.36)
        }
      }
      const aim=atan2(-vx,-vz),err=angle(aim-p.rotation.y)
      if(abs(err)>1)target=Math.min(target,.48)
      if(e.pace>.034||target>.01)facing(e,aim,dt,2.04)
      else e.omega=0
      e.pace+=clamp(target-e.pace,-1.89*dt,1.31*dt)
      const theta=p.rotation.y+clamp(angle(aim-p.rotation.y),-.27,.27)
      if(e.pace>0){
        const nx=px-sin(theta)*e.pace*dt,nz=pz-cos(theta)*e.pace*dt
        const ny=heightAt(s,nx,pos.y,nz,y)
        if(allowed(e,s,nx,ny,nz)&&(!onBridge||abs(nx)<3.36)){
          pos.set(nx,ny,nz)
          const behind=(here.x-nx)*here.tx+(here.z-nz)*here.tz
          e.station+=dt*clamp(e.pace-2.14*behind,0,e.pace*1.53)
          e.wait=0
        }else{
          e.wait+=dt
          e.pace=Math.max(0,e.pace-dt*2.48)
          if(e.wait>.35){
            // Choose a reachable section of the return lane instead of
            // pinning a walker to a stall or a person waiting on the bridge.
            const side=e.station%here.perimeter<here.perimeter*.5?1:-1
            e.station+=side*here.perimeter*.5
            e.wait=0
          }
        }
      }
      const gaze=greeting?angle(aimAt(pos,s.pos)-p.rotation.y):.113*sin(s.t+i)+.21*err
      e.gaze+=(clamp(gaze,-.64,.64)-e.gaze)*ease(dt,5.3)
      const speed=moveInfo(e,s,px,pz)
      groundShadow(e.shade,p)
      models[e.id].update(s,speed,0,0,greeting&&i===4?'wave':'idle',e.gaze,i*.831,0,0,e.motion)
      e.carry?.(s,greeting&&i===4)
    }
  }
  function update(s){
    const eye=s.camera?.position??s.pos
    updatePlayer(s);updateNPCs(s,eye);updateCrowd(s,eye)
  }
  function dispose(){
    for(const key of Object.keys(serial))serial[key]++
    for(const actor of Object.values(models))actor.dispose()
    for(const m of [feet,oil]){m.geometry.dispose();m.material.dispose()}
    world.removeFromParent()
  }
  return {update,player,people,models,ready,preload,mountReady,crowdReady,prepareCrowd,replace,heights,distances,dispose,world,crowd}
}
