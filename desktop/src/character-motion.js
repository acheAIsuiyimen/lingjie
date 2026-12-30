// The foot solver owns contacts. The chest leads the arm, the cuff trails
// the elbow and the neck stabilises the gaze. Angles in radians, offsets in m.
const {sin,cos,abs,exp,min,max}=Math
const limit=(x,b=1)=>min(b,max(-b,x))
const profiles=[
 // arm arc, chest rotation, elbow flex, shoulder opening, pitch, cadence response
 [1,1,1,.048,0,1],             // C01
 [.91,.88,.91,.046,-.004,1.06],
 [.88,1.06,.87,.061,.007,.86],
 [.78,.79,.94,.058,.015,.9],
 [1.05,.93,1,.063,-.018,1.03],
 [.67,.63,.79,.041,-.031,.81]
]
export function characterMotion(r,B,k){
  if(!profiles[k])return ()=>{}
  const [arc,twist,bend,opening,bias,response]=profiles[k]
  const J=r.joints,chest=J[B.spine],head=J[B.head]
  const arms=[-1,1].map(a=>{
    const {upper,elbow}=B.arms[a]
    return {a,arm:J[upper],elbow:J[elbow],wrist:J.find(j=>j.name==='wrist.'+a),
      origin:r.start[upper].clone().sub(r.start[B.spine]),carrying:a<0&&k>=1&&k<=3}
  })
  let lead=0,swing=0,follow=0,tail=0,turnLag=0,weight=0,amount=0,lean=0,runMix=0,dash=0
  return function update(s,gait,{t,pose,ride,seated,glide,reach,land,meet,receive,procession,look=0,greet}){
    // The player controller already restores clavicles before saddle-space IK.
    // NPCs use bind positions each tick, including on entry into a gesture.
    if(k)for(const {arm,origin} of arms)arm.position.copy(origin)
    if(ride||seated||glide||reach||meet||receive||procession||greet||gait.jump||
      (!k&&(s.prop||s.onFoot===false))||(pose&&pose!=='idle')){
      weight=lead=swing=follow=tail=turnLag=amount=lean=runMix=dash=0
      return
    }
    const dt=min(.08333,max(0,s.dt??1/60))
    const {feet,turn,beat,drive,effort,pace,frequency,run,sprint}=gait
    const mix=rate=>1-exp(-rate*dt)
    weight+=(1-weight)*mix(14)
    const w=weight*(1-land)*(1-land)
    const approach=(a,b)=>a+w*(b-a)
    // Brake over the last planted step. Stay small on NPC shuffles and pivots.
    amount+=(effort*min(1,.38+.51*pace)-amount)*mix(15)
    lean+=(drive-lean)*mix(13)
    runMix+=(run-runMix)*mix(17)
    dash+=(sprint-dash)*mix(15)
    turnLag+=(turn-turnLag)*mix(10)
    const R=runMix,S=dash,E=amount
    // Feet are solved in rig space (-Z forward). The contact trace captures
    // reverse and oblique travel. A harmonic bridges the short aerial interval.
    const step=limit((feet[1].z-feet[0].z)*1.63)
    const rhythm=sin(beat+.22+.08*R)
    const hz=(18+10*frequency)*response
    lead+=((.52*step+.48*rhythm)*E-lead)*mix(hz*1.65)
    swing+=(lead-swing)*mix(hz)
    follow+=(swing-follow)*mix(hz*.84)
    tail+=(follow-tail)*mix(hz*.72)
    const breath=sin(t*(2.18+.17*response)+k)
    const yaw=twist*(.088+.031*R+.014*S)*lead
    const roll=-(.025-.012*R)*lead+.082*turnLag*E
    const pitch=.032*E+.098*R+.096*S+.062*lean
    const pulse=.006*E*cos(2*beat-.21)
    const bank=.129*turnLag
    const back=chest.rotation,neck=head.rotation
    back.x=approach(back.x,bias-.027-pitch+.008*breath+pulse)
    back.y=approach(back.y,yaw+bank)
    back.z=approach(back.z,roll)
    // Eyes lead a change of direction; do not let arm swing drag the gaze.
    neck.x=approach(neck.x,.051+.76*pitch-.32*bias+.008*sin(t*1.9)-.68*pulse)
    neck.y=approach(neck.y,limit(look+.28*turn-.067*turnLag,.69)-.79*yaw+.034*sin(t*1.07+k))
    neck.z=approach(neck.z,.015*cos(t*1.17+k)-.67*roll)
    for(const {a,arm,elbow,wrist,origin,carrying} of arms){
      const arcScale=arc*(carrying?.68:1)
      const driveArm=a*swing*arcScale,trail=a*(swing-follow)
      const open=opening*E+.016*R+.019*abs(turnLag)*E
      const lift=.006*E+.005*driveArm+.003*R+.002*breath
      arm.position.y=origin.y+lift*w
      arm.position.z=origin.z-w*(.009*a*lead+.003*R)*arcScale
      arm.position.x=origin.x+w*a*(.002*E+.003*R)
      const upper=arm.rotation,lower=elbow.rotation
      upper.x=approach(upper.x,driveArm*(.241+.283*R+.132*S)-.115*R-.043*S+.019*lean+.01*sin(t*2+a))
      upper.y=approach(upper.y,.032*swing+.027*turnLag*E)
      upper.z=approach(upper.z,a*(.015+open+.006*sin(t*2+a)+.013*abs(driveArm)))
      lower.x=approach(lower.x,bend*(.068+.101*E+.666*R+.227*S+.102*a*follow+.073*trail))
      lower.y=approach(lower.y,a*(.029*E+.058*R)+.025*follow)
      lower.z=approach(lower.z,-a*(.012*E+.026*R))
      let release=0
      if(k===0){
        // A broad robe hides the returning arm unless the elbow clears
        // the belt. Retract the shoulder first, then let the elbow open
        // behind it. Leave the opposite cuff room to turn at its peak.
        const pull=max(0,-driveArm),unfold=max(0,-a*follow)
        const load=w*(.48*E+.52*R+.08*S)
        release=load*pull
        upper.x-=release*.106
        upper.z+=a*release*.047
        lower.x-=load*unfold*.075
        lower.x+=w*R*.067*max(0,a*follow)
        arm.position.z+=release*.012
        arm.position.y+=release*.009
      }
      // Finger curl and grasp remain owned by actor-hands.
      if(wrist&&!carrying){
        // C01 eases his little finger away from the broad inner fold
        // as the fingers curl. The wrist settles with the running effort.
        const clearance=k===0?.104*E+.044*R+.056*S:0
        const hand=wrist.rotation
        hand.set(hand.x+w*(.096*a*(tail-swing)-.048*R+clearance)+.061*release,
          hand.y+w*(.051*tail+.025*a*R),hand.z-w*a*(.019*E+.027*R-.59*clearance)+a*.098*release)
      }
    }
  }
}
