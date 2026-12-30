import {wingFlight} from './wing-flight.js'
import {lampStudy} from './lamp-study.js'
import {galleryArc} from './gallery-arc.js'
import {palaceWalk} from './palace-walk.js'
import {MathUtils as U} from 'three'
const {sin,cos,PI}=Math
const lens=[
 null,[10.42,2.57,.81,42],[6.32,1.19,.47,41],[5.84,1.25,.48,40],
 [5.82,1.57,.44,40],[13.9,2.41,.46,47]
]
// A continuous orbit over the open valley south of the arc. The actual rider,
// tack, gait, cloth, clouds and time-of-day lights all run in world space.
export function skyRide(scene,s,m,actors,cover,audio,studio,refit){
 const wing=document.querySelector('#toWing')
 const entry=document.querySelector('#toRide'),hint=document.querySelector('#rideHelp')
 const terrace=document.querySelector('#toArc'),arc=galleryArc(s,m)
 const tour=document.querySelector('#toWalk'),walk=palaceWalk(s,m)
 const lantern=document.querySelector('#toLamp'),study=lampStudy(scene,s,m,actors)
 let fresh=false,book=false
 const lightName=['晴昼','暮色流转','夕照','月夜','晨曦']
 const label=document.querySelector('#rideLight')
 let lighting=0,longCut=false,fadeTime=0,previousHour=0,rewind=0,hushed=false
 // A complete lap to moonrise. Next lap returns continuously to the same
 // solar altitude. Each time drives the real shadows, water and lights.
 const evening=t=>14.48+2.64*U.smootherstep(t,0,23)+1.15*U.smootherstep(t,18,39)+2.16*U.smootherstep(t,34,48)
 function timeOfDay(t,climb){
   if(lighting===1)return evening(48-Math.abs(48-t%96))
   if(lighting===2)return 17.11+.23*climb
   if(lighting===3)return 20.56
   if(lighting===4)return 6.71+.75*climb
   return 14.78+1.91*climb
 }
 let manualWeight=0,from=null,elapsed=0,desired=4,angle=null,manual=null,closing=0,timer=0
 function help(){
   hushed=false;label.textContent=s.previewWing?'五骑乘风':book?'书楼掌灯':s.previewArc?'回廊听风':s.previewWalk?'宫门行记':lightName[lighting]
   hint.classList.toggle('tour',!!(s.previewWalk||s.previewWing))
   document.querySelector('#rideQuality').textContent=({auto:'自动',high:'精细',native:'原生',low:'轻盈'})[s.settings.quality]
   clearTimeout(timer);hint.classList.add('show')
   timer=setTimeout(()=>hint.classList.remove('show'),3200)
 }
 function leave(){
   if(!from)return
   clearTimeout(timer);hint.classList.remove('show')
   const back=s.previewWing?wing:book?lantern:s.previewArc?terrace:s.previewWalk?tour:entry
   if(book){book=false;delete s.lampStudy;s.pose='idle';study.track()}
   delete s.previewWing;delete s.wingShot;delete s.previewArc
   s.previewRide=false;delete s.previewWalk;delete s.walkScene;delete s.rideLight;delete s.rideTime
   if(s.rideSettings){delete s.rideSettings;refit()}
   m.restore(from);s.speed=s.vy=s.bank=s.pitch=0
   m.key.clear();s.skill=0
   from=null;audio.pause()
   s.rideFade=0;cover.classList.remove('inRide');cover.inert=false;cover.classList.remove('hide')
   back.focus({preventScroll:true})
 }
 entry.onclick=()=>enter(false)
 tour.onclick=()=>enter(true)
 terrace.onclick=()=>enter(true,true)
 lantern.onclick=()=>enter(true,false,true)
 wing.onclick=()=>enter(false,false,false,true)
 function enter(onFoot,overlook=false,read=false,skyward=false){
   if(s.started||from||s.previewZenith||studio.active||!(onFoot?actors.models.C01:actors.models.M04)?.source)return
   if(skyward)s.previewWing=true
   book=read;closing=0;lighting=0;longCut=false;fadeTime=0;rewind=0;from=m.snapshot()
   s.previewRide=true;s.previewWalk=onFoot;s.previewArc=overlook;fresh=true
   s.flying=!onFoot;s.mount=desired=onFoot?0:4
   s.weather=0;s.hour=14.78;s.ground=0;s.view=null
   elapsed=0;angle=null;manual=null;manualWeight=0;closing=0
   m.key.clear();cover.inert=true;cover.classList.add('hide','inRide');audio.start();help()
 }
 window.addEventListener('keydown',e=>{
   if(!from||e.metaKey||e.altKey)return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat)return
   if(e.code==='Escape'){leave();return}
   if((s.previewWalk||s.previewWing)&&!['KeyV','Digit0','KeyH'].includes(e.code))return
   if(/^Digit[1-5]$/.test(e.code)){
     const k=+e.code.slice(-1)
     if(actors.models['M0'+k]?.source&&k!==desired){desired=k;closing=.42}
   }
   if(e.code==='KeyL')manual=manual===0?PI*.5:0
   if(e.code==='KeyK')manual=null
   if(e.code==='KeyV'){
     // Only the orbit sees this temporary preset. Never write it to the save.
     if(s.rideSettings)delete s.rideSettings
     else s.rideSettings={...s.settings,quality:s.settings.quality==='high'?'auto':'high'}
     refit()
     if(!hushed)help()
   }
   if(e.code==='KeyT'){
     previousHour=s.hour;fadeTime=1.65;lighting=(lighting+1)%lightName.length
     longCut=Math.abs(previousHour-timeOfDay(elapsed,.5))>4.
     if(longCut)fadeTime=.94
     if(!hushed)help()
   }
   if(e.code==='Digit0'&&!rewind){rewind=.64;hushed=true;clearTimeout(timer);hint.classList.remove('show')}
   if(e.code==='KeyH'){hushed=true;clearTimeout(timer);hint.classList.remove('show')}
 },true)
 window.addEventListener('pointerdown',()=>{if(from)help()})
 hint.querySelector('button').onclick=leave
 function frame(){
   const dt=s.dt
   if(rewind>0){
     if(rewind>.32&&rewind-dt<=.32){elapsed=0;angle=null;manual=null;manualWeight=0;fadeTime=0;longCut=false;fresh=true}
     rewind=Math.max(0,rewind-dt)
   }
   elapsed+=dt;s.rideTime=elapsed;s.rideLight=lighting
   if(s.previewWing){
     s.rideFade=Math.max(wingFlight(s,elapsed),U.smootherstep(.32-Math.abs(rewind-.32),0,.253))
     fresh=false;return
   }
   if(s.previewWalk){
     s.rideFade=Math.max((book?study.frame:s.previewArc?arc:walk)(elapsed,fresh),U.smootherstep(.32-Math.abs(rewind-.32),0,.253))
     fresh=false
     return
   }
   const u=elapsed*PI/24
   const x=-527-199*sin(u),z=-166-150*cos(u)
   const vx=-199*cos(u)*PI/24,vz=150*sin(u)*PI/24
   const climb=.5-.5*cos(u)
   const y=541+239*climb+15*sin(2*u)
   s.pos.set(x,y,z)
   s.yaw=Math.atan2(-vx,-vz);s.speed=Math.hypot(vx,vz)
   s.vy=(119.5*sin(u)+30*cos(2*u))*PI/24
   s.pitch=Math.atan2(s.vy,s.speed);s.bank=-.163+.048*sin(2*u)
   fadeTime=Math.max(0,fadeTime-dt)
   s.hour=longCut?(fadeTime>.47?previousHour:timeOfDay(elapsed,climb)):U.lerp(timeOfDay(elapsed,climb),previousHour,U.smootherstep(fadeTime,0,1.65))
   if(closing>0){
     closing=Math.max(0,closing-dt)
     if(closing<.21)s.mount=desired
   }
   const [distance,h,lead,fov]=lens[s.mount]
   // Keep the arch as a point of orientation. Beyond the crest the
   // lens tilts up to the three statues, then returns to the river.
   const phase=elapsed%48
   const gaze=U.smootherstep(phase,23,33)*(1-U.smootherstep(phase,37,46))
   const sweep=U.smootherstep(sin(2*u-.39),-.5,1)
   const arch=PI+Math.atan2(-580-x,310-z)+.139*sin(2*u)+.184*U.smootherstep(phase,13,20)*(1-U.smootherstep(phase,25,31))
   // Pan to the open side of the statue as we pass under the west
   // wall. Ease the framing before the moon rises behind the rider.
   const west=U.smootherstep(phase,32,38)*(1-U.smootherstep(phase,39,42.35))
   const sky=PI+Math.atan2(33-x,433-z)-.093-.516*west
   const profile=U.smootherstep(phase,37,40.65)*(1-U.smootherstep(phase,41.5,45.9))
   const target=manual==null?U.lerp(arch,sky,gaze)-.307*profile:s.yaw+manual
   const delta=target-(angle??target)
   angle=angle==null?target:angle+Math.atan2(sin(delta),cos(delta))*(1.-Math.exp(-3.7*dt))
   const cam=s.camera,turn=angle,side=Math.abs(sin(angle-s.yaw))
   manualWeight=U.damp(manualWeight,manual==null?0:1,4,dt)
   const skyLook=(1-manualWeight)*gaze
   const wide=U.smootherstep(phase,11,20)*(1-U.smootherstep(phase,26,31))
   const boom=distance*(1.115+.35*sweep+.398*skyLook+.22*wide+.24*climb)*Math.max(1,1.38/cam.aspect)
   const moonrise=U.smootherstep(phase,38.4,42.1)*(1-U.smootherstep(phase,42.15,46.3))
   const tilt=U.lerp(U.lerp(Math.atan2(y-434.,310.-z)-.052+.041*sin(2*u)-.11*wide,-.862+.083*west,gaze),.118+.125*sweep,manualWeight)-.128*moonrise*(1-manualWeight)
   cam.position.set(x+boom*sin(turn)*cos(tilt),y+h+boom*sin(tilt),z+boom*cos(turn)*cos(tilt))
   cam.up.set(0,1,0)
   cam.lookAt(x-lead*sin(s.yaw),y+h+.036*boom*(1.-side),z-lead*cos(s.yaw))
   cam.rotateX((.223-.032*west)*skyLook)
   cam.rotateZ(.014*sin(u*2))
   cam.fov=fov+2.16*sweep+(23.4-7.6*west)*skyLook+5.1*wide
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   s.camYaw=turn;s.camPitch=-tilt;s.stableReflection=false
   s.rideFade=Math.max(longCut?U.smootherstep(.47-Math.abs(fadeTime-.47),0,.365):0,U.smootherstep(.21-Math.abs(closing-.21),0,.185),U.smootherstep(.32-Math.abs(rewind-.32),0,.253))
 }
 return {frame,leave,warm:study.warm,track(){if(book)study.track()}}
}
