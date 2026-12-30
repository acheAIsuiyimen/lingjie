import * as T from 'three'
import {both,clamp,smooth} from './actors-rig.js'

const {min,max,abs,sin}=Math
// Under-damped, mass-normalised springs. Integrate with bounded substeps so
// an Air dropping a frame cannot inject energy into a loose edge.
function spring(omega,damping=.68){
 let x=0,v=0
 return (target,dt,reset=false)=>{
  if(reset){x=target;v=0}
  const count=max(1,Math.ceil(110*dt)),h=dt/count
  for(let n=0;n<count;n++){
   v+=(omega*omega*(target-x)-2*damping*omega*v)*h
   x+=v*h
  }
  return x
 }
}
// All collision samples live in the bind metre frame. Compose only the
// required bone chains, without advancing the scene or reading back the GPU.
function bindSpace(r){
 const Q=new T.Quaternion(),P=new T.Vector3()
 const byBone=new Map(r.joints.map((b,i)=>[b,i]))
 const transforms=r.joints.map(b=>({b,parent:byBone.get(b.parent),q:new T.Quaternion(),p:new T.Vector3(),valid:0}))
 let frame=0
 function bone(id){
  const j=transforms[id]
  if(j.valid===frame)return j
  j.valid=frame
  j.q.copy(j.b.quaternion);j.p.copy(j.b.position)
  if(j.parent!==undefined){
   const up=bone(j.parent)
   j.p.applyQuaternion(up.q).add(up.p)
   j.q.premultiply(up.q)
  }
  return j
 }
 return {
  start(){frame++},
  bone,
  toLocal(id,vec){return vec.applyQuaternion(Q.copy(bone(id).q).invert())},
  point(influences,out){
   out.set(0,0,0)
   for(let i=0;i<influences.length;i++){
    const {id,offset,weight}=influences[i],j=bone(id)
    P.copy(offset).applyQuaternion(j.q).add(j.p)
    out.addScaledVector(P,weight)
   }
   return out
  }
 }
}
// Resolve each sample after all garment weights have been transferred.
// The sampled bind positions never change. Keep double precision and the
// original slot order so the collision forces match direct skinning.
function prepareSamples(r,list){
 for(let k=0;k<list.length;k++){
  const {attr,index:i}=list[k],{position,skinIndex,skinWeight}=attr
  const influences=[]
  for(let n=0;n<4;n++){
   const weight=skinWeight.getComponent(i,n)
   if(weight<.00001)continue
   const id=skinIndex.getComponent(i,n)
   const offset=new T.Vector3().fromBufferAttribute(position,i).sub(r.start[id])
   influences.push({id,offset,weight})
  }
  list[k]=influences
 }
}
// Keep the four-weight budget. Never steal a finger, boot, or accessory
// influence. If all slots are occupied, fold a tiny residual (<1.7%)
// into the strongest non-sleeve neighbour or leave the row unchanged.
function transfer(ids,w,i,slot,bone,amount){
 if(amount<.0001)return false
 if(amount>.9999){ids.setComponent(i,slot,bone);return true}
 let n=-1,least=Infinity,largest=-1,most=-1
 for(let j=0;j<4;j++)if(j!==slot){
  const q=w.getComponent(i,j)
  if(q<least){least=q;n=j}
  if(q>most){most=q;largest=j}
 }
 if(least<.017){
  if(least>0)w.setComponent(i,largest,most+least)
  const original=w.getComponent(i,slot)
  ids.setComponent(i,n,bone)
  w.setComponent(i,slot,original*(1-amount))
  w.setComponent(i,n,original*amount)
  return true
 }
 return false
}
function sampleAt(list,j,score,attr,index){
 if(!list[j]||score>list[j].score)list[j]={score,attr,index}
}
function bindFabric(r,B,parts,long,main,k){
 const wrist=main.geometry.userData.wristBind||both.map(a=>{
  const [x,y,z]=[[.224,.906,-.089],[.242,.882,-.092],[.279,.943,-.126],[.255,.92,-.115],[.27,.913,-.023],[.274,.888,-.020]][k]
  return [a*x,y,z]
 })
 const sleeve=both.map(a=>{
  const elbow=B.arms[a].elbow
  const [x,y,z]=wrist[+(a===1)]
  const anch=r.bone('silk.bell.'+a,x,long?y:1.073,z,elbow)
  return {a,elbow,anch,x,y,z,probes:[],cut:[],swing:spring(15.3,.59),roll:spring(12.5),twist:spring(10,.59),
    count:0,previous:0,contact:0}
 })
 const skirt=long?[
  r.bone('silk.trail',0,.483,.144,B.hem),
  r.bone('silk.border',0,.434,-.145,B.front)
 ]:null
 const low=[],knees=[],bound={skirt:0,sleeve:0}
 for(const obj of parts){
  const g=obj.geometry,attr=g.attributes,{position:p,skinWeight:w,skinIndex:ids}=attr
  if(obj.userData.hands||g.userData.regions)continue
  // Boot release and hand replacement may leave unused vertices behind.
  const live=g.index?new Uint8Array(p.count):null
  if(live)for(const i of g.index.array)live[i]=1
  for(let i=0;i<p.count;i++){
   if(live&&!live[i])continue
   const y=p.getY(i)
   if(y>1.144)continue
   const x=p.getX(i),z=p.getZ(i),u=abs(x),sl=sleeve[+(x>=0)]
   if(skirt&&obj===main&&y<.822){
    // Restore only the garment channels, before splitting the two sleeve
    // weights. A shoe, hand or forearm must keep its original contact.
    const panel=B.legs[sl.a].panel
    let cloth=0,other=0,keep=0
    for(let j=0;j<4;j++){
     const b=ids.getComponent(i,j),q=w.getComponent(i,j)
     if(b===B.hem||b===B.front||b===panel)cloth+=q
     else if(b!==0&&q>0){other+=q;keep=b}
    }
    if(cloth>0&&(!other||keep===sl.elbow)){
     const drape=smooth(y,.822,.342)*(1-other)
     const facing=smooth(z,.164,-.138)
     // Fade the side folds into the waist before the sleeve starts.
     const side=smooth(u,.008,.209)*smooth(y,.341,.182)*.75
     const fold=side*drape,mid=drape-fold
     ids.setXYZW(i,0,other?keep:panel,B.front,B.hem)
     w.setXYZW(i,1-other-drape,other||fold,mid*facing,mid*(1-facing))
    }
   }
   if(y>(long?.342:.829)){
    for(let n=0;n<4;n++)if(ids.getComponent(i,n)===sl.elbow&&w.getComponent(i,n)>.0001){
     // The hanging pleat pivots under the cuff. Short fitted coats have no
     // free cuff below the wrist. Their hand is left with the forearm.
     const dx=x-sl.x,dy=y-sl.y,dz=z-sl.z
     const free=smooth(Math.sqrt(dx*dx+dy*dy+dz*dz),.052,k===0&&obj===main?.139:.1)
     const t=free*(long?smooth(y,1.113,.823):smooth(y,.837,.944)*smooth(y,1.139,1.016))
     if(transfer(ids,w,i,n,sl.anch,t)){
      sl.count++;bound.sleeve++
      if(w.getComponent(i,n)>.24||t>.47){
       const j=clamp(Math.floor((y-.446)*11),0,6)*4
       const samples=obj===main?sl.probes:sl.cut
       sampleAt(samples,j,-u,attr,i)
       sampleAt(samples,j+1,-z,attr,i)
       sampleAt(samples,j+2,z,attr,i)
       sampleAt(samples,j+3,-y,attr,i)
      }
     }
     break
    }
   }
   if(!skirt||obj!==main||y>.516)continue
   const edge=smooth(y,.316,.123)
   let shell=0
   for(let j=0;j<4;j++){
    const id=ids.getComponent(i,j),weight=w.getComponent(i,j)
    if(weight<=0)continue
    if(id===B.hem||id===B.front){
     shell+=weight
     const back=id===B.hem
     // The two cloth edges share a soft central seam. Weight falls to
     // zero there so a four-influence vertex needs only one free slot.
     const q=edge*(back?smooth(z,.003,.138):smooth(z,.003,-.135))
     if(transfer(ids,w,i,j,skirt[back?0:1],q))bound.skirt++
    }else if(id===B.legs[sl.a].panel)shell+=weight
   }
   if(shell<.58)continue
   if(y<.216){
    const k=clamp(Math.floor((Math.atan2(x,z)+Math.PI)*8),0,50)
    sampleAt(low,k,-y,attr,i)
   }else if(y>.327&&z<-.08&&u<.178){
    const k=Math.floor((y-.327)*24)*6+Math.floor(u*16)+(x<0?0:3)
    sampleAt(knees,k,-z,attr,i)
   }
  }
 }
 for(const item of sleeve){
  item.probes=item.probes.filter(Boolean)
  item.cut=item.cut.filter(Boolean)
 }
 return {sleeve,skirt,low:low.filter(Boolean),knees:knees.filter(Boolean),bound}
}

