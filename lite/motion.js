(function(root){
'use strict';
const {sin,cos,abs,min,max,hypot,exp,PI}=Math;
const clamp=(x,a,b)=>max(a,min(b,x)),sat=x=>clamp(x,0,1),ease=x=>sat(x)*sat(x)*(3-2*sat(x));
const mix=(x,y,a)=>x+(y-x)*a,hit=root.LJValley.hit;
function create(){
 const p={x:0,y:0,z:0,t:0,bank:0,yaw:0,heading:0,tilt:0,climb:0,look:0,drift:0,bob:0,zoom:1,speed:0,clean:false,occluded:false,site:0,size:.014,
  F:new Float32Array(3),R:new Float32Array(3),U:new Float32Array(3),eye:new Float32Array(3),follow:new Float32Array(10)};
 const past=new Float32Array(144*3);
 let cur=0,total=0,offset=.89,lean=0,travel=0,slide=0,pan=0,pitch=0,spin=0;
 function reset(){
   total=cur=0;past[0]=p.x;past[1]=p.y;past[2]=p.z;p.follow.fill(0);
   p.bank=0;p.tilt=0;lean=0;p.speed=0;p.climb=0;spin=0;travel=slide=0;p.drift=0
 }
 function jump(id,home){
   const pt=root.LJValley.sites[id];p.site=id;
   p.x=pt[2];p.y=pt[3];p.z=pt[4];p.heading=pt[5];p.look=pt[6];
   offset=home?.89:.26;p.yaw=p.heading+offset;p.drift=0;
   reset()
 }
 function record(){
   let last=cur*3;
   if(hypot(p.x-past[last],p.y-past[last+1],p.z-past[last+2])<.00034)return;
   cur=(cur+1)%144;total=min(143,total+1);let i=cur*3;
   past[i]=p.x;past[i+1]=p.y;past[i+2]=p.z
 }
 // Sample the path by arc length, independent of frame rate. Smoothly return
 // to a swimming pose at rest or when the mount changes travel direction.
 function tail(dt){
   let i=cur*3,dist=0,count=1,cs=cos(p.yaw),sn=sin(p.yaw),target=0;
   const power=ease((travel+.46*abs(slide))/.176),w=1-exp(-12*dt);
   for(let k=0;k<total&&count<=4;k++){
     let j=(i+429)%432,part=hypot(past[i]-past[j],past[i+1]-past[j+1],past[i+2]-past[j+2]);
     while(count<=4&&(target=count*p.size*.5)<=dist+part){
       let u=(target-dist)/max(.00001,part);
       const dx=(mix(past[i],past[j],u)-p.x)/p.size,dz=(mix(past[i+2],past[j+2],u)-p.z)/p.size;
       const dy=(mix(past[i+1],past[j+1],u)-p.y)/p.size;
       const j0=count*2;
       p.follow[j0]=mix(p.follow[j0],clamp(.76*(dx*cs+dz*sn),-.325*count,.325*count)*power,w);
       p.follow[j0+1]=mix(p.follow[j0+1],clamp(dy+sin(p.tilt)*count*.5,-.14*count,.14*count)*power,w);
       count++
     }
     dist+=part;i=j
   }
   for(let k=count*2;k<10;k++)p.follow[k]*=1-w
 }
 function fly(dt,input,message){
   const t=1-exp(-dt*7),x=input.turn,z=input.throttle,y=input.rise;
   let time=dt,obstacle=false,edge=false;
   spin=mix(spin,x*1.53,1-exp(-11*dt));
   p.heading+=spin*dt;p.look=clamp(p.look+input.pitch*dt,-1.22,1.26);
   // Resolve lateral motion in camera space without yawing the camera.
   const a=p.heading,strafe=input.strafe||0,power=clamp(+input.boost||0,0,1);
   const rate=mix(.394,.715,power)/max(1,hypot(z,strafe));
   const advance=z*rate,side=strafe*rate;
   const response=1-exp(-dt*(hypot(advance,side)>hypot(travel,slide)?6.2:14));
   travel=mix(travel,advance,response);slide=mix(slide,side,response);
   if(abs(slide)<.0001&&!side)slide=0;
   if(abs(travel)<.0001&&!advance)travel=0;
   lean=mix(lean,y*mix(.248,.43,input.liftBoost===undefined?power:+input.liftBoost),1-exp(-dt*(y?7:11)));
   const dx=sin(a)*travel+cos(a)*slide,dz=-cos(a)*travel+sin(a)*slide,dy=lean;
   const r=.036;
   while(time>1e-6){
     let step=min(.014,time);time-=step;
     let X=p.x+dx*step,Z=p.z+dz*step;
     let Y=clamp(p.y+dy*step,root.LJValley.floorY(X,Z),3.61);
     const nx=clamp(X,-8.57,8.57),nz=clamp(Z,-7.98,6.39);
     if(nx!==X||nz!==Z){X=nx;Z=nz;edge=true}
     if(Y!==p.y+dy*step)edge=true;
     if(hit(X,Y,Z,r)){
       obstacle=true;
       if(!hit(p.x,Y,p.z,r))p.y=Y;
       if(!hit(X,p.y,p.z,r))p.x=X;
       if(!hit(p.x,p.y,Z,r))p.z=Z
     }else{p.x=X;p.y=Y;p.z=Z}
     record()
   }
   if(obstacle||edge)message(edge?'已至云界，转身可回望天廊':'前方有阻，升高或转向');
   const velocity=hypot(travel,slide);
   p.climb=lean;p.speed=min(1,velocity/.41);
   p.drift=mix(p.drift,sat((velocity-.394)/.321),1-exp(-5*dt));
   offset=mix(offset,(input.dragon?.452:.206)*(1-.35*ease(abs(travel)/.29)),1-exp(-dt*3.5));
   const face=clamp(slide/.23,-1,1);
   const delta=a+offset*(1-abs(face))+.85*face-p.yaw;p.yaw+=delta*(1-exp(-13*dt));
   p.bank=mix(p.bank,clamp(-delta*.99-.12*spin-.18*face,-.54,.54),t);
   p.tilt=mix(p.tilt,lean*.975+.02*sin(2.*p.t),t);
   tail(dt)
 }
 function orbit(begin){
   pan=pitch=0;p.zoom=1
 }
 function look(x,y,photo){
   if(photo){pan+=x;pitch=clamp(pitch+y,-1.37-p.look,1.37-p.look)}
   else {p.heading+=x;p.look=clamp(p.look+y,-1.22,1.28)}
 }
 function pose(state,aspect,dt){
   let {home,view,route,dragon,progress,px,py,zone}=state;
   let a=aspect,t=p.t,vertical=a<.82;
   const inCourt=ease((2.65-hypot(p.x-.135,p.z-.227,p.y-1.51))/1.52);
   let f=max(1.64,min(2.37,1.32*a))*p.zoom*(home||route?1:1-.15*inCourt*ease((p.y-.8)/.56));
   if(!home&&!route&&!view)f*=1-.045*p.drift;
   let u=0,v=vertical?-.24:-.25,dist=1;
   if(home){
     p.x=vertical?-.197:-.308;p.z=vertical?3.36:2.032;p.y=vertical?.518:.541;
     p.heading=(vertical?.049:.067)+.026*sin(t*.203);
     p.look=(vertical?-.093:-.082)+.008*cos(.31*t);
     p.yaw=p.heading+(dragon?.79:.58)+.076*sin(t*.566);
     p.tilt=.032*sin(t*1.14)+.05;p.bank=-.08+.067*sin(t*.88);
     v=vertical?-.056:-.10;u=vertical?-.018:-.014
   }else if(route){
     let q=ease((progress-.39)/.61);
     p.heading=zone===2?PI:0;p.look=.02;
     p.x=zone===1?root.LJValley.gate[0]:0;p.y=zone===1?.502:.396;
     p.z=zone===0?mix(vertical?3.12:2.16,-.57,q):zone===1?mix(-1.04,-3.26,q):mix(-1.66,.55,q);
     p.bank=state.bank;p.yaw=p.heading+.176+.07*sin(t)+p.bank*.87;
     p.tilt=.13;u=px;v=py
   }
   let yaw=p.heading+pan,angle=clamp(p.look+pitch,-1.41,1.41);
   const S=sin(yaw),C=cos(yaw),sn=sin(angle),cs=cos(angle),F=p.F,R=p.R,U=p.U;
   F[0]=S*cs;F[1]=sn;F[2]=-C*cs;R[0]=C;R[1]=0;R[2]=S;U[0]=-S*sn;U[1]=cs;U[2]=C*sn;
   p.fx=f/a;p.fy=f;p.bob=.00129*sin(t*(dragon?2.46:3.08)-1.17);
   p.size=dragon?.0154:.0138;
   const ratio=home?(dragon?2.73:2.36):dragon?(vertical?2.56:3.38):2.75;
   dist=p.size*ratio*max(p.fx,f*.89)/p.zoom;
   if(view){v=-.20;u=0;dist*=1.18}
   const ex=-F[0]*dist-R[0]*dist*u/p.fx-U[0]*dist*v/f;
   const ey=-F[1]*dist-U[1]*dist*v/f;
   const ez=-F[2]*dist-R[2]*dist*u/p.fx-U[2]*dist*v/f;
   let q=1;
   if(!route){
    for(let i=1;i<=18;i++){
     let k=i/18;if(p.y+k*ey<root.LJValley.floorY(p.x+k*ex,p.z+k*ez)-.034||hit(p.x+k*ex,p.y+k*ey,p.z+k*ez,.008)){q=(i-1)/18;break}
    }
   }
   p.occluded=q*dist<p.size*(dragon?2.16:1.31);
   p.eye[0]=p.x+ex*q;p.eye[1]=p.y+p.bob*.43+ey*q;p.eye[2]=p.z+ez*q
 }
 jump(0,true);
 return {p:p,fly:fly,look:look,orbit:orbit,jump:jump,pose:pose,reset:reset}
}
root.LJMotion=create
})(window);
