(function(root){
'use strict';
const V=[],I=[],{cos,sin,PI,hypot,round}=Math;
const sandstone=0xc9b6a2,marble=0xe7d9c1,red=0xaf3923,oak=0x542920,wood=0x361f1e,bronze=0xc99143,gold=0xebb765,tile=0x32323d;
function panel(a,b,c,d,tint,lo,hi){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],p=c[0]-a[0],q=c[1]-a[1],r=c[2]-a[2];
 const nx=y*r-z*q,ny=z*p-x*r,nz=x*q-y*p,k=127/hypot(nx,ny,nz),id=V.length/9;
 let w=0;
 for(let v of [a,b,c,d]){
   let l=w++<2?lo:hi;
   V.push(round(v[0]*1e4),round(v[1]*1e4),round(v[2]*1e4),round(nx*k),round(ny*k),round(nz*k),round((tint>>16)*l),round((tint>>8&255)*l),round((tint&255)*l))
 }
 I.push(id,id+1,id+2,id,id+2,id+3)
}
function block(x,y,z,w,h,d,tint,scale){
 let a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,t=y+h;
 const A=[a,y,c],B=[b,y,c],C=[b,y,e],D=[a,y,e],E=[a,t,c],F=[b,t,c],G=[b,t,e],H=[a,t,e],s=scale||1;
 panel(B,A,E,F,tint,.72*s,s);panel(D,C,G,H,tint,.72*s,s);
 panel(A,D,H,E,tint,.73*s,.95*s);panel(C,B,F,G,tint,.73*s,.95*s);
 panel(E,H,G,F,tint,s,s);panel(A,B,C,D,tint,.55*s,.55*s)
}
function roundPost(x,z,N,steps){
 for(let i=0;i<N;i++){
   let a=2*PI*i/N,b=2*PI*(i+1)/N;
   function point(k,t){return [x+cos(t)*steps[k][1],steps[k][0],z+sin(t)*steps[k][1]]}
   for(let j=1;j<steps.length;j++)panel(point(j-1,b),point(j-1,a),point(j,a),point(j,b),steps[j][2],.79,1)
 }
}
const x=-1.246,z=2.55;
block(x,-.93,z,.69,.98,.829,sandstone);
block(x,.05,z,.73,.046,.88,marble);
block(x,.096,z,.854,.042,.952,sandstone);
block(x,.138,z,.877,.01,.98,marble);
block(x,.148,z,.856,.015,.969,sandstone);
block(x,.163,z,.89,.008,.99,marble);
for(let j=0;j<6;j++){
 const X=x+(j-2.5)*.145;
 block(X,.171,z,.1446,.005,.98,marble);
 block(X,.099,2.073,.022,.036,.015,marble)
}
for(let z0 of [2.135,2.52,2.947]){
 for(let x0 of [-1.57,-1.021]){
   roundPost(x0,z0,10,[[.176,.043],[.189,.043,marble],[.196,.038,sandstone],[.208,.034,marble],[.212,.035,bronze],[.216,.028,bronze],[.438,.024,red],[.447,.03,gold]]);
   block(x0,.447,z0,.082,.03,.084,oak);
   block(x0,.477,z0,.176,.018,.073,red,.73);
   block(x0,.495,z0,.074,.021,.177,oak);
   for(let k of [-1,1])block(x0+k*.052,.516,z0,.054,.022,.19,red,.67)
 }
 block(-1.293,.536,z0,.91,.023,.039,wood)
}
for(let X of [-1.563,-1.02]){
 block(X,.503,z,.048,.057,1.15,red,.67);
 block(X,.488,z,.062,.012,1.143,bronze,.71)
}
block(-1.28,.552,z,.988,.031,1.22,oak);
for(let i=0;i<24;i++)block(-1.28,.542,1.96+.051*i,.995,.027,.022,wood);
for(let k of [-1,1]){
 for(let j=0;j<5;j++){
   let d=.126*j,l=.126*(j+1),height=p=>.571+.31*Math.pow(1-p/.63,1.58);
   let a=-1.28+k*d,b=-1.28+k*l,A=height(d),B=height(l);
   if(k<0){let h=a;a=b;b=h;h=A;A=B;B=h}
   panel([a,A,3.195],[b,B,3.195],[b,B,1.905],[a,A,1.905],tile,.87,.91)
   panel([b,B,1.905],[a,A,1.905],[a,.568,1.905],[b,.568,1.905],oak,.92,.74);
   panel([a,A,3.195],[b,B,3.195],[b,.568,3.195],[a,.568,3.195],oak,.92,.74)
 }
 block(-1.28+k*.597,.554,z,.069,.018,1.31,bronze)
}
block(-1.28,.87,z,.036,.035,1.35,bronze);
block(-1.28,.567,z,1.26,.006,1.292,wood);
for(let Z of [2.01,2.801]){
 let X=-.894;
 roundPost(X,Z,9,[[.302,.003],[.346,.003,red],[.351,.01,gold],[.367,.021,bronze],[.377,.026,gold],[.393,.012,bronze],[.405,.004,gold],[.56,.002,wood]]);
}
root.LJVeranda={v:V,i:I}
})(window);
