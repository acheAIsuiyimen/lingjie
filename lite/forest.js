// 千岁林 · 独立本地坐标，Y 向上，听雨汀正面朝向 +Z。与回天廊共用顶点格式。
(function(root){
'use strict';
const {cos,sin,abs,pow,sqrt,hypot,max,min,round,floor,PI}=Math, TAU=2*PI;
const water=0x2f7990, bark=0x754729, wood=0x9a4c2a, cedar=0x562f25, gold=0xeebb57,
  lantern=0xffdb79, verm=0xbf3622, dark=0x323635, roof=0x415653, stone=0x86928b, moss=0x6e904c;
const trees=[], bins=new Map();
const plus=(p,q,k=1)=>[p[0]+k*q[0],p[1]+k*q[1],p[2]+k*q[2]];
const norm=p=>{let r=hypot(...p)||1;return p.map(x=>x/r)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
const idx=x=>floor(7*x);
function addBody(x0,x1,z0,z1,body){
 for(let i=idx(x0);i<=idx(x1);i++)for(let j=idx(z0);j<=idx(z1);j++){
   let k=i*64+j, bin=bins.get(k); if(!bin){bin=[];bins.set(k,bin)}
   bin.push(body);
 }
}
function solid(p,a,b,c,box=false){
 const [x,y,z]=p; addBody(x-a,x+a,z-c,z+c,[box?1:0,x,y,z,a,b,c]);
}
function limb(p,q){
 const [x,y,z,r]=p,[u,v,w,s]=q,h=max(r,s),a=u-x,b=v-y,c=w-z;
 addBody(min(x,u)-h,max(x,u)+h,min(z,w)-h,max(z,w)+h,[2,x,y,z,a,b,c,r,s-r,1/(a*a+b*b+c*c||1)]);
}
function hit(x,y,z,r=.036){
 if(abs(x)>1.95||abs(z)>1.95||y>2.2)return false;
 if(y<r&&x*x+z*z<2.95)return true;
 for(let i=idx(x-r);i<=idx(x+r);i++)for(let j=idx(z-r);j<=idx(z+r);j++){
   const bin=bins.get(i*64+j); if(!bin)continue;
   for(let k=0;k<bin.length;k++){
    const q=bin[k],a=x-q[1],b=y-q[2],c=z-q[3];
    if(q[0]===2){
      const t=max(0,min(1,(a*q[4]+b*q[5]+c*q[6])*q[9]));
      if((a-q[4]*t)**2+(b-q[5]*t)**2+(c-q[6]*t)**2<(r+q[7]+q[8]*t)**2)return true;
    }else if(abs(a)<q[4]+r&&abs(b)<q[5]+r&&abs(c)<q[6]+r){
      if(q[0]===1||(a/(q[4]+r))**2+(b/(q[5]+r))**2+(c/(q[6]+r))**2<1)return true;
    }
   }
 }
 return false;
}
function build(low){
 const v=[],i=[];
 let seed=392729;
 const rng=()=>((seed=seed*16807%2147483647)/2147483647);
 function vertex(p,n,c,k=1){
   v.push(round(p[0]*1e4),round(p[1]*1e4),round(p[2]*1e4),
    round(n[0]*127),round(n[1]*127),round(n[2]*127),
    min(255,round((c>>16)*k)),min(255,round((c>>8&255)*k)),min(255,round((c&255)*k)));
   return v.length/9-1;
 }
 function face(a,b,c,d,col,k=1){
   const u=norm(cross(plus(b,a,-1),plus(c,a,-1))),j=vertex(a,u,col,k);
   vertex(b,u,col,k);vertex(c,u,col,k);i.push(j,j+1,j+2);
   if(d){vertex(d,u,col,k);i.push(j,j+2,j+3)}
 }
 function join(last,next,n){
   for(let k=0;k<n;k++){
     const j=(k+1)%n;
     i.push(last+k,last+j,next+j,last+k,next+j,next+k);
   }
 }
 // Parallel transported rings keep the wood grain continuous around curved branches.
 function tube(path,rings,n,col,flute=0,collision=false){
   let u=null,prev=null;
   const ridges=col===bark&&n>=8&&path[0][3]>.07&&(!low||n>=14)?Array.from({length:n>=14?6:2},()=>[]):[];
   for(let k=0;k<path.length-1;k++){
     const a=path[max(k-1,0)],b=path[k],c=path[k+1],d=path[min(k+2,path.length-1)];
     for(let s=0;s<=rings;s++){
       if(s===rings&&k!==path.length-2)continue;
       const t=s/rings,T=t*t;
       const p=b.map((x,j)=>x+.5*t*(c[j]-a[j]+t*(2*a[j]-5*x+4*c[j]-d[j]+t*(-a[j]+3*x-3*c[j]+d[j]))));
       const w=norm([0,1,2].map(j=>c[j]-a[j]+2*t*(2*a[j]-5*b[j]+4*c[j]-d[j])+3*T*(-a[j]+3*b[j]-3*c[j]+d[j])));
       if(!u)u=abs(w[0])<.8?[1,0,0]:[0,0,1];
       const h=norm(cross(w,u));u=norm(cross(h,w));
       const start=v.length/9,ph=(k+t)*.42;
       if(ridges.length&&(s===0||k===path.length-2&&s===rings))ridges.forEach(function(row,j){
          const a=j*TAU/ridges.length+ph*.62;
          const d=plus(u.map(x=>cos(a)*x),h,sin(a));
          row.push([...plus(p,d,p[3]*.95),p[3]*(.105+.043*cos(j*3.3+ph))]);
       });
       for(let j=0;j<n;j++){
         const ang=TAU*j/n+.2*ph,ridge=sin(j*2.8+ph)*flute;
         const N=plus(u.map(x=>cos(ang)*x),h,sin(ang));
         const top=flute>0&&N[1]>.67,co=top?0x4a6236:col;
         vertex(plus(p,N,p[3]*(1+ridge*.12)),N,co,(.92+.08*N[1]+ridge*.42)*(flute?1+.07*cos(ang*3+ph):1.08));
       }
       if(prev){
         join(start-n,start,n);
         if(collision&&!low)limb(prev,p);
       }
       prev=p;
     }
   }
   ridges.forEach((row,j)=>tube(row,2,low?3:4,j%3===0?0x98723a:0x654026,.43));
 }
 function stick(a,b,r,c,n=low?3:5,collide=false){
   tube([[...a,r],[...b,r]],1,n,c,0,collide);
 }
 function blob(p,a,b,c,col,n=low?6:9,m=low?3:5,bump=.1,collide=true,foliage=false){
   const phase=p[0]*122+p[2]*14+p[1]*35;
   let last;
   for(let j=0;j<=m;j++){
     const t=j/m,lat=PI*(t-.5),base=v.length/9;
     for(let k=0;k<n;k++){
       const w=TAU*k/n+.24*j;
       const x=cos(w)*cos(lat),z=sin(w)*cos(lat),y=sin(lat);
       const f=1+bump*(sin(k*21+phase)*.57+cos(k*7.4+phase+2*j)*.43)*cos(lat);
       const pt=plus(p,[x*a*f,y*b*f,z*c*f]);
       const N=norm([x/a,y/b,z/c]);
       vertex(pt,N,col,(foliage?.8+.43*y:.93+.14*y)+.42*(f-1));
     }
     if(j>0)for(let k=0;k<n;k++){
       let e=(k+1)%n;
       if(j>1)i.push(last+k,base+k,last+e);
       if(j<m)i.push(base+e,last+e,base+k);
     }
     last=base;
   }
   if(!low&&collide)solid(p,a*(1+.3*bump),b,c*(1+.3*bump));
 }
 function box(p,x,y,z,c,collide=false){
   let q=[];for(let j=0;j<8;j++)q.push(plus(p,[(j&1)?x:-x,(j&2)?y:-y,(j&4)?z:-z]));
   for(let a of [[0,2,3,1],[1,3,7,5],[4,5,7,6],[4,6,2,0],[2,6,7,3],[0,1,5,4]])
     face(q[a[0]],q[a[1]],q[a[2]],q[a[3]],c);
   if(!low&&collide)solid(p,x,y,z,true);
 }
 function droop(x,y,z,len,width=.0035){
   const wave=sin(x*60+z*8),end=z+.02*wave;
   tube([[x,y,z,width*1.6],[x+.012*wave,y-len*.34,z+.016,width],[x-.016,y-len*.74,end,width*.72],[x-.005,y-len,end,width*.32]],low?1:2,3,0x758530);
   if(!low)for(let j=1;j<=4;j++){
     let p=[x-.016,y-len*(.56+.1*j),end],w=(j%2?1:-1)*.022;
     face(p,plus(p,[w,-.01,.008]),plus(p,[w*.8,-.029,.01]),null,j%2?0xc2b637:0x7caa3d);
   }
 }
 function light(x,y,z,s=1){
   blob([x,y,z],.011*s,.016*s,.011*s,lantern,low?4:6,low?2:3,0,false);
   if(!low){stick([x,y-.015*s,z],[x,y-.037*s,z],.0025*s,verm,4);stick([x,y+.013*s,z],[x,y+.02*s,z],.007*s,wood,5)}
 }
 // Water meets an irregular rising rim. Below the shore the rock tapers into cloud.
 const nh=low?36:60;
 let prev,shore=[];
 for(let j=0;j<nh;j++){
   const w=j*TAU/nh,h=.7+.24*sin(5*w)+.18*sin(11*w)+.24*cos(14*w);
   const r=1.29+.11*cos(8*w)+.07*sin(17*w);
   const p=[cos(w)*r, (.03+h*.08)*(sin(w)>.76?.23:1), sin(w)*r];
   shore.push(p);
 }
 const center=vertex([0,0,0],[0,1,0],water);
 for(let j=0;j<nh;j++){
   let p=shore[j];vertex([p[0],0,p[2]],[0,1,0],water);i.push(center,center+1+(j+1)%nh,center+1+j);
 }
 for(let [radius,y,f,col,lift] of [[.84,-.07,0,0x59857e,.62],[.94,0,.025,stone,.77],[1,0,1,moss,1.04],[1.13,.02,1.7,0x5b7236,.9],[1.2,-.09,.35,0x505957,.54],[1.02,-.39,.1,0x475054,.28],[.52,-.64,-.7,0x364249,-.8],[0,-.75,0,0x33404b,-1]]){
   let s=v.length/9;
   for(let j=0;j<nh;j++){
     const p=shore[j],w=j*TAU/nh,normal=norm([cos(w)*(radius<1?-1:1),lift*1.3,sin(w)*(radius<1?-1:1)]);
     const pos=[p[0]*radius,p[1]*f+y,p[2]*radius];
     vertex(pos,normal,col,.84+.18*sin(31*w));
     if(!low&&radius===1.13){
       for(let k=0;k<(p[2]>1.01&&abs(p[0])<.85?0:6);k++){
        let r=1.02+rng()*.144,t=(r-1)/.13;
        trees.push([p[0]*r+.102*rng()-.051,p[1]*(1+.7*t)+t*.02-.025,p[2]*r+.1*rng()-.05,.05+.19*rng(),1.12]);
       }
       solid([pos[0],-.19,pos[2]],.245,pos[1]+.21,.245);
     }
   }
   if(prev)join(s,prev,nh);prev=s;
 }
 for(let j=0;j<18;j++){
   let w=TAU*j/18,x=1.44*cos(w),z=1.44*sin(w),h=.13+.46*(.5-.5*sin(w))*(.78+.28*cos(7*w));
   let a=.17+.09*cos(3*w);
   if(z>.85&&x>-.65)continue;
   blob([x,-.05,z],a,h,.205,0x3c5148,low?7:9,low?5:6,.31);
   if(!low)for(let k=0;k<13;k++){
     let u=.85*sin(k*7.3),w=.73*cos(k*6.7);
     trees.push([x+a*u,h*sqrt(max(.03,1-u*u-w*w))-.068,z+.2*w,.094+.12*abs(sin(j*12+k*7)),1.25]);
   }
 }
 const branch=(p,n=8,d=3)=>tube(p,low?max(1,d-1):d,low?max(5,n-3):n,bark,.97,true);
 // The heartwood flares into buttresses at the lake and divides well below the crown.
 branch([[.015,-.18,-.09,.294],[0,.105,-.12,.23],[-.05,.36,-.14,.173],[-.052,.56,-.097,.16],
  [.02,.78,-.117,.128],[.033,.984,-.21,.101],[-.064,1.213,-.199,.075],[-.04,1.46,-.182,.05],[.06,1.66,-.11,.015]],20,4);
 for(let j=0;j<11;j++){
   const w=j*TAU/11-.17,u=cos(w),v=sin(w),length=.73+.2*sin(j*9.2);
   if(u<-.5&&v>-.8)continue;
   branch([[-.018,.52+.14*cos(3*w),-.12,.089],[.15*u,.278,-.12+.155*v,.091],[.31*u,.16,-.12+.32*v,.075],[length*.82*u,.052+.05*cos(j*7.4),-.12+length*.76*v,.048],[length*u,-.069,-.12+length*v,.02]],8,3);
 }
 // Triad of crossing roots leaves a navigable passage through the tree, open along −Z.
 for(let j=0;j<3;j++){
   let z=.38-.41*j,h=.46+.052*j;
   branch([[-1.135,-.085,z-.12,.058],[-.969,.099,z-.06,.098],[-.877,.31,z,.073],
     [-.61,h,z+.032,.06],[-.33,h-.104,z-.038,.085],[-.142,.19,-.08+z*.62,.112],[-.023,.26,-.105,.103]],11,3);
   branch([[-.6,h,z+.023,.055],[-.445,h+.084,z*.7,.057],[-.27,h+.132,z*.26,.064],[-.043,h+.171,-.112,.078]],7,3);
   for(let s=0;s<(low?4:8);s++)droop(-.61+.204*cos(s*3.05),h-.033-.06*abs(cos(s*3.05)),z+.05-.02*s,.065+.116*abs(cos(s+j)));
   light(-.749,h-.161,z+.07,1.18);stick([-.749,h-.043,z+.07],[-.749,h-.14,z+.07],.0026,gold,3);
   for(let s=0;s<3;s++)blob([-.914-.024*s,.03,z+.04*s],.112,.041,.084,[moss,stone,0x768a63][s],6,3,.22);
 }
 // Overlapping flattened crowns. At distance only the largest forms remain.
 function crown(x,y,z,a,n){
   const greens=[0x3f6936,0x415938,0x42643a,0x486c38,0x7b813b,0x4a7238];
   const hue=greens[n%greens.length],ph=n*7.17;
   blob([x,y,z],a*.89,.31*a,.74*a,hue,low?7:8,low?3:4,.27,true,true);
   for(let j=0;j<(low?2:5);j++){
     let w=ph+j*2.41,b=a*(.23+.13*cos(3*w)+.085),dx=a*.64*cos(w),dz=a*.58*sin(w),dy=a*(.116*cos(j*7.7+ph)+.058);
     let col=greens[(n+1+j)%greens.length];
     blob([x+dx,y+dy,z+dz],b*.76,.35*b,.76*b,col,5,3,.29,true,true);
   }
   if(!low)for(let j=0;j<45;j++){
     let w=ph+j*2.39996,t=sqrt((j+.5)/45),dy=a*(.356*sqrt(1-t*t)-.045+.1*cos(j*5.45+ph));
     if(j%5===0||j%7===0)dy=-dy*.98;
     trees.push([x+a*t*cos(w),y+dy,z+.89*a*t*sin(w),a*(.55+.278*abs(sin(j*6.8))),.72]);
   }
   if(n%3!==0)for(let j=0;j<(low?2:6);j++){
    let w=ph+j*1.9;
    droop(x+a*.72*cos(w),y,z+a*.69*sin(w),.132+.312*abs(sin(4*w)),.0028);
   }
 }
 for(let j=0;j<15;j++){
   let w=j*2.41-.84,dx=cos(w),dz=sin(w),h=.48+j*.058,x=-.011,z=-.147;
   let a=.95-.026*j+.13*cos(j*7), yy=h+.31+.072*sin(3*w);
   const P=(r,h,s,f=0)=>[x+dx*r-dz*f,h,z+dz*r+dx*f,s];
   branch([P(0,h,.085),P(.25*a,h+.145,.071,.09),P(.53*a,h+.201,.048,.06),
      P(.81*a,yy-.046,.029,-.024),P(a,yy,.005)],9,3);
   const tip=P(a,yy,.01);
   crown(tip[0],tip[1],tip[2],.258+.065*cos(5*w),j);
   for(let k of [-1,1]){
     let p=P(.69*a,yy+.156*k,.006,.21*k);
     branch([P(.49*a,h+.19,.033,.06),P(.6*a,yy+.078*k,.023,.12*k),p],6,2);
     blob(p,.093,.039,.084,k<0?0x37532b:0x365622,5,3,.19,true,true);
     if(!low)for(let q=0;q<8;q++){
       let a=q*2.41;trees.push([p[0]+.061*sin(a),p[1]+.022*cos(q*7.4),p[2]+.061*cos(a),.157,.66]);
     }
   }
 }
 crown(.036,1.674,-.139,.325,10);
 // The inn rises from a pair of joined boughs. A causeway winds around the bole.
 branch([[.035,.15,-.103,.105],[.247,.271,-.045,.089],[.415,.302,.057,.072],[.561,.413,.135,.06],[.734,.437,.172,.021]],10);
 branch([[.424,.307,.054,.053],[.524,.347,-.117,.035],[.641,.437,-.127,.021]],8);
 branch([[.713,-.055,-.29,.072],[.671,.136,-.185,.079],[.563,.31,-.07,.059],[.58,.439,.084,.055]],9);
 function walk(samples,w,rail){
   let last;
   for(let j=0;j<samples.length;j++){
     let p=samples[j],a=samples[max(0,j-1)],b=samples[min(samples.length-1,j+1)];
     let dx=b[0]-a[0],dz=b[2]-a[2],l=hypot(dx,dz);
     const edge=[dz/l*w,0,-dx/l*w],L=plus(p,edge),R=plus(p,edge,-1),D=[0,-.016,0];
     if(last){
       let [A,B]=last;
       face(A,B,R,L,j%2?0xc98449:0xa05e39);
       face(plus(A,D),plus(L,D),plus(R,D),plus(B,D),cedar);
       face(A,L,plus(L,D),plus(A,D),wood);face(R,B,plus(B,D),plus(R,D),wood);
       if(!low)limb([...mix(A,B,.5),w*.85],[...p,w*.85]);
       if(rail)for(let [u,v] of [[A,L],[B,R]]){
         stick(plus(u,[0,.031,0]),plus(v,[0,.031,0]),.0038,verm,4,true);
         if(!low)stick(plus(u,[0,.014,0]),plus(v,[0,.014,0]),.0023,cedar,3);
       }
     }
     if(rail&&j%2===0)for(let a of [L,R]){
       stick(plus(a,D),plus(a,[0,.041,0]),.0055,wood,4);
       if(j%6===0)light(a[0],a[1]+.049,a[2],.66);
     }
     if(j%4===0){
       if(rail)stick(plus(p,D),[p[0]*.24,p[1]-.125,p[2]*.24-.09],.014,cedar,5,true);
       else stick(plus(p,D),plus(p,[0,-.132,0]),.011,cedar,5,true);
     }
     last=[L,R];
   }
 }
 let spiral=[];
 for(let j=0;j<=42;j++){
   const t=j/42,w=t*TAU*1.13-.51,r=.434-.017*t+.062*cos(w*3);
   spiral.push([r*cos(w),.148+.295*t,-.116+r*sin(w)]);
 }
 walk(spiral,.035,true);
 function hall(x,y,z,s){
   const at=(a,b,c)=>[x+a*s,y+b*s,z+c*s],W=(a,b,c,d,e,f,col,h)=>box(at(a,b,c),s*d,s*e,s*f,col,h);
   W(0,-.012,0,.223,.012,.156,cedar,true);
   W(0,-.002,0,.219,.005,.153,wood);
   W(0,-.031,0,.184,.009,.141,gold);
   W(0,.069,-.017,.151,.07,.097,verm,true);
   for(let side of [-1,1]){
     W(side*.154,.07,-.01,.004,.046,.074,lantern);
     for(let a of [-1,0,1])W(side*.16,.07,a*.046-.011,.003,.046,.004,cedar);
     for(let j=-2;j<=2;j++){
       let a=j*.087,b=side*.112;W(a,.073,b,.008,.077,.008,verm);
       W(a,.012,b,.013,.015,.013,stone);W(a,.131,b,.015,.01,.015,gold);
     }
     for(let a of [-1,1]){
       stick(at(side*.191,0,.126*a),at(side*.13,-.104,.063*a),s*.009,cedar,5);
       light(...at(.173*side,.096,.156*a),s*1.34);
       stick(at(.173*side,.113,.156*a),at(.173*side,.162,.156*a),s*.0025,gold,3);
     }
   }
   for(let j=-1;j<=1;j++){
     W(j*.102,.066,.084,.04,.051,.005,j?lantern:cedar);
     for(let a of [-1,0,1])W(j*.102+a*.02,.066,.09,.002,.051,.003,wood);
   }
   W(0,.089,.092,.148,.003,.003,wood);
   for(let k of [-1,1]){
    W(.185*k,.068,.002,.003,.003,.123,verm);
    W(.185*k,.117,.002,.003,.003,.123,gold);
    W(.18*k,-.023,0,.019,.012,.143,cedar);
   }
   W(0,-.063,.021,.181,.022,.035,cedar);
   W(0,-.079,.021,.147,.007,.039,wood);
   W(0,-.058,0,.13,.033,.105,cedar);
   for(let k of [-1,1])for(let a of [-1,1])stick(at(.145*k,-.019,.092*a),at(.025*k,-.125,.058*a),.014*s,wood,6);
   W(0,.119,0,.197,.006,.127,cedar);
   W(0,.135,0,.206,.007,.132,verm);
   W(0,.145,0,.218,.003,.147,gold);
   function tiled(t,d,breadth,depth){
     const n=low?6:10;
     for(let side=0;side<4;side++){
       function tile(u,l){
         let q=abs(u),h=1-l;
         const a=breadth*h+.089*l,d=depth*h;
         let e=.042*h*h*pow(q,3)+.022*l*pow(q,5);
         let X=u*a,Z=d;
         if(side%2){X=a;Z=u*d}
         let sign=side>1?-1:1;
         return at(X*sign,t+b*l*(.48+.52*l)+e,Z*sign);
       }
       let b=d;
       for(let j=0;j<n;j++){
         let u=-1+2*j/n,w=u+2/n;
         const m=low?2:4;
         for(let k=0;k<m;k++){
           let a=tile(u,k/m),c=tile(w,k/m),D=tile(w,(k+1)/m),e=tile(u,(k+1)/m);
           if(side%2)face(c,a,e,D,roof);else face(a,c,D,e,roof);
           if(k===0){
             stick(a,c,.004*s,gold,4);
             face(a,plus(a,[0,-.009*s,0]),plus(c,[0,-.009*s,0]),c,verm);
           }
           if(j===0||(!low&&j%2===0))stick(a,e,(j===0?.005:.002)*s,j===0?gold:dark,4);
         }
       }
       let top=tile(-1,0);stick(top,plus(top,[(top[0]-x)*.07,.026*s,(top[2]-z)*.07]),.005*s,gold,5);
     }
     stick(at(-.105,t+d+.023,0),at(.105,t+d+.023,0),s*.006,gold,6);
     if(!low)solid(at(0,t+.026,0),breadth*s,.035*s,depth*s,true);
   }
   tiled(.151,.103,.245,.181);
   W(0,.242,0,.113,.02,.076,cedar);
   W(0,.254,0,.125,.003,.082,gold);
   if(!low)for(let k of [-1,1])for(let j=-4;j<=4;j++){
     W(j*.024,.244,k*.077,.007,.006,.002,lantern);
     W(j*.046,.133,k*.143,.006,.006,.016,cedar);
   }
   tiled(.252,.074,.16,.098);
   for(let j=-3;j<=3;j++)for(let b of [-1,1]){
      W(j*.068,.021,b*.147,.004,.021,.004,verm);
      if(j===0)W(0,.036,b*.147,.21,.004,.004,verm);
   }
 }
 hall(.581,.443,.073,1.07);
 // Hearing-rain quay and short lower pier.
 let pier=[];
 for(let j=0;j<=18;j++)pier.push([-.264+.012*sin(j*.27),.025+.001*j,1.318-.028*j]);
 walk(pier,.064,false);
 for(let j=0;j<4;j++)for(let k of [-1,1]){
   let a=pier[j*6];stick([a[0]+.071*k,-.023,a[2]],[a[0]+.071*k,.086,a[2]],.008,wood,5,true);
   light(a[0]+.071*k,.099,a[2],.9);
 }
 // A gold leaf floats at a slant, its spine tracing the soft current.
 for(let j=0;j<29;j++){
   let w=j*2.4,r=.217+.163*sin(j*7.32),a=.596+r*cos(w),z=.701+.8*r*sin(w);
   blob([a,-.007,z],.04,.013,.033,j%3?0x789135:gold,low?5:7,low?2:3,.14,false);
   if(j%4===0){
     for(let q=0;q<(low?5:8);q++){
       let u=TAU*q/(low?5:8),d=.023+.006*cos(q*3.41),h=.026+.009*sin(q*3.74);
       const P=(w,r,t)=>[a+r*cos(w),t,z+r*sin(w)];
       const base=P(u,.003,.004),left=P(u-.49,.017,h*.57),right=P(u+.49,.017,h*.57),tip=P(u,d,h);
       face(base,left,tip,null,0xffc699);
       face(base,tip,right,null,0xffefba);
     }
     blob([a,.014,z],.007,.009,.007,lantern,5,3,0,false);
   }
 }
 function blade(t,f){
   const curve=sin(PI*t),side=.085*f*curve,arc=.041*cos(PI*t)*curve;
   return [.561+.15*t+.68*side+arc,.009+.105*t*t+.026*curve*abs(f)+.018*curve*f,.829-.228*t+.47*side+arc*.45];
 }
 for(let k of [-1,1])for(let j=0;j<14;j++){
   let a=j/14,c=(j+1)/14;
   for(let s=0;s<3;s++){
     const l=k*s/3,r=k*(s+1)/3,col=[0xbd7226,0xe1a337,0xffcd61][s];
     const p=blade(a,l),q=blade(c,l),u=blade(c,r),w=blade(a,r);
     if(k>0)face(p,w,u,q,col);else face(w,p,q,u,col);
   }
   stick(blade(a,k),blade(c,k),.0013,0xffe996,3);
   if(k===1)stick(blade(a,0),blade(c,0),.0024,lantern,4);
   if(j%2===0&&j>0)for(let s=0;s<3;s++){
     let p=blade(a+s*.034,k*s/3),q=blade(a+(s+1)*.034,k*(s+1)/3);
     stick(p,q,.00094,0xffe996,3);
   }
   if(!low&&k===1&&j%3===1)solid(blade(a,0),.078*sin(PI*a),.039,.04);
 }
 return {v,i};
}
const model=build(false);model.low=build(true);
model.sites=[
 ['听雨汀','从木桩挑灯的浅汀望向神木',-.32,.425,1.83,.175,.021],
 ['盘根廊','穿过三道悬藤拱根',-.597,.156,1.012,.015,.066],
 ['照夜潭','贴着水面寻找金叶',.392,.171,.988,.61,-.117],
 ['守木庐','沿朱栏飞往枝头灯火',.979,.588,.744,-.576,.07],
 ['云根树冠','从树梢俯瞰整座林岛',-1.013,1.783,1.513,.55,-.331]
];
model.hit=hit;model.trees=trees;root.LJForest=model;
})(window);
