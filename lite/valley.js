// The map uses the radius of the opening as one unit (307 m).
(function(root){
'use strict';
const {sin,cos,abs,hypot,min,max,round,floor,PI}=Math;
const gate=[-1.63,.046,-2.58,.84],vow=[2.92,1.3,2.54,.311],vowAngle=-2.27;
const sites=[
 ['回天廊','穿过倒悬的朱阁',-.34,.43,2.08,.161,-.041],
 ['悬霄宫','从两扇朱门之间飞过',-1.63,.502,-.82,0,.055],
 ['寂照台','向上拖动，望见云端造像',.135,1.51,.227,2.266,.238],
 ['云上天街','回看桥背与山河',-.58,1.46,-1.08,2.70,-.37],
 ['听风檐','从朱檐下远眺回天廊',-.886,.259,2.472,.277,.013]
];
const regions=[
 {mesh:root.LJNorth,model:[-1.63,0,-5.4,1]},
 {mesh:root.LJCity,model:[6,0,-.25,1]},
 {mesh:root.LJForest,model:[-6,0,.25,1]}
];
for(const region of regions){
 for(const pt of region.mesh.sites){
   const q=pt.slice();q[2]+=region.model[0];q[4]+=region.model[2];sites.push(q)
 }
}
const statues=[
 {model:vow,angle:vowAngle,r:1.03},
 {model:[1.49,1.58,4.67,.268],angle:-3.01,r:.954},
 {model:[4.75,1.47,1.28,.283],angle:-1.625,r:.74}
];
const skyRows=[];
for(let row=0;row<4;row++){
 const n=[10,13,16,18][row];
 for(let i=0;i<n;i++){
   const a=2*PI*(i+.17+.377*row)/n+.044*cos(i*8.37);
   const R=[10.64,10.43,8.21,3.94][row]+.67*sin(i*7.3);
   const h=[5.11,7.94,10.01,12.03][row]+.52*sin(i*3.32+row*5);
   const size=[.391,.301,.252,.195][row]*(1+.16*cos(i*13.52));
   skyRows.push({model:[R*sin(a),h,R*cos(a),size],angle:a+PI,k:(i+row)%3,row:row,col:(i*5+row*7)%3})
 }
}
function floorY(x,z){
 const t=max(0,min(1,(max(abs(x)-3.2,-z-2.93))/.84));
 return -.32+.39*t*t*(3-2*t)
}
const stone=[
 // x, z, radii, top elevation, seed
 [-1.54,-.028,.676,.52,-.047,6],[1.55,-.082,.68,.54,-.056,12],
 [-1.97,.083,.357,.31,.262,1],[1.97,-.29,.376,.295,.24,4],
 [-1.245,-.334,.283,.217,.017,15],[1.43,.209,.27,.213,-.104,9],
 [-1.63,-2.58,1.23,.655,.101,25],[-2.76,-2.78,.327,.375,.295,16],
 [-.63,-2.69,.335,.305,.235,5],[-2.92,-1.24,.456,.46,.82,20],
 [-2.61,-1.15,.21,.21,.389,13],[2.69,-1.6,.341,.494,.555,30],
 [-2.38,1.83,.516,.42,.47,31],[-2.045,1.6,.302,.255,.123,32]
];
function terrain(low){
 const I=[],V=[];let seed=57;
 const ran=()=>((seed=seed*16807%2147483647)/2147483647);
 function tri(a,b,c){
   const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
   const l=hypot(nx,ny,nz)||1;
   for(const p of [a,b,c]){
     I.push(V.length/9);
     V.push(round(p[0]*1e4),round(p[1]*1e4),round(p[2]*1e4),round(127*nx/l),round(127*ny/l),round(127*nz/l),p[3],p[4],p[5]);
   }
 }
 for(let k=0;k<stone.length;k++){
  const a=stone[k],s=a[5],nx=low?14:24,ny=low?5:8;
  let prev;
  for(let j=0;j<=ny;j++){
   let line=[],h=j/ny;
   for(let i=0;i<nx;i++){
    let t=i*2*PI/nx,b=t+.12*h*sin(s+t*5);
    let l=.068*sin(t*7+s)+.07*cos(t*4+s)+.091*ran();
    let r=h===0?0:(k===6?(.818+.195*h+l*(1.04+.44*h)):(.27+.74*Math.pow(h,.73)+.27*h*h+l));
    let y=a[4]-(1.64+a[4])*Math.pow(h,1.87)+(j<1?0:k===6&&j===1?.007:(ran()-.57)*.128+.086*sin(t*3+s)*(k===6?.2:1));
    let u=(j<3||j===2&&ran()>.5),shade=.88+.18*ran()+.09*sin(t*11+s);
    let rgb=u?[79,101,67]:[144,143,130];
    line.push([a[0]+a[2]*r*cos(b),y,a[1]+a[3]*r*sin(b),...rgb.map(v=>round(shade*v))])
   }
   if(prev)for(let i=0;i<nx;i++){
    const q=(i+1)%nx;
    tri(prev[i],line[q],line[i]);if(j>1)tri(prev[i],prev[q],line[q])
   }
   prev=line
  }
 }
 return {v:V,i:I}
}
// Conservative triangle bounds share a grid with the camera sweeps.
function obstacles(mesh){
 const cells=new Set(),step=26;
 const addr=(x,y,z)=>x*65536+y*256+z;
 function fill(a,b,c,d,e,f){
   for(let x=floor(a*step);x<=floor(d*step);x++)for(let y=floor(b*step);y<=floor(e*step);y++)
     for(let z=floor(c*step);z<=floor(f*step);z++)cells.add(addr(x,y,z))
 }
 let v=mesh.v,ids=mesh.i;
 for(let i=0;i<ids.length;i+=3){
   const a=9*ids[i],b=9*ids[i+1],c=9*ids[i+2];
   fill(min(v[a],v[b],v[c])/1e4,min(v[a+1],v[b+1],v[c+1])/1e4,min(v[a+2],v[b+2],v[c+2])/1e4,
        max(v[a],v[b],v[c])/1e4,max(v[a+1],v[b+1],v[c+1])/1e4,max(v[a+2],v[b+2],v[c+2])/1e4)
 }
 // No shared solid across the central door.
 const boxes=[[-1,0,-.313,1,.195,.313],[-.97,.19,-.24,-.105,1.02,.24],[.105,.19,-.24,.97,1.02,.24],[-.98,1.02,-.25,.98,1.51,.25]];
 return function hit(x,y,z,r){
   if(x<-.63+r&&x> -1.95-r&&z>1.86-r&&z<3.25+r){
    if(y>.427-r&&y<.917+r)return true;
    if(x<-.793+r&&x> -1.704-r&&y<.179+r&&z>2.024-r&&z<3.06+r)return true;
    if((abs(x+1.021)<.091+r||abs(x+1.57)<.091+r)&&(abs(z-2.135)<.072+r||abs(z-2.52)<.072+r||abs(z-2.947)<.072+r)&&y<.45+r)return true;
    if(abs(x+.894)<.027+r&&y>.301-r&&y<.55+r&&(abs(z-2.01)<.028+r||abs(z-2.801)<.028+r))return true
   }
   if(abs(z)<.39&&abs(x)<2.08&&y<1.39){
    for(let i=floor((x-r)*step);i<=floor((x+r)*step);i++)for(let j=floor((y-r)*step);j<=floor((y+r)*step);j++)
      for(let k=floor((z-r)*step);k<=floor((z+r)*step);k++)if(cells.has(addr(i,j,k)))return true
   }
   if(abs(z-gate[2])<.42){
    const X=(x-gate[0])/gate[3],Y=(y-gate[1])/gate[3],Z=(z-gate[2])/gate[3],R=r/gate[3];
    for(let i=0;i<boxes.length;i++){
     const b=boxes[i];
     if(X>b[0]-R&&X<b[3]+R&&Y>b[1]-R&&Y<b[4]+R&&Z>b[2]-R&&Z<b[5]+R)return true
    }
   }
   for(const a of statues){
    const m=a.model;
    if(y>m[1]-.11-r&&y<m[1]+m[3]*7+r&&hypot(x-m[0],z-m[2])<a.r+r)return true
   }
   for(const a of regions){
    const dx=x-a.model[0],dz=z-a.model[2];
    if(abs(dx)<2.25&&abs(dz)<2.25&&a.mesh.hit(dx,y,dz,r))return true
   }
   if(y<.96)for(let j=0;j<stone.length;j++){
    const a=stone[j]; if(y>a[4]+r+.09)continue;
    const b=(x-a[0])/(a[2]+r),c=(z-a[1])/(a[3]+r);
    if(b*b+c*c<1.22+.87*max(0,a[4]-y))return true
   }
   return false
 }
}
function banks(){
 let seed=210;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647),out=[];
 function add(x,y,z,w,h,o){
  out.push({x:x,y:y,z:z,w:w,h:h,a:o,b:floor(rand()*4),phase:rand()*6.28})
 }
 for(let a of stone){
  add(a[0],a[4]-.195,a[1]+.36,1.58,.43,.72);
  add(a[0],a[4]-.484,a[1]-.33,2.38,.68,.98)
 }
 for(let i=0;i<59;i++){
   let a=2*PI*i*.382,r=1+rand()*4.3;if(sin(a)<.23&&abs(r*cos(a))<2.15)continue;
   add(r*cos(a),-.67-rand()*.45,r*sin(a),2.1+rand()*2,.62+rand()*.63,.92)
 }
 for(let i=0;i<25;i++){
   let a=2*PI*i/25;if(sin(a)<-.72)continue;
   add(6.29*cos(a),-.42+.18*sin(7*a),6.29*sin(a),4.2,1.4,.76)
 }
 for(let i=0;i<9;i++){
   const a=PI*2*i/9;
   add(vow[0]+.88*cos(a),1.25+.078*sin(7*a),vow[2]+.77*sin(a),2.39,.9,.92)
 }
 add(2.24,1.27,1.72,2.82,.82,.9);add(1.92,1.52,2.27,2.62,.46,.3);add(-1.35,.31,-2.41,1.59,.27,.34);
 add(-1.18,-.233,-1.88,2.28,.548,.86);add(-.55,-.39,-2.18,1.94,.61,.78);add(-1.53,-.061,-1.86,2.09,.37,.64);
 add(1.37,.074,.218,1.65,.272,.36);add(-1.16,.054,.099,1.18,.22,.34);
 for(const q of out)if(q.y>=1.13)q.altar=true;
 for(const b of statues.slice(1)){
   const m=b.model;
   for(let i=0;i<8;i++){
     const a=i*PI/4;
     add(m[0]+.73*sin(a),m[1]-.05+.12*cos(a*7),m[2]+.73*cos(a),2.23,.71,.93);out[out.length-1].altar=true
   }
 }
 for(const a of regions){
   const m=a.model;
   for(let i=0;i<24;i++){
    const u=PI*i/12,r=1.57+.47*rand();
    add(m[0]+r*sin(u),-.24-.14*rand(),m[2]+r*cos(u),1.54+rand(),.62+rand()*.27,.95);
    if(i%4===0)add(m[0]+1.71*sin(u),.13+.32*rand(),m[2]+1.71*cos(u),2.54,.41,.31)
   }
 }
 for(const a of skyRows){
  const m=a.model;
  const w=rand(),z=rand();
  add(m[0]+.26*sin(a.angle),m[1]-.12,m[2]+.21*cos(a.angle),m[3]*(15+21*w),m[3]*(3.2+z*2.1),.41+w*.24);out[out.length-1].sky=true
 }
 for(let i=0;i<45;i++){
  const a=i*2.401,r=2.1+rand()*7;
  add(r*cos(a),-.7-.33*rand(),r*sin(a),2.53+rand()*3,1.02+rand()*.52,.96)
 }
 add(-2.16,.16,-5.11,1.23,.32,.63);add(-.63,.231,-5.56,1.26,.29,.54);
 return out
}
root.LJValley={regions:regions,statues:statues,skyRows:skyRows,floorY:floorY,stone:stone,sites:sites,gate:gate,vow:vow,angle:vowAngle,rocks:terrain(false),coarse:terrain(true),banks:banks(),hit:obstacles(root.LJArch)};
})(window);
