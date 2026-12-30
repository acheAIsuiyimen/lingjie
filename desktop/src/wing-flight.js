import {MathUtils as U} from 'three'
const {cos,sin,PI}=Math
// Start point, horizontal velocity and acceleration, climb, time, then
// the two ends of a camera move. Keep the eye in world space at all times.
const takes=[
 {mount:4, pos:[-378,721,-763],v:[4,23],a:[-1.5,.9],rise:[-.6,1.1],hour:15.19,seat:1.51,
  start:[4.84,.063,5.98,39,.51,.02],end:[4.511,-.023,6.56,37,.74,.071]},
 {mount:1,pos:[-667,622,-278],v:[10,37],a:[-1.1,2.8],rise:[-4.1,-1.71],hour:14.85,seat:2.71,
  start:[3.44,.248,11.69,45,.3,.059],end:[3.11,.241,15.71,42,.28,.119]},
 {mount:3,pos:[-584,736,-168],v:[-6,-23],a:[2.1,-.66],rise:[-3.9,1.8],hour:17.13,seat:1.04,
  start:[1.53,-.061,6.18,38,.48,.021],end:[2.179,.074,5.75,41,.48,.047]},
 {mount:2,pos:[-577,316,-109],v:[1,28],a:[-4.1,.54],rise:[8.4,1.83],hour:17.13,seat:1.14,
  start:[3.48,.11,7.47,48,.54,.018],end:[2.79,-.108,8.16,51,.36,.046]},
 {mount:5,pos:[-494,789,-191],v:[32,-16],a:[-1.1,-1.6],rise:[1.1,1.6],hour:19.24,seat:2.08,
  start:[-3.177,-.453,14.8,48,.16,.1],end:[-2.60,-.69,17.41,53,.34,.206]}
]
export function wingFlight(s,t){
 const u=t%20,index=Math.floor(u/4),v=u-4*index
 const shot=takes[index],{pos,a,v:vel,seat,rise,start,end}=shot
 const vx=vel[0]+v*a[0],vz=vel[1]+v*a[1],vy=rise[0]+v*rise[1]
 s.mount=shot.mount;s.wingShot=index
 s.pos.set(pos[0]+v*(vel[0]+v*a[0]*.5),pos[1]+v*(rise[0]+v*rise[1]*.5),pos[2]+v*(vel[1]+v*a[1]*.5))
 s.hour=shot.hour+.017*v
 s.speed=Math.hypot(vx,vz);s.yaw=Math.atan2(-vx,-vz);s.vy=vy
 s.pitch=Math.atan2(vy,s.speed)
 s.bank=U.clamp((a[0]*vz-a[1]*vx)*.095/s.speed,-.27,.27)
 const p=v/4,sweep=.58*p+.42*p*p*(3-2*p)
 const move=i=>U.lerp(start[i],end[i],sweep)
 const camera=s.camera,angle=move(0),tilt=move(1),lead=move(4)
 const dist=move(2)*Math.max(1,1.62/camera.aspect),r=dist*cos(tilt)
 const {x,y,z}=s.pos
 camera.position.set(x+r*sin(angle),y+seat+dist*sin(tilt),z+r*cos(angle))
 camera.up.set(0,1,0)
 camera.lookAt(x-lead*sin(s.yaw),y+seat,z-lead*cos(s.yaw))
 camera.rotateX(move(5));camera.rotateZ(.075*s.bank)
 camera.fov=move(3)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 s.camYaw=angle;s.camPitch=-tilt;s.stableReflection=false
 return 0
}
