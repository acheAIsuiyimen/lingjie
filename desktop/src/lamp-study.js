import {silkWindow} from './jade-window.js'
import {readerAlcove} from './reader-alcove.js'
import * as T from 'three'
import {makeLantern} from './reader-lantern.js'
const {sin,cos,atan2,hypot}=Math
const {smootherstep:e,degToRad,radToDeg}=T.MathUtils
// A single take on the west veranda. The director only sets the pose,
// camera and solar time. The rig provides the animated palm in world space.
export function lampStudy(scene,s,m,actors){
 const cue={time:0,reach:0,light:new T.Vector4(0,0,0,0)}
 const loc=[-91.3,650,-610.46],yaw=-2.224
 let lamp,study,curtain
 function frame(elapsed,fresh){
   const t=elapsed%12,u=t/12
   if(fresh||t<cue.time)m.restore({pos:loc,yaw,camYaw:yaw,pitch:0,camPitch:0,zoom:1,hour:16.72,weather:0,mount:0})
   s.lampStudy=cue;s.pose='sit';s.walkScene=5;s.ground=650
   s.speed=s.vy=s.bank=s.pitch=0
   s.hour=16.245+.385*u
   cue.time=t;cue.reach=.396+.604*e(t,.31,5.96)-.114*e(t,8.7,12)
   const p=s.pos,c=s.camera
   const q=.39*u+.61*e(u,0,1)
   const close=e(t,4.94,12.25)
   const angle=yaw+1.025-.079*q+.026*close,d=1.412-.036*q+.304*close,lead=.448-.055*q-.124*close
   c.up.set(0,1,0)
   c.position.set(p.x-d*sin(angle),p.y+.698-.072*q+.221*close,p.z-d*cos(angle))
   const x=p.x-lead*sin(yaw),y=p.y+.741+.148*q+.174*close,z=p.z-lead*cos(yaw)
   c.lookAt(x,y,z)
   c.fov=radToDeg(2*Math.atan(Math.tan(degToRad(25.9-1.4*q-12.29*close))*Math.max(1,1.64/c.aspect)))
   c.updateProjectionMatrix();c.updateMatrixWorld()
   s.camYaw=atan2(c.position.x-x,c.position.z-z)
   s.camPitch=atan2(y-c.position.y,hypot(x-c.position.x,z-c.position.z))
   s.stableReflection=false
   return 1-e(Math.min(t,12-t),.05,.46)
 }
 function load(){
   if(!lamp){
     lamp=makeLantern();study=readerAlcove();curtain=silkWindow(study)
     study.position.fromArray(loc);study.position.x+=.087;study.position.z+=.129;study.rotation.y=-.915
     scene.add(lamp.root,study)
   }
 }
 // Use the same HDR target and lights as the normal first use. Nothing
 // here moves the player, advances a clock or starts a cutscene.
 function warm(renderer,camera){
   load()
   lamp.root.position.set(loc[0]+.51,loc[1]+1.08,loc[2]+.34)
   lamp.root.visible=study.visible=true
   try{
     lamp.update(0,.86)
     camera.position.set(loc[0]+1.65,loc[1]+.72,loc[2]-1.17)
     camera.lookAt(lamp.root.position);camera.updateMatrixWorld()
     renderer.render(scene,camera)
   }finally{lamp.root.visible=study.visible=false}
 }
 function track(){
   const palm=actors.models.C01?.lampPalm
   if(!palm||s.lampStudy!==cue){if(lamp)lamp.root.visible=study.visible=false;return}
   load()
   study.visible=true
   const {time:t,reach:r}=cue
   const {root}=lamp
   root.visible=true
   const q=e(t,4.25,9.4)
   const z=.072+.041*q+.013*sin(t*1.42),x=.015*sin(1.87*t)
   const p=palm.getWorldPosition(root.position)
   p.x+=x*cos(yaw)-z*sin(yaw);p.z-=z*cos(yaw)+x*sin(yaw)
   p.y+=.187+.009*sin(2.4*t)+.031*q
   root.rotation.set(.038*sin(1.87*t),t*.36,.054*cos(1.54*t))
   const strength=.53+.46*r+.046*sin(t*3.5)
   lamp.update(t,strength);curtain(t)
   cue.light.set(p.x,p.y,p.z,strength)
 }
 return {frame,track,warm}
}
