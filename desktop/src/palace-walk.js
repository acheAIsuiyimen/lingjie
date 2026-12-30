import {MathUtils as U} from 'three'
// Four in-world shots. Every step goes through the normal movement,
// acceleration, collision, ground, character rig and audio systems.
const cuts=[0,5,11,17,24]
const starts=[
 [[7,650,-602.89],-2.42,16.69],
 [[-7.16,650,-600.12],-Math.PI/2,16.72],
 [[0,642,-487.56],Math.PI,16.65],
 [[-14,.57,1.55],-Math.PI/2,19.48]
]
export function palaceWalk(s,m){
 let active=-1
 const ease=U.smootherstep
 return (time,reset)=>{
   const at=time%24,index=at<5?0:at<11?1:at<17?2:3
   const cut=cuts[index],t=at-cut,len=cuts[index+1]-cut,r=t/len
   const [pos,yaw,hour]=starts[index]
   if(active!==index||reset){
     active=index
     m.restore({pos,yaw,camYaw:yaw,pitch:0,camPitch:0,zoom:1,hour,weather:0,mount:0})
   }
   s.walkScene=index;s.hour=hour+.042*r
   m.key.clear()
   if(index===1&&t<5.69||index===2&&t<4.95){
     m.key.add('KeyW')
     if(index===1&&t<1.26||index===2&&t>4.12)m.key.add('ControlLeft')
     if(index===1&&t>3.38&&t<4.69)m.key.add('ShiftLeft')
   }
   if(index===3)s.hidePlayer=true
   else m.tick(s.dt)
   const c=s.camera,p=s.pos
   function lens(x,y,z,a,b,d,f){
     c.up.set(0,1,0)
     c.position.set(p.x+x,p.y+y,p.z+z)
     c.lookAt(p.x+a,p.y+b,p.z+d)
     c.fov=U.radToDeg(2*Math.atan(Math.tan(U.degToRad(.5*f))*Math.max(1,1.38/c.aspect)))
     c.updateProjectionMatrix();c.updateMatrixWorld()
     s.camYaw=Math.atan2(x-a,z-d);s.camPitch=Math.atan2(b-y,Math.hypot(x-a,z-d))
   }
   const q=.54*r+.46*ease(r,0,1)
   if(index===0){
     // From the open end of the veranda, past the bell to the dark
     // bookcases. Offset the aim in the same local frame as the orbit.
     const axis=-2.54,theta=axis+.854-.936*q, radius=1.69+.18*q
     const a=.086-.16*q,d=-.017
     lens(-radius*Math.sin(theta),1.631-.026*q,-radius*Math.cos(theta),
       a*Math.cos(axis)+d*Math.sin(axis),1.61-.091*q,d*Math.cos(axis)-a*Math.sin(axis),16.72+6.61*q)
   }else if(index===1){
     // Track from the forward quarter. Let the ring handles cross the
     // courtyard behind him without sitting on his head at the cut.
     lens(.85+1.15*q,1.195-.34*q,-2.69-.125*q,.275+.214*q,.988-.056*q,0,44.7-5.78*q)
   }else if(index===2){
     lens(-1.51*(1-q),1.02+1.23*q,-5.02-3.67*q,.061*(1-q),2.79+.23*q,.52,62-9.2*q)
   }else{
     lens(-18+6*q,2.16+1.01*q,-3.84+3.48*q,15.5,8.98-.68*q,-1.55+.63*q,41.9+1.65*q)
   }
   s.stableReflection=false
   // Short dips conceal the change of viewpoint with a full black frame
   // even if the client misses a refresh. Keep the rest of every take clean.
   return 1-ease(Math.min(t,len-t),.055,.36)
 }
}
