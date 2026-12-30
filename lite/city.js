// 照川城 · the main channel runs east, the vermilion bridge crosses it north–south.
// Geometry is built in local valley units. Both detail levels share the same moorings.
(function(root){
'use strict';
const {sin,cos,PI,pow,hypot,min,max,abs,round,floor}=Math;
const paper=0xf6e7cf,ivory=0xd6c7ae,blue=0x334656,jade=0x2c5c62,plum=0x532722,
      red=0xb4321e,verm=0xdf4928,oc=0x722f24,dark=0x2c2222,bronze=0xcf8746,
      gilt=0xf5c96b,stone=0xb7aba0,pine=0x274942,tea=0x667a44,marsh=0x46847a,
      lamp=0xffbf55,amber=0xff8338,glow=0xffdb8e,water=0x2f7990;
const tw=[-1,1],full=PI*2,trees=[];
function hash(i){let n=sin(i*37.343+16.41)*71534.19;return n-floor(n)}
const sites=[
 ['照水红桥','掠过水面，穿越桥洞',-.876,.115,-.005,PI/2+.006,.052],
 ['梨花灯坊','看纸灯映亮满树梨花',-.825,.193,.148,.727,.032],
 ['浮花水台','从水巷望向戏台月屏',.858,.162,-.179,-2.451,.04],
 ['百屋脊','俯瞰灰瓦和七层塔',-1.267,1.08,.445,1.034,-.256],
 ['望树街与东渡','沿渡口看帆船归来',1.682,.248,.222,-1.14,-.024]
];
function build(low){
 const v=[],i=[];
 function vert(p,n,c,s){
  v.push(round(p[0]*1e4),round(p[1]*1e4),round(p[2]*1e4),n[0],n[1],n[2],
   min(255,round((c>>16)*s)),min(255,round((c>>8&255)*s)),min(255,round((c&255)*s)))
 }
 function quad(a,b,c,d,col,lo,hi,side){
  const u=b[0]-a[0],w=b[1]-a[1],h=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2],
   X=w*z-h*y,Y=h*x-u*z,Z=u*y-w*x,len=hypot(X,Y,Z);
  if(len<1e-10)return;
  const inv=(side&&X*side[0]+Y*side[1]+Z*side[2]<0)?-1:1;
  const n=[round(127*inv*X/len),round(127*inv*Y/len),round(127*inv*Z/len)],k=v.length/9;
  lo=lo||1;hi=hi||lo;
  vert(a,n,col,lo);vert(b,n,col,lo);vert(c,n,col,hi);if(d)vert(d,n,col,hi);
  if(inv>0){i.push(k,k+1,k+2);if(d)i.push(k,k+2,k+3)}
  else{i.push(k,k+2,k+1);if(d)i.push(k,k+3,k+2)}
 }
 function box(x,y,z,w,h,d,col,omit,brightness){
  let a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,t=y+h,g=brightness||1;
  const A=[a,y,c],B=[b,y,c],C=[b,y,e],D=[a,y,e],E=[a,t,c],F=[b,t,c],G=[b,t,e],H=[a,t,e];
  quad(B,A,E,F,col,g*.76,g);quad(D,C,G,H,col,g*.76,g);
  quad(A,D,H,E,col,g*.75,g*.95);quad(C,B,F,G,col,g*.75,g*.95);
  if(!(omit&1))quad(E,H,G,F,col,g);
  if(!(omit&2))quad(A,B,C,D,col,g*.56)
 }
 function tube(x,z,st,N,phase){
  for(let j=0;j<N;j++){
   let a=full*j/N+(phase||0),b=a+full/N;
   const P=(s,t)=>[x+s[1]*cos(t),s[0],z+s[1]*sin(t)];
   for(let k=1;k<st.length;k++){
    const r=st[k-1],q=st[k];
    quad(P(r,b),P(r,a),P(q,a),q[1]?P(q,b):null,q[2],q[3]||.77,q[4]||1)
   }
  }
 }
 function lantern(x,y,z,r,lit){
  const a=lit?lamp:amber;
  if(low){
    tube(x,z,[[y-1.29*r,.13*r],[y-.734*r,.931*r,red],[y+.636*r,r,a,1,1.04],[y+1.12*r,.29*r,verm]],4,.17);
    return
  }
  tube(x,z,[[y-1.36*r,r*.38],[y-.94*r,r*.786,verm],[y-.734*r,r*.931,bronze],[y+.572*r,r,a,1,1.04],[y+.698*r,r*.912,gilt],[y+1.15*r,r*.41,red]],6,.1);
  box(x,y-2*r,z,.24*r,.78*r,.24*r,bronze,3)
 }
 // Four hipped planes and an upturned rolled fascia, with luminous ridge ends.
 function roof(x,y,z,W,D,H,tile,tier){
  const w=W*.5,d=D*.5,r=max(.09*w,w-.86*d),N=tier?(low?4:6):4,R=tier&&!low?2:1;
  const point=(u,s,f)=>[x+u*(r+(w-r)*f),y+H*(pow(1-f,1.58)+pow(abs(u),4)*(.091+.318*f)),z+s*d*f];
  const under=[x,y-H*.18,z];
  function edge(a,b){
    const g=tier?.088:.128;
    const aa=[a[0],a[1]-H*g,a[2]],bb=[b[0],b[1]-H*g,b[2]];
    quad(aa,bb,b,a,tier?bronze:oc,.72,1);
    quad(bb,aa,under,null,plum,.68,.39,[0,-1,0])
  }
  for(const s of tw){
   for(let j=0;j<N;j++){
    const a=j*2/N-1,b=a+2/N;
    for(let k=0;k<R;k++)quad(point(a,s,k/R),point(b,s,k/R),point(b,s,(k+1)/R),point(a,s,(k+1)/R),tile,.77,1.08,[0,1,0]);
    edge(point(s===1?a:b,s,1),point(s===1?b:a,s,1))
   }
   const mid=point(s,1,0),end=[x+s*w,y,z];
   for(const k of tw){
    const e=point(s,k,1);
    if(R===2){
     const h=point(s,k,.5),q=[x+s*(w+r)*.5,y+H*.292,z];
     quad(mid,h,q,null,tile,.86,1,[0,1,0]);quad(h,e,end,q,tile,.92,1.06,[0,1,0])
    }else quad(mid,e,end,null,tile,.83,1,[0,1,0]);
    edge(k===s?e:end,k===s?end:e)
   }
  }
  if(tier&&!low)for(let s of tw){
    // Narrow rows of roof tile caps echo the crown and sweep of the eaves.
    for(let j=-6;j<=6;j++){
      const a=j*.149,b=a+.029;
      for(let k=0;k<2;k++){
        const P=(u,t)=>{let q=point(u,s,t);q[1]+=H*.019;return q};
        quad(P(a,k/2),P(b,k/2),P(b,(k+1)/2),P(a,(k+1)/2),tile,1.19,1.32,[0,1,0])
      }
    }
  }
  if(tier||!low)box(x-r*.005,y+.974*H,z,r*2.29,.147*H,H*.17,tier?gilt:blue,2);
  if(tier&&!low)for(let s of tw)box(x+s*r*1.11,y+H*1.037,z,H*.17,H*.255,H*.195,bronze,2)
 }
 // Timber watch towers crown both banks. The street-facing openings are inset.
 function tower(x,y,z,w,n,k){
   const h=.37*w;
   box(x,y,z,w*.8,h*.48,w*.79,ivory,3);y+=h*.48;
   for(let j=0;j<n;j++){
    const u=w*(1-j*.073),H=h*(j?.89:1.14),shade=k?oc:plum;
    box(x,y,z,u*.65,H,u*.61,shade,3);
    for(let s of tw){
     const yy=y+H*.191,b=u*.307;
     quad([x-u*.275,yy,z+s*b],[x+u*.275,yy,z+s*b],[x+u*.275,yy+.409*H,z+s*b],[x-u*.275,yy+.409*H,z+s*b],j%2?lamp:amber,.94,.81,[0,0,s]);
     const a=u*.327;
     quad([x+s*a,yy,z-u*.256],[x+s*a,yy,z+u*.256],[x+s*a,yy+.409*H,z+u*.256],[x+s*a,yy+.409*H,z-u*.256],lamp,.87,.95,[s,0,0]);
     if(!low){
      for(let p=-2;p<=2;p++){
       const Z=z+p*u*.125;
       quad([x+s*(a+.001),y,Z-u*.018],[x+s*(a+.001),y,Z+u*.018],[x+s*(a+.001),y+H,Z+u*.018],[x+s*(a+.001),y+H,Z-u*.018],red,.92,.61,[s,0,0]);
       let X=x+p*u*.129;
       quad([X-u*.018,y,z+s*(b+.001)],[X+u*.018,y,z+s*(b+.001)],[X+u*.018,y+H,z+s*(b+.001)],[X-u*.018,y+H,z+s*(b+.001)],red,.97,.65,[0,0,s])
      }
     }
    }
    if(!low)box(x,y+H*.01,z,u*.717,H*.103,u*.682,bronze,1);
    roof(x,y+H*.962,z,u,u*.946,w*(j===n-1?.37:.213),k?jade:blue,1);
    y+=H+w*.113
   }
   const a=y+.20*w;
   tube(x,z,[[a,w*.041],[a+w*.152,w*.027,gilt],[a+w*.21,w*.059,bronze],[a+w*.257,w*.027,gilt],[a+w*.524,0,gilt]],low?4:7)
 }
 function house(x,y,z,w,d,h,k,face){
   const hall=k%4===0,mat=hall?red:(k%3?paper:stone),u=w*.86,dep=d*.79;
   box(x,y,z,u,h,dep,mat,3);
   const P=(t,q,p)=>[x+t*u,y+h*q,z+face*(dep*.5+p)];
   const band=(lo,hi,m,p)=>quad(P(-.501,lo,p),P(.501,lo,p),P(.501,hi,p),P(-.501,hi,p),m,.88,.59,[0,0,face]);
   band(.187,.826,hall?plum:oc,.00044);
   const bays=low?2:4;
   for(let j=0;j<bays;j++){
    let a=(j+.161)/bays-.5,b=(j+.831)/bays-.5;
    quad(P(a,.329,.00089),P(b,.329,.00089),P(b,.66,.00089),P(a,.66,.00089),(k+j)%4?lamp:dark,1.02,.75,[0,0,face])
   }
   if(!low){
     band(.757,.96,dark,.0012);band(.111,.204,bronze,.0013);
     for(let s of tw){
       const Q=(a,b)=>[x+u*s*.502,y+h*b,z+d*a];
       quad(Q(-.378,.75),Q(.378,.75),Q(.378,.93),Q(-.378,.93),oc,.89,.53,[s,0,0]);
       for(let t of tw){
          let k=.176*t;
          quad(Q(k-.093,.331),Q(k+.093,.331),Q(k+.093,.657),Q(k-.093,.657),plum,1,.79,[s,0,0])
       }
     }
     if(hall)box(x,y+h*.14,z+face*dep*.54,w*.924,.006,d*.27,oc,2);
     if(abs(z)<.57){
       for(let s of tw){
         const X=x+s*.463*u,Z=z+face*dep*.51;
         box(X,y,Z,.009,h*.934,.009,red,3);
         box(X,y,Z,.011,.015,.011,bronze,2)
       }
       for(let j=0;j<4;j++){
         const X=x+u*(j/4-.375);
         box(X,y+h*.33,z+face*(dep*.5+.0013),.003,h*.336,.002,oc,3)
       }
       band(.463,.504,oc,.0019)
     }
   }
   roof(x,y+h*.923,z,w,d,min(w,d)*.39,k%5?blue:jade,0)
 }
 // Grey cliff foundations, stone embankments, emerald channel.
 const bank=.328;
 const channel=1.69;
 quad([-channel,0,-bank],[-channel,0,bank],[channel,0,bank],[channel,0,-bank],water,1,1);
 for(let s of tw){
  const n=low?14:24;
  const profiles=[
    [bank,.039,1.69],[.539,.039,1.572],[.539,.073,1.572],[.814,.073,1.426],
    [.814,.127,1.426],[1.102,.127,1.19],[1.102,.176,1.19],[1.376,.176,.876],[1.529,.116,.59],[1.638,.022,.154]
  ];
  for(let j=1;j<profiles.length;j++){
   let [a,y,w]=profiles[j-1],[b,Y,W]=profiles[j];
   quad([-w,y,s*a],[w,y,s*a],[W,Y,s*b],[-W,Y,s*b],a===b?stone:j<4?ivory:tea,.82,1,[0,1,-s])
  }
  for(let j=0;j<n;j++){
   const x=(j/n-.5)*3.38;
   box(x+1.69/n,-.012,s*(bank+.025),3.38/n,.05,.051,stone,3,.84+.14*hash(j));
   box(x+1.69/n,.036,s*(bank+.021),3.38/n,.006,.058,paper,2);
   if(!low)box(x,-.004,s*(bank-.002),.018,.05,.019,ivory,2)
  }
  const contour=[];
  for(let t of tw){
   const f=t<0?profiles:profiles.slice().reverse();
   for(let Q of f)contour.push([t*Q[2],Q[1],s*Q[0]])
  }
  for(let j=1;j<contour.length;j++){
   const a=contour[j-1],b=contour[j],p=[a[0]*.794,-.74,a[2]*.794],q=[b[0]*.794,-.74,b[2]*.794];
   if(a[0]!==b[0]||a[2]!==b[2])quad(p,q,b,a,0x7f8881,.53,1.13,[a[0],0,a[2]])
  }
  const a=s*channel;
  quad([a*.794,-.74,-.26],[a*.794,-.74,.26],[a,0,bank],[a,0,-bank],0x79c2c7,.7,1.25,[s,0,0]);
  if(!low)for(let j=0;j<18;j++){
    const u=(j-9)*.031,b=u+.007+hash(j)*.013;
    quad([a*.803,-.677,u*.81],[a*.803,-.677,b*.81],[a+s*.0007,0,b],[a+s*.0007,0,u],paper,.55,.94,[s,0,0])
  }
 }

 // Arched timber bridge. Lower ribs and deck follow different curves.
 const rise=z=>.256-.216*pow(z/.361,2),rib=z=>.214*Math.sqrt(max(0,1-pow(z/.361,2)))-.014;
 const N=low?16:28;
 for(let j=0;j<=N;j++){
   const z=.722*(j/N-.5),y=rise(z),b=rib(z),q=z+.722/N,t=rise(q),e=rib(q);
   if(j<N){
     quad([-.068,y,z],[.068,y,z],[.068,t,q],[-.068,t,q],red,.85,1,[0,1,0]);
     quad([-.068,b,z],[.068,b,z],[.068,e,q],[-.068,e,q],plum,.96,.79,[0,-1,0]);
     for(let s of tw){
       const A=(x,h,d)=>[s*x,h,d];
       const band=(r,lo,hi,L,H,c)=>quad(A(r,lo,z),A(r,L,q),A(r,H,q),A(r,hi,z),c,.76,1.03,[s,0,0]);
       band(.068,b,y,e,t,red);
       band(.069,y-.009,y,t-.009,t,verm);
       band(.069,b,b+.004,e,e+.004,bronze);
       band(.066,y+.026,y+.033,t+.026,t+.033,verm);
       quad(A(.057,y+.033,z),A(.066,y+.033,z),A(.066,t+.033,q),A(.057,t+.033,q),gilt,.88,1,[0,1,0]);
       if(!low){
         band(.057,y+.026,y+.033,t+.026,t+.033,plum);
         band(.064,y+.011,y+.015,t+.011,t+.015,red)
       }
     }
   }
   if(j%2===0)for(let s of tw){
     box(s*.061,y-.008,z,.009,.051,.009,verm,2);
     if(!low)box(s*.061,y+.042,z,.011,.005,.011,gilt,2);
     if(j===N/2||j===0||j===N)lantern(s*.061,y+.06,z,.012,true)
   }
   if(!low&&j<N)box(0,y-.002,z,.108,.003,.003,bronze,2)
 }
 // Gilded sun plaque and hanging silk pendants on each bridge face.
 for(let s of tw){
   const Q=(a,r,x)=>[x*s,.229+cos(a)*r,r*sin(a)];
   const nd=low?10:18;
   for(let k=0;k<nd;k++){
      const a=full*k/nd,b=full*(k+1)/nd;
      quad(Q(a,.022,.071),Q(b,.022,.071),Q(b,.018,.071),Q(a,.018,.071),gilt,1,1.07,[s,0,0]);
      quad(Q(a,.018,.071),Q(b,.018,.071),Q(0,0,.072),null,plum,1,1.1,[s,0,0]);
      quad(Q(a,.008,.073),Q(b,.008,.073),Q((a+b)*.5,.015,.073),null,gilt,.88,1.12,[s,0,0])
   }
   for(let t of tw){
     const z=.186*t,y=rib(z)-.02;
     box(.064*s,y,z,.003,.026,.003,bronze,3);lantern(.064*s,y,z,.013,true)
   }
 }
 // Covered platforms with projecting jetties and red pillars.
 function deck(x,z,w,d,n){
   box(x,.029,z,w,.016,d,oc);
   box(x,.043,z,w+.003,.005,d+.003,ivory,2);
   for(let s of tw)for(let t=0;t<n;t++){
     box(x+w*.91*(t/(n-1)-.5),-.004,z+d*.439*s,.015,.035,.015,plum,3)
   }
 }
 function hall(x,z,w,d,f){
   const stage=f===-1,Y=stage?.235:.224;
   deck(x,z,w*1.09,d*1.24,low?2:5);
   const back=z-d*f*.234;
   box(x,.046,back,w*.815,Y-.047,d*.262,red,3);
   for(let s of tw)for(let t of tw){
     const X=x+w*.419*s,Z=z+t*d*.36;
     box(X,.048,Z,.017,Y-.047,.017,verm,3);
     if(!low){box(X,.048,Z,.026,.021,.026,bronze,2);box(X,Y-.033,Z,.032,.032,.032,bronze,3)}
   }
   box(x,Y-.024,z,w*.92,.021,d*.816,red,3);
   box(x,Y-.013,z,w*.957,.011,d*.852,gilt,3);
   roof(x,Y,z,w*1.094,d*1.06,.102,stage?jade:blue,1);
   box(x,Y+.037,z,w*.58,.075,d*.483,oc,3);
   box(x,Y+.081,z,w*.605,.017,d*.514,bronze,3);
   roof(x,Y+.106,z,w*.788,d*.808,.084,stage?blue:jade,1);
   // Curved brackets and narrow gold lattice run along the upper gallery.
   for(let s of tw){
     const zz=z+s*d*.249;
     const Q=(dx,dy,dz)=>[x+dx,Y+dy,zz+s*dz];
     const rail=(a,b,h,H,off,c)=>quad(Q(a,h,off),Q(b,h,off),Q(b,H,off),Q(a,H,off),c,.96,.78,[0,0,s]);
     rail(-.272*w,.272*w,.053,.081,.0001,plum);
     for(let j=-4;j<=4;j++){
       const t=.056*w*j;
       rail(t-.021*w,t+.021*w,.056,.079,.0006,amber);
       if(!low)rail(t-.003*w,t+.003*w,.056,.079,.001,plum)
     }
     for(let e of tw){
       let X=x+e*w*.416,Z=z+s*d*.353;
       box(X,Y-.059,Z,.026,.007,.026,bronze,3);
       box(X,Y-.04,Z,.047,.009,.046,oc,3);
       box(X,Y-.034,Z,.029,.009,.065,verm,3);
       box(X,Y-.025,Z,.064,.01,.029,bronze,3)
     }
   }
   const at=z-d*f*.096;
   if(!low){
     // Brass rings around the columns and a cutwork frieze below the eaves.
     for(let s of tw){
       let a=x+s*.419*w,b=z+f*d*.36;
       for(let y of [.069,.082,Y-.058])box(a,y,b,.021,.003,.021,gilt,2);
       for(let l=0;l<6;l++){
         const X=x+s*(.114+.012*l),Z=z+f*d*.361;
         box(X,Y-.037,Z,.007,.017,.007,oc,2);
         box(X,Y-.038,Z,.009,.002,.009,bronze,3)
       }
       let X=x+s*w*.538,Z=z+f*d*.523;
       box(X,Y-.025,Z,.0017,.062,.0017,bronze,3);
       tube(X,Z,[[Y-.032,.006],[Y-.022,.003,gilt],[Y-.02,0,bronze]],6,.116);
       box(X,Y-.052,Z,.002,.026,.002,red,3)
     }
     for(let j=-6;j<=6;j++){
       let X=x+j*.019;
       box(X,Y-.029,z+f*d*.416,.004,.012,.007,plum,3)
     }
     box(x,Y-.033,z+f*d*.416,.252,.004,.008,bronze,2);
     // Deep lattice work at the back of both halls.
     for(let s of tw){
       let X=x+s*(stage?.111:.064),w=stage?.055:.121;
       box(X,.065,at+f*.0008,w,.123,.002,plum,3);
       for(let j=-2;j<=2;j++)box(X+w*j*.19,.065,at+f*.003,w*.103,.122,.002,oc,3);
       for(let j=0;j<6;j++)box(X,.066+j*.024,at+f*.005,w,.003,.002,bronze,3)
     }
   }
   for(let j=-7;j<=7&&!low;j++){
     const X=x+j*w*.07;
     const S=(a,b)=>[X+a*w,.0482,z+b*d*f];
     quad(S(-.034,0),S(.034,0),S(.034,.618),S(-.034,.618),j%2?stone:ivory,.73,1.02,[0,1,0])
   }
   for(let s of tw){
     const X=x+s*w*.382;
     box(X,.048,z+.498*d*f,.083,.006,.073,oc,2);
     box(X,.086,z+.502*d*f,.086,.004,.007,bronze,2);
     for(let j=-2;j<=2;j++)box(X+.018*j,.05,z+.502*d*f,.004,.04,.004,red,3)
   }
   if(stage){
     const P=(a,r,u)=>[x+r*cos(a),.131+r*sin(a),at-f*u];
     let n=low?14:28;
     for(let j=0;j<n;j++){
       const a=full*j/n,b=full*(j+1)/n;
       quad(P(a,.076,0),P(b,.076,0),P(b,.068,0),P(a,.068,0),gilt,1,1,[0,0,f]);
       quad(P(a,.068,0),P(b,.068,0),P(0,0,0),null,glow,.83,1.15,[0,0,f])
     }
     // The moon screen is painted with a lotus, rendered in raised enamel.
     const U=(r,t,q)=>[x+r,.1+t,at+f*q];
     for(let j=-3;j<=3;j++){
       const a=.407*j,c=j%2?0xbd4750:red,b=.052+.02*cos(a*1.89),o=.001+.00048*(3-abs(j));
       const pt=(r,t)=>U(sin(a)*t+cos(a)*r,cos(a)*t-sin(a)*r,o);
       quad(pt(0,0),pt(-.012,b*.59),pt(0,b),pt(.012,b*.59),c,.68,1.37,[0,0,f]);
       quad(U(.019*j,-.004,.004),U(.019*j-.007,-.01,.004),U(.019*j-.013,-.011,.004),U(.019*j-.009,-.005,.004),jade,.96,1,[0,0,f])
     }
     for(let s of tw)for(let t=0;t<3;t++){
       const X=x+s*(.087+.013*t),h=.094+.019*t;
       box(X,.051,at+f*.008,.004,h,.004,bronze,3);
       lantern(X,.053+h,at+f*.008,.009,t%2)
     }
   }else{
     for(let j=-4;j<=4;j++){
       const X=x+j*.03,Z=z+f*(.068-.003*j*j);
       box(X,.073,Z,.002,.137,.002,bronze,3);
       for(let k=0;k<3;k++)lantern(X,.092+k*.043+.006*cos(j),Z,.014,(k+j)%3===0)
     }
   }
   for(let s of tw){
     const X=x+s*w*.386,Z=z+f*d*.484;
     box(X,.186,Z,.003,.049,.003,bronze,3);
     lantern(X,.166,Z,.017,stage)
   }
 }
 hall(-.46,-.371,.357,.245,1);
 hall(.572,.347,.356,.239,-1);
 for(let s of tw)for(let j=0;j<(low?6:10);j++){
    const x=.578+s*(.054+.052*(j%5)+hash(j+s*7)*.021),z=.087+.055*floor(j/5)+hash(j+s*9)*.031;
    tube(x,z,[[.001,.007],[.006,.011,0xe5705a],[.012,0,lamp]],low?4:6,j);
    for(let k=0;k<6;k++){
       const a=full*k/6+j;
       const P=(t,r,y)=>[x+r*cos(a+t),y,z+r*sin(a+t)];
       quad(P(0,.01,.004),P(-.48,.015,.009),P(0,.02,.017),P(.48,.015,.009),j%2?0xd26660:0xf7af87,.73,1.13,[0,1,0])
    }
    if(!low)tube(x,z,[[.009,.003],[.016,.004,lamp],[.022,0,glow]],5,j)
 }
 // Pine, pear and bronze-leaf trees. Pear trees trace the lantern street.
 function tree(x,y,z,h,c,key){
   const flower=(c===0xffe7d4||c===0xcb6270)?1:0;
   const arm=(p,q,r,R)=>{
     const N=low?4:6,P=(u,v,a)=>[u[0]+v*cos(a),u[1],u[2]+v*sin(a)];
     for(let j=0;j<N;j++){
       const a=key+full*j/N,b=a+full/N;
       quad(P(p,r,b),P(p,r,a),P(q,R,a),P(q,R,b),0x684234,.69,.92)
     }
   };
   const root=[x,y,z],fork=[x+h*.07*sin(key),y+h*.324,z-h*.055*cos(key)];
   arm(root,fork,h*.069,h*.038);
   for(let j=0;j<5;j++){
     let a=key+2.398*j,r=j?h*(.21+.077*sin(key+j*3.1)):h*.063;
     const X=x+r*cos(a),Z=z+r*sin(a),Y=y+h*(j?.517+.058*j:.896);
     arm(fork,[X,Y,Z],h*.031,h*.012);
     if(!low){
       const w=h*(j?.536:.645);
       if(h>.35)for(let t of tw)trees.push([X+.21*w*sin(a),Y+.08*w,Z+w*.157*t,w*.642,.993]);
       trees.push([X,Y,Z,w,.82,flower],[.5*(x+X),Y-.051*h,.5*(z+Z),.738*w,.744,flower]);
       trees.push([X+.344*r*cos(a+.83),Y-.046*h,Z+.344*r*sin(a+.83),w*.554,.651,flower]);
       if(flower)trees.push([X+.28*r*cos(a-1.87),Y+.136*h,Z+.28*r*sin(a-1.87),w*.654,.842,1])
     }
   }
 }
 for(let s of tw){
   tree(-.46+s*.272,.039,-.381,.239+s*.026,0xffe7d4,s);
   tree(.572+s*.247,.039,.414,.209,0xcb6270,s*.71);
   tree(s*.119,.039,.438,.196,tea,s);
   tree(s*.117,.039,-.453,.24,pine,s)
 }
 // The upper terraces and the river-front houses.
 tower(.395,.127,-.961,.301,7,0);
 tower(-.839,.127,.953,.257,5,1);
 tower(-1.202,.073,-.67,.211,4,0);
 tower(1.147,.073,.68,.22,4,1);
 for(let s of tw){
   const rows=[[.446,.039,6,.211,.173],[.676,.073,6,.216,.228],[.957,.127,5,.22,.224],[1.232,.176,4,.202,.204]];
   rows.forEach(([z,y,N,w,d],row)=>{
    for(let j=-N;j<=N;j++){
     const x=w*j+(row%2?.06:0),t=(j+N+row*19+s*117),a=hash(t+224),h=.1+a*.086+row*.007;
     if(row===0&&(abs(x)<.16||(s<0?abs(x+.46)<.325||x>.937:abs(x-.572)<.315)))continue;
     if(row===1&&(s<0?abs(x+1.202)<.197:abs(x-1.147)<.193))continue;
     if(row===2&&(s<0?abs(x-.395)<.243:abs(x+.839)<.234))continue;
     if(abs(x)<.086||a<.131||abs(x)>1.39||row===3&&abs(x)>.793){
       tree(x,y,z*s,.17+hash(t+35)*.148,a<.09?tea:pine,j);
       continue
     }
     house(x,y,z*s,w*(.902+.078*hash(t)),d*(.886+.102*hash(7-t)),h,floor(hash(t+171)*11),-s)
    }
   });
   for(let j=-7;j<=7;j++){
      const x=j*.183;
      if(abs(x)<.107||(s<0?abs(x+.46)<.225:abs(x-.572)<.241))continue;
      box(x,.042,s*.332,.006,.083,.006,oc,3);
      lantern(x,.124,s*.332,.013,(j%2))
   }
 }
 // Low clusters break up the rock silhouette, away from the navigable channel.
 if(!low)for(let s of tw)for(let j=0;j<102;j++){
   const a=.36+2.42*hash(j+s*544),r=1.55+hash(j+181)*.079;
   trees.push([r*cos(a),.085+.073*hash(j+27),s*r*sin(a),.122+.166*hash(j),.873])
 }
 // Broad-crowned ancient tree and its landing, behind the ferry.
 deck(1.219,-.312,.371,.121,5);
 deck(1.378,-.179,.052,.219,3);
 tree(1.243,.039,-.46,.422,tea,1.21);
 tree(1.011,.039,-.439,.237,marsh,2.05);
 tree(1.458,.039,-.446,.203,pine,.28);
 function ferry(x,z){
   const hull=t=>[x+.16*t,.034+.027*pow(t,4),z];
   // Tapered bow and stern. A narrow brass gunwale catches the sun.
   for(let k=0;k<12;k++){
      const a=k/6-1,b=(k+1)/6-1,A=hull(a),B=hull(b);
      for(let s of tw){
        let w=s*.047*(1-.987*pow(a,4)),q=s*.047*(1-.987*pow(b,4));
        const H=(p,r,h)=>[p[0],p[1]+h,p[2]+r];
        quad(H(A,w*.665,-.042),H(B,q*.665,-.042),H(B,q,0),H(A,w,0),oc,.58,1.11,[0,0,s]);
        quad(H(A,w,0),H(B,q,0),H(B,q,.007),H(A,w,.007),bronze,.85,1,[0,0,s]);
        quad(A,B,H(B,q,0),H(A,w,0),bronze,.76,.92,[0,1,0])
      }
   }
   for(let s of tw)box(x+s*.16,.018,z,.005,.052,.005,bronze,2);
   box(x-.061,.035,z,.113,.041,.057,oc,3);
   for(let s of tw)for(let k=-2;k<=2;k++){
      const a=x-.061+k*.02,b=z+s*.029;
      quad([a-.007,.05,b],[a+.007,.05,b],[a+.007,.066,b],[a-.007,.066,b],lamp,.88,.69,[0,0,s])
   }
   roof(x-.061,.074,z,.138,.095,.037,blue,0);
   box(x+.022,.037,z,.009,.259,.009,plum,2);
   const P=(u,v)=>[x+.029+.137*u-.025*v,.054+.201*v+.018*u*(v-.6),z-.034*u-.042*sin(PI*u)*(.53+.44*sin(PI*v))];
   let N=low?3:6;
   for(let j=0;j<N;j++)for(let k=0;k<N;k++){
     const a=j/N,b=(j+1)/N,m=k/N,n=(k+1)/N;
     const A=P(a,m),B=P(b,m),C=P(b,n),D=P(a,n);
     quad(A,B,C,D,k===N-1?red:paper,.84,1,[0,0,1]);
     if(!low){
       const F=(p,t,q)=>[p[0],p[1]+t,p[2]+q];
       for(let s of tw)quad(F(A,-.001,s*.0008),F(B,-.001,s*.0008),F(B,.002,s*.0008),F(A,.002,s*.0008),oc,.84,1,[0,0,s])
     }
   }
   quad([x+.022,.291,z],[x-.087,.267,z+.041],[x+.022,.267,z],null,verm,.93,1,[0,0,1])
 }
 ferry(1.143,-.164);
 return {v,i}
}
const city=build(false);city.low=build(true);city.sites=sites;city.trees=trees;
// Quantized local height columns. Keep the arch's underside open on both LODs.
function collision(mesh){
 const {v,i}=mesh,step=72,N=256,ceil=new Uint16Array(N*N),base=new Uint16Array(N*N);
 base.fill(65535);
 const cell=x=>floor(x*step+128);
 for(let j=0;j<i.length;j+=3){
   const a=i[j]*9,b=i[j+1]*9,c=i[j+2]*9;
   const t=max(v[a+1],v[b+1],v[c+1]);if(t<=0)continue;
   const u=max(0,min(v[a+1],v[b+1],v[c+1]));
   const x0=cell(min(v[a],v[b],v[c])*.0001),x1=cell(max(v[a],v[b],v[c])*.0001);
   const z0=cell(min(v[a+2],v[b+2],v[c+2])*.0001),z1=cell(max(v[a+2],v[b+2],v[c+2])*.0001);
   for(let l=z0;l<=z1;l++)for(let k=x0;k<=x1;k++){
      const n=k+N*l;
      if(t>ceil[n])ceil[n]=t;
      if(u<base[n])base[n]=u
   }
 }
 // Crowns share the collision field, leaving the navigation corridor free.
 for(let j=0;j<trees.length;j++){
   const [x,y,z,w,h]=trees[j],r=w*.348,m=round((y-r*h)*1e4),t=round((y+r*h)*1e4);
   for(let a=max(0,cell(x-r));a<=min(255,cell(x+r));a++)for(let b=max(0,cell(z-r));b<=min(255,cell(z+r));b++){
     if(((a-127.5)/step-x)**2+((b-127.5)/step-z)**2>r*r)continue;
     const k=a+N*b;
     ceil[k]=max(ceil[k],t);base[k]=max(0,min(base[k],m))
   }
 }
 return function hit(x,y,z,r=.036){
   if(abs(x)>1.763+r||abs(z)>1.763+r||y>1.36+r)return false;
   let lo=(y-r)*1e4,hi=(y+r)*1e4;
   if(lo<0&&abs(x)<=1.69+r&&abs(z)<=.328+r)return true;
   const a=max(0,cell(x-r)),b=min(N-1,cell(x+r)),c=max(0,cell(z-r)),d=min(N-1,cell(z+r));
   for(let l=c;l<=d;l++)for(let k=a;k<=b;k++){
     const n=k+N*l;
     if(ceil[n]>lo&&base[n]<hi)return true
   }
   return false
 }
}
city.hit=collision(city);root.LJCity=city;
})(window);
