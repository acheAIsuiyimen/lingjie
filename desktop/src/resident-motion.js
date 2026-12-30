import {Euler,Vector3,Quaternion} from 'three'
import {clamp,smooth} from './actors-rig.js'

const {sin,cos,exp,abs}=Math
// Poses in bind metres. The first three angles are shoulder flexion,
// elbow flexion and abduction. The next pair control swing and how much
// of a footfall to absorb at the elbow. Offset is measured from the
// sculpted handle to the palm, independent of the actor's size.
const poses={
 bowl:     [.205,.875,.064,.039,.82, -.007,.021,.046],
 cups:     [.237,.897,.075,.031,.88, -.007,.021,.046],
 pole:     [.138,.54,.102,.061,.40, .011,0,.001],
 umbrella: [.123,.535,.105,.055,.35, .011,0,.001],
 fan:      [.196,.684,.09,.072,.21, 0,-.047,.012],
 scroll:   [.15,.532,.094,.083,.20, .029,.007,.063],
 knocker:  [.095,.381,.096,.102,.16, .029,.007,.063],
 basket:   [.038,.204,.165,.084,.13, 0,-.01,0],
 flowers:  [.041,.236,.176,.077,.15, 0,-.01,0],
 fish:     [.09,.336,.158,.121,.16, .003,-.029,0],
 tape:     [.103,.272,.132,.128,.11, .006,-.031,0],
 rain:     [.188,.713,.05,.053,.64, 0,0,0]
}
const loads={ladder:1,wood:.78,reeds:.54,lute:.64}
const point=()=>new Vector3()
const turn=()=>new Quaternion()

// All generated equipment is the final, separate skinned surface. Partition
// its existing weights only, never a vertex of the source body, boot or hat.
// No scene additions, no extra draws, and the original inverse binds still
// apply. A backpack has no palm prop, so its free grip becomes a pack pivot.
function isolate(rig,body,spine,grip,item,load){
 const g=rig.group.children.filter(m=>m.isSkinnedMesh).at(-1)?.geometry
 if(!g||g===body||!g.index)return
 const {skinIndex:ids,skinWeight:w}=g.attributes
 const first=g.userData.regions?.find(a=>a.part==='equipment')?.vertex??0
 const slot=rig.joints.indexOf(grip),back=rig.joints.indexOf(spine)
 if(load){
  for(let i=first;i<ids.count;i++){
   if(ids.getX(i)===back&&w.getX(i)===1)ids.setX(i,slot)
  }
  ids.needsUpdate=true
  const elbow=grip.parent
  grip.position.add(elbow.position).add(elbow.parent.position)
  spine.add(grip)
 }
 if(item!=='umbrella')return
 // Put the folded canopy at the end of its existing index buffer so a
 // weather change can hide only those faces without reloading the rig.
 const main=[],folded=[]
 for(let j=0;j<g.index.count;j+=3){
  const index=g.index.array
  const target=ids.getX(index[j])===slot?folded:main
  target.push(index[j],index[j+1],index[j+2])
 }
 g.index.array.set(main)
 g.index.array.set(folded,main.length)
 g.index.needsUpdate=true
 return open=>g.setDrawRange(0,open?main.length:g.index.count)
}

