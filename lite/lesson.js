// A single, optional route. The camera and the controls stay live throughout.
(function(root){
'use strict';
root.LJLesson=function($,pilot,retry){
 const world=$('world'),box=$('coach'),p=pilot.p,mark=$('archMark');
 const mobile=['','左摇杆向上推，朝桥洞起飞','重按摇杆，或推到外圈','对准金标，穿过桥洞','右侧拖动转向，长按唤出摇杆','打开山河图，直达寂照台','向上拖动，仰望云上造像','点右上角相机，拍下此景'];
 const desktop=['','按住 W，朝桥洞起飞','按住 W 和 Shift 加速','对准金标，穿过桥洞','松开 W，拖动画面转动视角','按 M 打开山河图，直达寂照台','向上拖动，仰望云上造像','按 C 取景，点快门留影'];
 const titles=['','初飞 · 回天廊','乘风加速','飞越回天廊','回望来路','下一站 · 寂照台','云上观境','第一张留影'];
 let first=true,step=0,elapsed=0,baseYaw=0,basePitch=0,lastZ=0,crossed=false;
 let touch=(root.matchMedia&&root.matchMedia('(pointer: coarse)').matches)||root.innerWidth<=820;
 function label(id,value){if($(id).textContent!==value)$(id).textContent=value}
 function tip(){label('taskText',(touch?mobile:desktop)[step])}
 function device(b){if(touch!==b){touch=b;if(step)tip()}}
 function change(n){
   step=n;elapsed=0;baseYaw=p.heading;basePitch=p.look;lastZ=p.z;
   world.classList.toggle('learning',!!n);
   box.hidden=!n;box.setAttribute('data-step',String(n));
   world.setAttribute('data-lesson',String(n));
   mark.hidden=true;$('retryLesson').hidden=true;
   if(!n)return;
   label('taskTitle',titles[n]);label('taskNum','0'+n+' / 07');tip();
   $('taskFill').style.width=(n*100/7)+'%'
 }
 function begin(free,explicit){
   crossed=false;
   if(free&&(first||explicit)){
     first=false;change(1);return true
   }
   change(0);return false
 }
 $('skipLesson').addEventListener('click',()=>change(0));
 $('retryLesson').addEventListener('click',()=>{retry();crossed=false;change(1)});
 function tick(dt,input){
   if(!step)return;
   elapsed+=dt;
   if(step<=3){
     // Flight over the roof or around a support does not count as going through.
     if((lastZ>0&&p.z<=0||lastZ<0&&p.z>=0)&&p.y>-.055&&Math.hypot(p.x,p.y)<.97)crossed=true;
     lastZ=p.z;
     if(crossed){change(4);return}
     const wrong=Math.abs(p.x)>.86||p.y>.87||p.y<-.055||p.z>3.05||p.z<0||
       Math.cos(p.heading-Math.atan2(-p.x,Math.max(.01,p.z)))<.6;
     $('retryLesson').hidden=!wrong;
     if(wrong){label('taskText','飞偏了，点重来回到桥前');return}
     if(step===1&&p.z<2.015){change(2);return}
     if(step===2&&((input.boost>.12&&input.throttle>.1&&elapsed>.62)||p.z<1.05)){change(3);return}
     tip();
   }else if(step===4){
     if(Math.abs(p.heading-baseYaw)>.21||Math.abs(p.look-basePitch)>.14)change(5)
   }else if(step===6&&p.look>.51)change(7)
 }
 function marker(w,h){
   if(step<1||step>3||!$('retryLesson').hidden){mark.hidden=true;return}
   const x=-p.eye[0],y=.445-p.eye[1],z=-p.eye[2];
   const project=v=>v[0]*x+v[1]*y+v[2]*z,depth=project(p.F);
   const u=(1+p.fx*project(p.R)/depth)*.5,v=(1-p.fy*project(p.U)/depth)*.5;
   mark.hidden=depth<.17||u<.06||u>.94||v<.095||v>.89;
   if(mark.hidden)return;
   mark.style.transform='translate('+Math.round(w*u)+'px,'+Math.round(h*v)+'px)';
 }
 function selected(id,lead){
   if(!step)return;
   if(!lead&&id===2)change(6);
   else if(!lead&&id===0){crossed=false;change(1)}
   else change(0)
 }
 function captured(){
   if(step!==7)return false;
   change(0);return true
 }
 return {begin:begin,tick:tick,marker:marker,device:device,selected:selected,captured:captured,
   active:()=>step!==0,choosing:()=>step===5}
}
})(window);
