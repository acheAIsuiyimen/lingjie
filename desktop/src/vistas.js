// Live locations, not background paintings. Framing is independent of the character's heading.
import {vermilionShot,ringShot,fallsShot} from './architecture-vistas.js'
const half=Math.PI/2,pi=Math.PI
export const vistas=[
 ['书楼斜阳',[0,650,-605],pi,-2.68,.073,1.08,16.74,0,48],
 ['月过朱门',[0,642,-474],pi,pi,.066,2.38,5.64,0,63],
 ['双瀑巡游',[1,588,-266],.09,.06,.063,1.73,16.48,0,77],
 ['雨后红桥',[-14,.57,1.55],-half+.032,-half+.032,-.108,5.72,19.22,0,62],
 ['水台回袖',[53.53,2,20.68],pi,2.94,-.011,1.04,21,0,23],
 ['古树仰望',[1200,2.9,2],-half,-1.38,.29,1.7,8.35,0,73],
 ['云中回廊',[-582,326,24],pi,pi,.297,1.8,14.2,0,79],
 ['飞檐晓色',[0,650,-600.7],pi,pi,.053,1,6.97,0,64],
 ['檐雨初收',[8.75,650,-602.45],1.78,1.80,.071,1.39,16.66,1,66],
 ['藏卷灯影',[0,650,-609.6],pi,-3.06,.059,1.47,16.68,0,69],
 ['云上观境',[1.20,650,-601.1],pi,pi,.79,1.6,16.7,0,62],
 ['仰观无尽',[94,905,-401],pi,pi,1.1,1.7,18.17,0,75]
]
export function seekVista(m,s,index){
 let [name,pos,yaw,camYaw,camPitch,zoom,hour,weather,fov]=vistas[index]
 const shot=({2:fallsShot,5:{pos:[1195,1,2.4],eye:[1173,2.8,7.7],look:[1244,10.55,12.6],fov:42,hour:9.08,yaw:-1.44},6:ringShot,7:vermilionShot,10:{eye:[0,650.23,-603.5],look:[-80,2134,743],fov:62,pos:[1.20,650,-601.1],hour:16.7,yaw:pi},11:{eye:[93,900,-375],look:[91,3999,-301],fov:75,pos:[94,905,-401],hour:18.17,yaw:pi}})[index]
 if(shot){
   pos=shot.pos;yaw=shot.yaw;camYaw=yaw;hour=shot.hour;fov=shot.fov
   camPitch=index===2?-.48:index===10?.79:index===11?1.18:.088;zoom=1.26
 }
 if(index===3){hour=19.58;zoom=1.3;fov=46;camPitch=.04;camYaw=-half}
 m.restore({pos,yaw,camYaw,camPitch,zoom,hour,weather,pitch:0,mount:0})
 s.view={name,pos,index,...(shot?{shot}:index===3?{shot:{eye:[-34,2.9,0],look:[0,8.24,0],fov:36,photoEye:[-39,2.7,0],photoLook:[0,3.75,0]}}:{}),lens:{fov,...(index===3?{hidePlayer:true}:{}),...(index===4?{distance:.68,hidePlayer:true,focus:4.67,aperture:.19}:{})}}
 return name
}
