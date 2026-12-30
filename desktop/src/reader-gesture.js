import * as T from 'three'

const {sin,cos}=Math
const {lerp,smoothstep}=T.MathUtils
// Index to little finger. The first joint spreads the fan, then both
// distal joints curl towards the flame with slightly different delays.
const fingers=[
 // The index arches at the middle joint, the longer middle finger
 // extends toward the flame. Progressively shorter fingers curl back
 // toward the palm. Slight axial rolls expose the nail folds.
 [.252,.077,.44,.217,.098],
 [.076,.084,.276,.161,.047],
 [-.091,.236,.427,.217,-.025],
 [-.223,.445,.488,.231,-.076]
]

export function readerGesture(r,B,hands,cuts){
 const J=r.joints,arm=B.arms[-1]
 const upper=J[arm.upper],elbow=J[arm.elbow],chest=J[B.spine],head=J[B.head]
 const {root,dig,S}=hands.list.find(h=>h.side===-1)
 // +X follows the fingers, +Y points out of the palm. This is a marker,
 // not an extra skin bone. Its position is on the centre of the palm pad.
 const marker=new T.Object3D()
 marker.name='reader.palm'
 marker.position.set(.01459*S,-.05*S,-.0025*S)
 marker.rotation.z=-Math.PI*.5
 root.add(marker)
 const target=new T.Quaternion(),chain=new T.Quaternion(),rot=new T.Euler()
 const n=new T.Vector3(),back=new T.Vector3(),side=new T.Vector3(),basis=new T.Matrix4()
 function bend(bone,x,y,z,w,link=false){
  target.setFromEuler(rot.set(x,y,z,bone.rotation.order))
  if(link)chain.multiply(target)
  bone.quaternion.slerp(target,w)
 }
 function update({time:t=0,reach=0}){
  if(!(reach>0))return
  const w=smoothstep(reach,0,1),open=smoothstep(reach,.1,1)
  const breathe=sin(t*1.93),lift=sin(t*1.93-.53),tide=sin(t*1.44-.94)
  // The gaze precedes the reach. Support the arm from the shoulder,
  // supinating at the forearm before the fingers unfurl.
  chain.identity()
  bend(chest,-.025+.007*breathe,-.075+.005*tide,.007,w,true)
  bend(head,.197+.009*cos(t*1.93-.2),.245-.009*tide,-.041+.006*lift,smoothstep(reach,0,.84))
  bend(upper,1.32+.013*lift,-.081,.087,w,true)
  bend(elbow,.508+.011*tide+.17*(1-w),.407,.129,smoothstep(reach,0,.94),true)

  // Solve the wrist relative to the raised arm. The palm faces up and
  // slightly toward the viewer rather than inheriting the cuff's roll.
  back.set(-.095,-.316-.021*tide,1).normalize()
  n.set(.262+.031*lift,1,.31)
  side.crossVectors(n,back).normalize()
  n.crossVectors(back,side)
  target.setFromRotationMatrix(basis.makeBasis(n,back,side))
  root.quaternion.slerp(target.premultiply(chain.invert()),open)
  // Roll the palm early so the fingers lift in an arc, with the thumb
  // leading and the little finger staying curled a little longer.
  root.rotateY(smoothstep(reach,0,.59)*(.529+.705*(1-smoothstep(reach,0,.88))))
  for(let i=0;i<4;i++){
   const [base,mid,tip]=dig[i],[fan,b,m,d,roll]=fingers[i]
   const u=smoothstep(reach,0,.401+.023*i)
   const loosen=smoothstep(reach,.49+.064*i,.784+.069*i)
   const ripple=(.021-.009*loosen)*sin(t*2.21-.47*i-.42)
   const curl=(.096+.026*i)*(1-loosen)
   bend(base,fan+.012*tide,roll*loosen,b+ripple+.38*curl,u)
   mid.rotation.z=lerp(mid.rotation.z,m+ripple+curl,u)
   tip.rotation.z=lerp(tip.rotation.z,d+.45*ripple+.38*curl,u)
  }
  const [base,mid,tip]=dig[4]
  bend(base,.755+.025*lift,-1.119,.462+.022*tide,open)
  bend(mid,-.164,-.176,.428+.011*lift,open)
  bend(tip,.132,-.143,.107+.013*lift,open)
 }
 const bell=J.find(b=>b.name==='silk.bell.-1')
 const restScale=bell?.scale.clone()
 let bindings,active=false
 function drape(cue){
  const on=!!(cue&&cue.reach>0&&bell)
  if(active!==on){
   if(!bindings)bindings=cuts.map(([,mesh])=>studySleeve(mesh.geometry,J,B,arm,bell))
   for(const swap of bindings)swap(on)
   if(!on)bell.scale.copy(restScale)
   active=on
  }
  if(!on)return
  const {time:t=0,reach}=cue,w=smoothstep(reach,0,1),lift=smoothstep(reach,0,.42)
  const breeze=sin(1.82*t-.79)
  // The bell hangs from the forearm. Independent cloth motion already
  // supplies a spring response. Counter the upward rotation of the arm.
  bell.rotation.x-=lift*(.518+.718*w+.021*breeze)
  bell.rotation.y-=lift*(.071+.084*w)
  bell.rotation.z-=lift*(.036+.012*breeze)
  bell.position.y+=lift*(.026+.052*w)
  bell.position.z+=lift*(.064+.143*w+.003*breeze)
  // Unfold the long pleats downwards as the elbow rises. The independent
  // wrist band and palm retain their proportions and orientation.
  bell.scale.set(1-.26*w,1+.51*w,1+.19*w).multiply(restScale)
 }
 return {marker,update,drape,get active(){return active}}
}