// The open rain canopy shares the grip with the closed one for an umbrella
// carrier. All other carriers keep a separate free-side hand on the shaft.
export function residentMotion(rig,item,cover,seed){
 if(!rig.source||!rig.canopy)return null
 const joint=name=>rig.joints.find(j=>j.name===name)
 const base=joint('base'),spine=joint('spine'),head=joint('head')
 const grip=joint('grip'),canopy=rig.canopy
 if(!grip)return null
 const load=loads[item]||0,china=item==='cups'||item==='bowl'
 const own=item==='umbrella',fan=item==='fan'
 const single=poses[item]
 const left=makeArm(-1,grip),right=makeArm(1,canopy)
 const body=rig.group.children.find(o=>o.isSkinnedMesh).geometry
 const toggle=isolate(rig,body,spine,grip,item,load)
 const packHome=load?grip.position.clone():null
 const pivot=point().set(0,.221,.198)
 const Q=turn(),upperQ=turn(),wristQ=turn(),angles=new Euler()
 const pointA=point(),pointB=point(),pointC=point()
 const canopyBind=own?grip:canopy
 canopyBind.add(cover)
 cover.rotation.set(0,0,0)
 cover.position.set(0,-.739,0) // shaft passes through palm at y=.739
 const armSpan=rig.group.scale.x/rig.group.scale.y
 const phaseSeed=seed*1.397
 const frame=rig.gait
 let lastOpen,openWeight=0,hello=0,lag=0,inertia=0,previousT
 function makeArm(side,socket){
  const up=joint('arm.'+side),elbow=joint('elbow.'+side)
  const origin=socket.position.clone()
  // Some low-poly cuffs completely enclose the hand. Keep the pivot
  // inside the last stable part of the actual sculpted sleeve.
  if(rig.body==='R07')origin.add(point().set((side<0?.005:.031)*side,.04,-.036))
  if(rig.body==='R16')origin.add(point().set((side<0?.003:.018)*side,.048,-.002))
  if(rig.body==='R05')origin.y+=.018
  return {side,up,elbow,socket,origin}
 }
 function free(arm,greeting,rate){
  const {side,up,elbow}=arm
  const {beat,effort,turn}=frame
  const swing=side*effort*sin(beat-.14-.062*sin(phaseSeed))
  const spread=.039+.053*effort+.048*abs(turn)+.009*sin(rate*1.78+side)
  const loadSwing=.91-.22*load-(china?.117:0)
  const active=swing*loadSwing
  // The free arm counterbalances the loaded one. A greeting uses only a
  // genuinely empty hand and ramps in rather than snapping to a wave.
  up.rotation.set(.019+.31*active+.012*sin(rate*1.53)+greeting*.65,
   -.029*side*active,side*(spread+greeting*.368))
  elbow.rotation.set(.113+.099*effort+.101*active+.09*load+greeting*(1.46+.064*sin(rate*5.5)),
   -.055*side,greeting*side*(.344+.097*sin(rate*6.21)))
 }
 function carry(arm,pose,key,t,blend=1){
  const {up,elbow,socket,origin,side}=arm
  const {beat,step,effort,turn,drive,hipY}=frame
  const [raise,bend,out,swing,stability,dx,dy,dz]=pose
  const rain=key==='rain',paper=key==='fan'
  const cycle=side*effort*sin(beat-.33)
  const fanning=paper?smooth(sin(.89*t+.59),-.53,.46)*(1-.59*effort):0
  const flick=fanning*sin(6.24*t)
  const lifted=rain?(load?.191:.109):0
  const flex=raise+swing*cycle+.012*sin(1.87*t)+.044*fanning+lifted*.4
  const roll=side*(out+.011*cos(beat)*effort+.014*abs(turn))
  const yaw=-side*((china?.148:.043)+.026*turn)
  const fore=bend+.011*sin(2.03*t-.45)+.082*fanning+.031*flick-.019*cycle+lifted
  const inv=1-blend
  up.rotation.set(flex*blend+up.rotation.x*inv,yaw*blend+up.rotation.y*inv,roll*blend+up.rotation.z*inv)
  elbow.rotation.set(fore*blend+elbow.rotation.x*inv,yaw*.33*blend+elbow.rotation.y*inv,elbow.rotation.z*inv)
  // Solve the elbow angle about its local X axis, keeping the upper
  // arm and elbow lengths unchanged. The reference is computed at bind
  // height; the actual reach includes trunk lean, turn, and hip drop.
  Q.copy(base.quaternion).multiply(spine.quaternion)
  upperQ.copy(Q).multiply(up.quaternion)
  wristQ.copy(upperQ).multiply(elbow.quaternion)
  const reference=spine.position.y+up.position.y+elbow.position.y*cos(raise)-elbow.position.z*sin(raise)
    +origin.y*cos(raise+bend)-origin.z*sin(raise+bend)-.021+lifted*.59
  const actual=hipY+spine.position.y+pointA.copy(up.position).applyQuaternion(Q).y+
   pointB.copy(elbow.position).applyQuaternion(upperQ).y+pointC.copy(origin).applyQuaternion(wristQ).y
  const gradient=pointA.set(0,-origin.z,origin.y).applyQuaternion(wristQ).y
  const delta=clamp((reference-actual)/Math.max(.17,gradient),-.21,.21)*stability*blend
  elbow.rotation.x+=delta
  wristQ.copy(upperQ).multiply(elbow.quaternion).invert()
  // The geometry is rigid in a transported palm frame. Counter-rotate
  // the full shoulder, elbow and spine product in the correct order.
  let pitch=0,spin=0,bank=0
  if(rain){
   pitch=.252+.024*lag+.008*step
   bank=side*(.251*armSpan+.016*inertia)+.027*lag
  }else if(china){
   pitch=.007*inertia+.005*step
   bank=.007*lag-.003*cycle
  }else if(paper){
   pitch=.057+.046*cycle+.264*flick
   spin=-.255+.162*fanning*cos(6.24*t-.28)
   bank=-.064+.03*lag
  }else if(key==='pole'||key==='umbrella'){
   pitch=.043+.017*inertia+.021*cycle
   bank=.049-.018*lag
  }else if(key==='scroll'||key==='knocker'){
   pitch=-.093+.06*cycle+.027*drive
   bank=.14+.037*lag
  }else{
   const light=key==='fish'||key==='tape'
   pitch=(light?.147:.066)*effort*sin(beat-.91)+.101*inertia
   bank=.061*lag+.017*cycle
  }
  socket.quaternion.multiplyQuaternions(wristQ,Q.setFromEuler(angles.set(pitch,spin,bank,'YXZ')))
  socket.position.copy(origin).add(pointA.set(dx,dy,dz).applyQuaternion(socket.quaternion))
 }
 return function update(s,greeting){
  const open=cover.visible
  const t=s.t+phaseSeed
  const dt=clamp(s.dt||0,0,.08)
  const reset=previousT==null||s.t-previousT>.25||s.t<previousT
  previousT=s.t
  const {turn,drive,effort,beat,step}=frame
  if(open!==lastOpen){toggle?.(open);lastOpen=open}
  const damping=reset?1:1-exp(-dt*9)
  lag+=(turn-lag)*damping
  inertia+=(drive-inertia)*damping
  openWeight+=((+open)-openWeight)*(reset?1:1-exp(-dt*16))
  hello+=((greeting&&!open?1:0)-hello)*(reset?1:1-exp(-dt*6))
  const sway=effort*sin(beat-.44)
  const weight=load||(china?.64:single?.29:0)
  // Euler writes resynchronise the quaternion. Commit only the final pose.
  const bodyTurn=spine.rotation,gaze=head.rotation
  bodyTurn.set(bodyTurn.x-(.062*load+.014*weight+.008*effort*cos(2*beat-.31)),
   bodyTurn.y*(1-.24*weight),bodyTurn.z*(1-.48*weight)+(single?.012:0)-.009*openWeight)
  gaze.set(gaze.x+(.041*load-(china?.031:0)+.011*sway),gaze.y,gaze.z-(.013*step+.026*lag))
  if(load){
   // Rotate the rigid back load around the shoulder strap, not the wrist.
   const q=grip.quaternion.setFromEuler(angles.set(.024*inertia+.017*effort*cos(2*beat-.96),.029*lag,-.019*sway))
   grip.position.copy(packHome).sub(pivot).applyQuaternion(q).add(pivot)
  }
  if(single)carry(left,own&&open?poses.rain:single,own&&open?'rain':item,t)
  else free(left,0,t)
  free(right,hello,t)
  if(!own&&openWeight>.001){
   carry(right,poses.rain,'rain',t,smooth(openWeight,.001,.84))
   // Complete the reach before showing the rigid canopy over a backpack.
   if(open&&openWeight<.77)cover.visible=false
  }
 }
}
