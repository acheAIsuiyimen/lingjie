import {MathUtils as U} from 'three'
import {ringShot} from './architecture-vistas.js'

// A single moving camera on the western terrace. Its spline stays outside
// the projecting beams for the entire take, even as the eaves fill the frame.
export const arcDuration=32
export function galleryArc(s,m){
 const ease=U.smootherstep
 return (time,reset)=>{
   const at=time%arcDuration, t=at/arcDuration
   if(reset||at<s.dt){
     const {yaw}=ringShot,pos=[-519.54,416,-242.12]
     m.restore({pos,yaw,camYaw:yaw,pitch:0,camPitch:0,zoom:1,hour:7.18,weather:0,mount:0})
   }
   m.key.clear();m.tick(s.dt)
   // Keep the bright mountain opening for the middle half of the move.
   s.hour=6.94+2.73*ease(t,0,.31)+4.69*ease(t,.32,.69)+3.02*ease(t,.68,1)
   const cam=s.camera
   const u=.49*t+.51*ease(t,0,1)
   const surge=Math.sin(Math.PI*u)
   const x=-531.14+.65*u+.52*surge
   const z=-257.+1.57*surge-1.82*u
   const y=416.93+.47*surge+1.08*u
   const pitch=.124+.015*u-.024*surge
   const yaw=.327-.129*u
   cam.position.set(x,y,z)
   cam.up.set(0,1,0);cam.lookAt(x+Math.sin(yaw),y+Math.tan(pitch),z+Math.cos(yaw))
   cam.fov=U.radToDeg(2*Math.atan(Math.tan(U.degToRad(21.9+1.39*u+.56*surge))*Math.max(1,1.48/cam.aspect)))
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   s.camYaw=Math.PI+yaw;s.camPitch=pitch;s.stableReflection=false
   return 1-ease(Math.min(at,arcDuration-at),.10,.8)
 }
}