// The seated tunic is cut through a folded cuff. At a high elbow the
// near side of the cuff cannot stay pinned to the ribs. Rebind just its
// hanging panel, then restore the exact original rows on leaving the shot.
function studySleeve(g,J,B,arm,bell){
 const {position:p,skinWeight:w,skinIndex:b}=g.attributes
 const sleeve=J.indexOf(bell),rows=[],before=[],after=[]
 for(let i=0;i<p.count;i++){
  const u=-p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(u<=.095||y>=1.36)continue
  let old=0
  rows.push(i)
  for(let j=0;j<4;j++){
   const id=b.getComponent(i,j),v=w.getComponent(i,j)
   before.push(id,v)
   if(id===arm.upper||id===arm.elbow||id===sleeve)old+=v
  }
  const a=lerp(smoothstep(u,.118,.183),Math.min(1,old),smoothstep(y,1.2,1.36))
  const lower=1-smoothstep(y,.979,1.294)
  const loose=smoothstep(z,-.019,.164)*(1-smoothstep(y,.909,1.197))
  // The raised rim still overlaps the inner cuff. Release its outer lip
  // gradually so the folded points don't bunch over the top of the hand.
  const hem=.24*smoothstep(-z,.073,.133)*(1-smoothstep(y,.98,1.053))
  const hang=1-(1-hem)*(1-loose)*smoothstep(y,.735,.989)
  after.push(B.spine,1-a,arm.upper,a*(1-lower),arm.elbow,a*lower*(1-hang),sleeve,a*lower*hang)
 }
 return on=>{
  const d=on?after:before
  for(let k=0;k<rows.length;k++){
   const i=rows[k],j=k*8
   b.setXYZW(i,d[j],d[j+2],d[j+4],d[j+6])
   w.setXYZW(i,d[j+1],d[j+3],d[j+5],d[j+7])
  }
  if(!rows.length)return
  for(const attr of [w,b]){
   attr.addUpdateRange(rows[0]*4,(rows[rows.length-1]+1-rows[0])*4)
   attr.needsUpdate=true
  }
 }
}