// Called after binding the replacement hands and before calculating the
// skeleton inverses. The original GLB, UVs and garment material stay intact.
export function garmentMotion(r,B,{hero,k,asset,cuts,riding}){
 if(!asset||k<0)return null
 const long=k<=3,main=hero?cuts[0][0]:r.meshes.find(m=>!m.userData.hands)
 const parts=hero?cuts.flat():[main]
 const {sleeve,skirt,low,knees,bound}=bindFabric(r,B,parts,long,main,k)
 const lap=hero?both.map(a=>r.bone('silk.lap.'+a,.178*a,.958,-.063,0)):[]
 const train=riding.map(obj=>{
  // Two free edges and the central overlap beside the rider's seat.
  const mesh=obj.geometry
  const rows=[],regions=mesh.userData.regions
  const {position:p,skinWeight:w,skinIndex:ids,color}=mesh.attributes
  for(let j=0;j<regions.length;j++){
   const {part,vertex}=regions[j],end=regions[j+1]?.vertex??p.count
   if(part==='train'){
    for(let i=vertex;i<end;i+=7)rows.push({index:i,attr:mesh.attributes})
   }
   if(part!=='apron'&&part!=='kneeling')continue
   // A low fold of silk moves across each knee, independent of the broad
   // train. Pin the waist and all the vertices nearest the brass handles.
   for(let i=vertex;i<end;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=+(x>=0)
    const weight=smooth(y,.966,.781)*smooth(abs(x),.012,.193)*
      smooth(Math.hypot(abs(x)-.232,z+.346),.063,.142)
    if(transfer(ids,w,i,0,lap[side],weight))bound.lap=(bound.lap||0)+1
    if(part==='kneeling'){
     const thread=sin(11*Math.atan2(x,z+.067)+y*2.6)
     const fold=.88+.115*thread
     color.setXYZ(i,color.getX(i)*fold,color.getY(i)*fold,color.getZ(i)*fold)
    }
   }
  }
  return rows
 })
 for(const list of [low,knees,...train])prepareSamples(r,list)
 for(const sl of sleeve){
  prepareSamples(r,sl.probes)
  prepareSamples(r,sl.cut)
 }
 const J=r.joints,space=bindSpace(r),p=new T.Vector3(),v=new T.Vector3()
 const flanks=both.map(()=>({push:spring(23,.9),lift:spring(17,.82),sway:spring(15,.86)}))
 const heelWave=hero?[spring(34,.7),spring(34,.7)]:null
 const bodyRise=spring(16,.88),kneeLag=spring(21,.91),hemSpeed=spring(12.1,.84)
 const drag=spring(11.8,.60),yawLag=spring(10.6,.58),lift=spring(10.2,.63),edge=spring(8.5,.57)
 const kick=spring(16.5,.72),slope=spring(13,.75),wake=spring(8.6),backwash=spring(12.8)
 let previousMode=-1,last=NaN,floorLift=0,kneePress=0,toeLift=0
 const stats={floor:0,knee:0,cuffs:0,saddle:0,shoe:0}
 function update(s,gait,{ride,seated,glide,air,pitch=0,bank=0,reach,land,breeze,t}){
  const {step,turn,run,sprint,effort,drive,jump,beat,feet}=gait
  const mode=ride|| (seated?6:glide?7:0),dt=clamp(s.dt||0,0,.08334)
  const reset=mode!==previousMode||t<last||t-last>.27
  previousMode=mode;last=t
  if(reset)floorLift=kneePress=toeLift=0
  const liftWind=clamp(glide*.68+air*.74+run*.29+sprint*.18)
  const curl=drag(.18*drive-.066*land+.049*jump+.063*liftWind,dt,reset)
  const trail=yawLag(.22*turn+.49*bank+.097*step,dt,reset)
  const gust=sin(2.22*t+.67*sin(1.21*t))*.048*breeze
  const flap=edge(1.19*curl+.09*trail+gust+.054*effort*sin(beat*2-.9),dt,reset)
  const rise=lift(liftWind+.099*jump+.18*land,dt,reset)
  const load=kick(.019*land+.024*drive+.035*jump,dt,reset)
  const pitchCorrection=slope(pitch,dt,reset)
  const flow=wake(.35*bank+.08*air*sin(t*3.2),dt,reset)
  const back=backwash(air,dt,reset)
  space.start()
  stats.floor=stats.knee=stats.cuffs=stats.saddle=stats.shoe=0
  for(const sl of sleeve){
   const {a,elbow,anch}=sl,b=J[anch]
   const A=J[B.arms[a].upper],E=J[elbow],aim=A.rotation.x+E.rotation.x
   const sw=reset||dt<=0?0:clamp((aim-sl.previous)/dt,-7.2,7.2)
   sl.previous=aim
   const grav=space.toLocal(elbow,v.set(0,-1,0))
   const length=long?1:.26
   const bias=ride?.32:seated?.4:glide?.79:1
   const pull=sl.swing(-.39*grav.z-.042*sw-.19*liftWind+.115*land+gust,dt,reset)
   const tilt=sl.roll(.23*grav.x+.135*trail+.039*a*(effort+reach+air)+gust,dt,reset)
   const twist=sl.twist(-.26*trail-.017*sw+.086*gust,dt,reset)
   b.rotation.set(length*bias*clamp(pull,-.62,.354),twist*length*bias,length*bias*clamp(tilt,-.21,.21))
   b.position.copy(r.start[anch]).sub(r.start[elbow])
   if(hero&&!seated&&!glide){
    // Keep the free bell behind the curled fingertips in forearm space.
    // Retain spring overshoot, including on a sudden stop.
    const retreat=clamp((-A.rotation.x-.084)*1.47)*effort
    b.rotation.x=.73*b.rotation.x-.16-.15*retreat
    b.position.z+=.021+.017*effort+.011*sprint+.029*retreat
   }
   // Repel loose fabric from the ribs/hips in the posed spine frame.
   // Preserve the elbow and hand exactly. A positive correction separates
   // immediately; a released cuff settles over several frames.
   const spine=space.bone(B.spine)
   let press=0
   for(const sample of seated?sl.cut:sl.probes){
    space.point(sample,p)
    p.sub(spine.p)
    space.toLocal(B.spine,p)
    const radius=.126+.032*smooth(p.y,.102,.36)+.032*smooth(p.y,-.01,-.32)
    const inside=radius*Math.sqrt(max(0,1-(p.z/(radius*.87))**2))
    press=max(press,inside-a*p.x)
   }
   sl.contact=min(long?.038:.009,max(press,reset?0:sl.contact*Math.exp(-dt*15)))
   stats.cuffs=max(stats.cuffs,sl.contact)
   v.set(a*sl.contact,0,0).applyQuaternion(spine.q)
   b.position.add(space.toLocal(elbow,v))
  }
  if(!skirt)return
  if(seated){
   // The two raised trains stay attached to the hips, with a slower tip
   // following the centre fold. Banking blows both edges to leeward.
   const saddle=J[B.ride]
   saddle.position.copy(r.start[B.ride])
   saddle.rotation.x-=.091*back+.026*abs(pitchCorrection)
   saddle.rotation.z+=flow*.12
   for(const a of both){
    const apron=J[lap[+(a===1)]]
    const ripple=.009*sin(4.49*t-.7*a)+.005*sin(7.77*t)
    apron.position.y=.958+.015*back+max(0,a*flow*.054)+ripple*(.14+back)
    apron.rotation.set(back*.031+ripple,-.083*flow,.026*a*back)
    const [,,m,n]=B.cloak[a],mid=J[m],tip=J[n]
    mid.rotation.x-=.031*back+.064*max(0,-pitchCorrection)
    tip.rotation.x-=.091*back+.037*abs(flow)
    mid.rotation.y+=.41*flow
    tip.rotation.y+=.71*flow
    tip.rotation.z+=.19*flow
   }
   if(ride){
    // Cushion spans 28.5 x 32.1 cm from the seat centre. Move only the
    // free train, with a tapered exclusion field over the trailing pad.
    let pressure=0
    for(const sample of train[ride<=2?1:0]){
     space.point(sample,p)
     const dx=max(0,abs(p.x)-.216),dz=max(0,p.z-.257)
     const skin=.844-2.7*dx*dx-.238*dz-.6*max(0,dx-.091)
     pressure=max(pressure,skin-p.y)
    }
    stats.saddle=min(.045,pressure)
    saddle.position.y+=stats.saddle
   }
   return
  }
  const hem=J[B.hem],front=J[B.front],rear=J[skirt[0]],lip=J[skirt[1]]
  // The pant leg already has ankle IK. Only the free folds are accelerated.
  // Preserve the authored foot solver and avoid accumulating rotations.
  const light=k===3?.54:1
  if(glide){
  hem.rotation.x-=light*(curl*.42+.112*rise+.154*glide)
  hem.rotation.y-=trail*.46
  hem.rotation.z+=trail*.141+gust
  hem.rotation.x+=.156*sprint+.048*run
  hem.position.y-=.035*run+.065*sprint
  hem.position.x=.029*trail
  hem.position.z=.063*rise+load
  front.rotation.y=-trail*.19
  front.rotation.z=trail*.072
  front.position.x=.031*trail
  front.position.y+=max(0,load)+.021*rise
  front.position.z-=.024*run+.017*sprint+.026*jump
  rear.rotation.set(-light*(flap+.133*rise),-.72*trail,.081*trail+gust)
  lip.rotation.set(-.27*flap+.117*jump,.29*trail,.16*trail-1.31*gust)
  for(const f of feet){
   const panel=J[f.L.panel]
   const outside=max(0,f.a*f.dx-.054)*.39
   panel.position.y-=.024*run+.057*sprint
   panel.position.x+=f.a*(.024*rise+outside)
   panel.rotation.y=-trail*.36+f.a*(.039*rise+flap*.17)
   panel.rotation.z=f.a*max(0,flap*.22)+trail*.13
  }
  }else{
   const forward=feet.map(f=>max(0,-space.bone(f.L.knee).p.z))
   const stride=kneeLag(max(...forward),dt,reset)
   const drift=hemSpeed(.22*effort+.53*run+.25*sprint,dt,reset)
   const depth=hero?1:k===3?.3:.52
   const breezeAngle=(.017+.034*breeze+.148*drift+.027*jump)*light
   const follow=bodyRise(gait.hipY,dt,reset)
   const offset=-gait.hipY+follow*.36+gait.drape
   const flex=max(0,stride-.103)
   hem.position.set(.023*trail,.94+offset+.029*drift+.016*jump,.048*drift+.021*jump)
   hem.rotation.set(-breezeAngle-.21*curl,-.23*trail,.074*trail+.43*gust)
   front.position.set(.012*trail,.953+offset+.047*drift+.042*jump+.03*flex,-.014*drift-.14*flex*depth)
   front.rotation.set((.19*flex+.013*effort)*depth,-.083*trail,.041*trail)
   rear.rotation.set(-light*(.46*flap+.064*drift),-.36*trail,.047*trail+.46*gust)
   lip.rotation.set(.096*flex+.057*jump-.23*flap,.15*trail,.072*trail-.46*gust)
   let bounce=0,tilt=0
   for(let n=0;n<feet.length;n++){
    const f=feet[n],a=f.a,panel=J[f.L.panel],fold=flanks[n]
    const knee=forward[n],shift=fold.push(.47*f.dz-.181*max(0,knee-.13),dt,reset)
    const suspension=fold.lift(.079*f.lift+.013*effort+.031*drift,dt,reset)
    const side=fold.sway(f.dx,dt,reset)
    panel.position.set(.104*a+.29*side+a*.009*drift,.38+offset+suspension,(hero?1:.66)*shift+.021*drift)
    panel.rotation.set(.13*shift-.039*drift,-.18*trail+a*(.018*drift+flap*.089),.06*trail+a*.056*flap)
    if(hero){
     // The heel pushes the side seam as the toes roll off the floor.
     // Carry its impulse through the train for another few frames, then
     // let the silk fall before the opposite foot enters the back swing.
     const heel=smooth(f.z,.059,.344)*smooth(f.lift,.163,.016)
     const rise=heelWave[n](heel*(.017*effort+.053*run+.019*sprint)*(1-land),dt,reset)
     panel.position.y+=rise
     panel.position.z+=rise*.25
     panel.rotation.z+=rise*.37*a
     bounce+=rise
     tilt+=a*rise
    }
   }
   if(hero){
    hem.position.y+=.64*bounce
    rear.rotation.x-=.21*bounce
    rear.rotation.z+=.96*tilt
    front.position.y+=.19*bounce
   }
  }
  space.start()
  // Compare the animated apron surface with both knee capsules. Constrain
  // the apron root only, never pulling a planted foot or a bent knee.
  const left=space.bone(feet[0].L.knee).p,right=space.bone(feet[1].L.knee).p
  let push=0,lz=Infinity,rz=Infinity
  for(const sample of knees){
   space.point(sample,p)
   if(abs(p.x-left.x)<.097&&abs(p.y-left.y)<.133)lz=min(lz,p.z)
   if(abs(p.x-right.x)<.097&&abs(p.y-right.y)<.133)rz=min(rz,p.z)
  }
  if(isFinite(lz))push=max(push,lz-left.z+(hero?.068:.056))
  if(isFinite(rz))push=max(push,rz-right.z+(hero?.068:.056))
  kneePress=min(glide?.129:.043,max(push,reset?0:kneePress*Math.exp(-dt*9)))
  stats.knee=kneePress
  front.position.z-=kneePress
  // Follow the actual heel / ball / shoe centre measured on each imported
  // foot. Resolve the lowest outer folds against a rounded instep capsule
  // in ankle coordinates. The toes remain free to appear below the hem.
  if(kneePress)space.start()
  let floor=0,shoe=0
  for(const sample of low){
   space.point(sample,p)
   floor=max(floor,.013-p.y)
   if(glide)continue
   for(const {L,a} of feet){
    const ankle=space.bone(L.ankle)
    if(abs(p.x-ankle.p.x)>.208||abs(p.y-ankle.p.y)>.168)continue
    const local=space.toLocal(L.ankle,v.copy(p).sub(ankle.p)).add(r.start[L.ankle])
    const tx=local.x-(L.center??.104*a),tz=local.z-clamp(local.z,L.ball,L.heel-.019)
    const d=tx*tx+tz*tz
    if(d<.004225)shoe=max(shoe,.064+.075*Math.sqrt(1-d/.004225)-local.y)
   }
  }
  toeLift=min(.047,max(min(shoe,toeLift+1.12*dt),reset?0:toeLift*Math.exp(-dt*13)))
  stats.shoe=toeLift
  lip.position.y=r.start[skirt[1]].y-r.start[B.front].y
  if(toeLift){
   lip.position.y=r.start[skirt[1]].y-r.start[B.front].y+toeLift*.59
   front.position.y+=toeLift*.19
  }
  floorLift=max(floor,reset?0:floorLift*Math.exp(-dt*12))
  stats.floor=floorLift
  if(floorLift>0){
   hem.position.y+=floorLift
   front.position.y+=floorLift
   for(const f of feet)J[f.L.panel].position.y+=floorLift
  }
 }
 return {bound,stats,update}
}
