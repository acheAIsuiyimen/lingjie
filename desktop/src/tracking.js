import {MathUtils as U} from 'three'
const {sin,cos,atan2,PI}=Math
const turn=a=>atan2(sin(a),cos(a))
// The view boom and the steering basis are independent. All positions are
// resolved by the same swept collision test as the playable shoulder camera.
// Each profile is [side distance at default zoom, aim above ground, lead, fov].
const profiles=[
 [3.82,1.06,.29,40],[9.7,2.28,.55,44],[6.04,1.24,.34,43],
 [5.2,1.23,.36,41],[5.63,1.55,.38,41],[13.85,2.59,.22,48]
]
export function stabilizer(){
 let yaw=0,angle=0,zoom=1,ready=false,bias=.43,side=0,mix=0,fov=61
 let rate=0,boom=0,aim=0,obstacle=Infinity,lastPos=null
 function reset(){ready=false;obstacle=Infinity}
 function frame(s,heading,pitch,scale,k,dist,height,lens,baseOffset){
  const active=!!s.cinema,span=U.clamp(s.dt,0,.08)
  const snap=!ready||!s.started||s.photo||lastPos?.distanceToSquared(s.pos)>100
  const lag=(a,b,speed)=>snap?b:U.damp(a,b,speed,span)
  mix=lag(mix,active?1:0,6.1)
  if(mix<.0004)mix=0
  const target=active&&s.sideView?s.shoulder:0
  // Critically damped boom. Start a pan at zero angular velocity and
  // conserve it through a reversal. The closed form also works at 30 Hz.
  if(snap){side=target;rate=0}
  else{
   const w=5.85,fall=Math.exp(-w*span),delta=side-target
   const impulse=rate+w*delta
   side=target+(delta+impulse*span)*fall
   rate=(rate-w*impulse*span)*fall
   if(Math.abs(side-target)<.0002&&Math.abs(rate)<.001){side=target;rate=0}
  }
  const lateral=Math.abs(side)
  const [far,h,lead,field]=profiles[k]
  const main=s.flying||k?51:48
  const cinematic=U.lerp(main+Math.min(4,s.speed*.076)*(s.settings.dynamicFov?1:0),field,lateral)
  const sweep=lerpTurn(heading,s.yaw,lateral)
  yaw=snap||!mix?heading:yaw+turn(sweep-yaw)*(1.-Math.exp(-span*U.lerp(32,8,mix)))
  angle=mix?lag(angle,pitch,10):pitch
  zoom=mix?lag(zoom,scale,8.6):scale
  // The mounted pivot is the saddle, not the middle of the silhouette.
  // Leave space for the trailing hoof as the lens pitches down a valley.
  const follow=k&&s.flying?(1-lateral)*mix:0
  const arm=dist*(zoom/scale)*(1+follow*(k===5?.22:k===4?.093:.038))
  const wish=U.lerp(arm*(1+.102*mix),far*zoom/(k===1?1.19:k?1.06:1.1),lateral)
  boom=mix?lag(boom,wish,10):wish
  aim=mix?lag(aim,U.lerp(height,h,lateral)-follow*[0,.56,.41,.46,.67,.42][k],10):height
  bias=lag(bias,U.lerp(baseOffset*(1+.46*mix),lead*side*1.44,lateral),10)
  fov=mix?lag(fov,U.lerp(lens,cinematic,mix),11.3):lens
  if(!lastPos)lastPos=s.pos.clone()
  lastPos.copy(s.pos);ready=true
  return {dist:boom,height:aim,offset:bias,fov,yaw:yaw+side*PI*.5,
    pitch:angle*(1-.38*lateral)-.027*lateral,shake:1.-mix,
    rise:(s.flying?.07:.047)*(1.-.42*mix)*(1-lateral)*(1.-.49*follow)}
 }
 // March inward immediately but ease back out after walls and columns.
 // A second sweep is not required: this operation only shortens the ray.
 function limit(s,length){
  if(!s.cinema||s.photo||!Number.isFinite(obstacle))obstacle=length
  else obstacle=Math.min(length,U.damp(obstacle,length,9,s.dt))
  return obstacle
 }
 return {frame,reset,limit}
}
function lerpTurn(a,b,t){return a+turn(b-a)*t}
