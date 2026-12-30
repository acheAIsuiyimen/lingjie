// 悬霄宫北苑。沿中央轴线自南而北穿过抱月门和书楼下方的双瀑。
(function(root){
'use strict';
const {sin,cos,PI,abs,hypot,min,max,round}=Math,T=2*PI,signs=[-1,1];
const red=0xb5371f,verm=0xdf4729,ox=0x772e23,inside=0x44272a,tile=0xb77032,
 gold=0xe7aa54,gilt=0xf4ca72,jade=0x2e5654,stone=0xb1a38d,marble=0xeee1ca,
 dark=0x524740,lamp=0xffdb79,cliff=0x686f70,water=0xa6d8eb;
const sites=[
 ['天一书楼','绕过重檐，俯瞰云间藏书殿',-.184,1.013,.207,.151,.186],
 ['抱月门','穿过金环，飞入书楼下的天堑',0,.502,1.685,0,.089],
 ['双瀑天堑','从两道飞瀑之间穿行',0,.378,.106,0,.138],
 ['悬街','沿朱廊飞过悬在半空的长街',-.942,.674,1.284,0,.029],
 ['千灯阶','循灯火向上，登临金顶',.934,.269,1.345,0,.422]
];
const boxes=[],crags=[];
function hit(x,y,z,r=.036){
 if(abs(x)>1.81+r||abs(z)>1.81+r||y>2.6+r)return false;
 const d=hypot(x,y-.578);
 if(abs(z-.649)<.076+r&&d>.358-r&&d<.498+r)return true;
 if(abs(x-.934)<.157+r&&z>-.158-r&&z<1.266+r){
  const h=.092+.527*(1.266-z);
  if(y<h+.037+1.13*r&&y>h-.066-1.13*r)return true;
 }
 for(let k=0;k<boxes.length;k++){
  const b=boxes[k];
  if(abs(x-b[0])<r+b[3]&&abs(z-b[2])<r+b[5]&&abs(y-b[1])<r+b[4])return true;
 }
 for(const b of crags){
  if(y>b[1]+r)continue;
  if(((x-b[0])/(r+b[3]))**2+((z-b[2])/(r+b[4]))**2<1)return true;
 }
 return false;
}
function build(low){
 const v=[],i=[];
 function block(x,y,z,w,h,d){if(!low)boxes.push([x,y+h*.5,z,w*.5,h*.5,d*.5])}
 function pt(p,n,c,k){
  v.push(round(p[0]*1e4),round(p[1]*1e4),round(p[2]*1e4),n[0],n[1],n[2],
   min(255,round((c>>16)*k)),min(255,round((c>>8&255)*k)),min(255,round((c&255)*k)));
 }
 function face(a,b,c,d,col,normal,s=1,t=s){
  const A=b[0]-a[0],B=b[1]-a[1],C=b[2]-a[2],D=c[0]-a[0],E=c[1]-a[1],F=c[2]-a[2];
  const x=B*F-C*E,y=C*D-A*F,z=A*E-B*D,l=hypot(x,y,z);
  if(l<1e-10)return;
  const flip=x*normal[0]+y*normal[1]+z*normal[2]<0;
  const k=(flip?-127:127)/l,n=[round(x*k),round(y*k),round(z*k)],j=v.length/9;
  pt(a,n,col,s);pt(b,n,col,s);pt(c,n,col,t);if(d)pt(d,n,col,t);
  if(flip){i.push(j,j+2,j+1);if(d)i.push(j,j+3,j+2)}
  else{i.push(j,j+1,j+2);if(d)i.push(j,j+2,j+3)}
 }
 const up=[0,1,0],down=[0,-1,0],front=[0,0,1];
 // Boxes use the bottom centre and full extents. Hidden caps are optional.
 function box(x,y,z,w,h,d,col,mask=0,solid=false){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,f=y+h;
  for(const s of signs){
   const j=x+s*w/2,k=z+s*d/2;
   face([a,y,k],[b,y,k],[b,f,k],[a,f,k],col,[0,0,s],.8,1);
   face([j,y,c],[j,y,e],[j,f,e],[j,f,c],col,[s,0,0],.8,.95);
  }
  if(!(mask&1))face([a,f,c],[b,f,c],[b,f,e],[a,f,e],col,up);
  if(!(mask&2))face([a,y,c],[b,y,c],[b,y,e],[a,y,e],col,down,.54);
  if(solid)block(x,y,z,w,h,d);
 }
 function spindle(x,z,rings,n){
  for(let j=0;j<n;j++){
   const a=T*j/n,b=T*(j+1)/n,p=(q,g)=>[x+q[1]*cos(g),q[0],z+q[1]*sin(g)];
   for(let k=1;k<rings.length;k++){
    const q=rings[k-1],r=rings[k];
    face(p(q,a),p(q,b),p(r,b),r[1]?p(r,a):null,r[2],[cos((a+b)/2),0,sin((a+b)/2)],.87,1.05);
   }
  }
 }
 function lantern(x,y,z,r){
  if(low){box(x,y-r,z,1.54*r,2*r,1.54*r,lamp);return}
  spindle(x,z,[[y-1.53*r,.24*r],[y-.78*r,.86*r,verm],[y+.78*r,.86*r,lamp],[y+1.15*r,.18*r,ox]],6);
  box(x,y-2.33*r,z,.24*r,.96*r,.24*r,red,1);
 }
 // The walls cut the clouds in three value bands. Scalloped ridges catch sunlight.
 function peak(x,h,z,w,d,seed){
  if(!low)crags.push([x,h,z,1.039*w,1.039*d]);
  const N=low?8:13;
  const pts=(j,k)=>{
   const a=T*j/N,l=.91+.082*sin(7*a+seed)+.045*cos(3*a+seed);
   const q=[[.41,-.835],[.94,-.055],[1,.75*h],[.824,h-.025],[.58,h]][k];
   const t=k===4?0:k===3?.021:.056;
   return [x+cos(a)*q[0]*w*l,q[1]+t*sin(seed+3*a),z+sin(a)*q[0]*d*l];
  };
  for(let j=0;j<N;j++){
   const side=[cos(T*(j+.5)/N),0,sin(T*(j+.5)/N)];
   const bright=.91+.15*cos(3.7*j+seed);
   for(let k=0;k<4;k++){
    face(pts(j,k),pts(j+1,k),pts(j+1,k+1),pts(j,k+1),k===3?0x63764b:cliff,side,(k===0?.48:.85)*bright,bright);
   }
   face(pts(j,4),pts(j+1,4),[x,h,z],null,0x546749,up);
  }
 }
 // Five ridges, lifted corners and dark red eave soffits.
 function roof(x,y,z,w,d,h,col,big){
  const n=low?4:(big?10:6),rows=low?1:(big?3:2),a=w*.5,b=d*.5,l=max(a-b*.93,.08*a);
  const p=(u,t,s)=>[x+u*(l+t*(a-l)),y+h*((1-t)**1.68+abs(u)**4*(.08+.34*t)),z+s*b*t];
  function eave(A,B,N){
   const U=[A[0],A[1]-.123*h,A[2]],V=[B[0],B[1]-.123*h,B[2]];
   face(U,V,B,A,gilt,N,.74,1);
   face(U,V,[x,y-.24*h,z],null,ox,down,.63,.32);
  }
  for(const s of signs){
   for(let j=0;j<n;j++){
    const u=j*2/n-1,v=u+2/n;
    for(let k=0;k<rows;k++){
     face(p(u,k/rows,s),p(v,k/rows,s),p(v,(k+1)/rows,s),p(u,(k+1)/rows,s),col,up,.88,1.07);
    }
    eave(p(u,1,s),p(v,1,s),[0,0,s]);
   }
   for(const t of signs){
    const mid=q=>[x+s*(l+q*(a-l)),y+h*((1-q)**1.68+.08*(1-q)),z];
    for(let j=0;j<rows;j++){
     const q=j/rows,r=(j+1)/rows;
     face(p(s,q,t),p(s,r,t),mid(r),j?mid(q):null,col,up,.87,.98);
     if(!low&&big){
      const raised=(k,u)=>{const a=p(s*(1-u),k,t);a[1]+=.026*h;return a};
      face(raised(q,0),raised(r,0),raised(r,.035),raised(q,.035),gilt,up);
     }
    }
    eave(p(s,1,t),mid(1),[s,0,0]);
   }
  }
  box(x,y+.982*h,z,l*2.25,h*.125,h*.144,gold,2);
  if(!low)for(const s of signs)box(x+s*l*1.097,y+1.062*h,z,h*.136,h*.268,h*.149,gilt,2);
  block(x,y-.165*h,z,w,.636*h,d);
  block(x,y+.462*h,z,w*.68,.734*h,d*.51);
 }
 function palace(x,y,z,W,D,H,stories,big=false,green=false){
  box(x,y-.012,z,W*.846,.049,D*.842,marble,0,true);
  y+=.037;
  for(let level=0;level<stories;level++){
   const f=1-.076*level,w=W*f,d=D*f,h=H*(level?.84:1),r=h*(level===stories-1?.84:.49);
   box(x,y,z,w*.665,h,d*.648,ox,3,true);
   box(x,y,z,w*.772,h*.144,d*.742,red,0);
   box(x,y+h*.826,z,w*.788,h*.146,d*.751,red,3);
   const n=big?7:3;
   for(const s of signs){
    const band=(a,b,u,v,k,col)=>{
     const p=(m,t)=>[x+w*m,y+h*t,z+s*d*k];
     face(p(a,u),p(b,u),p(b,v),p(a,v),col,[0,0,s],1,.66);
    };
    band(-.334,.334,.179,.787,.325,inside);
    for(let j=0;j<n;j++){
     const a=.664*(j/n-.5),b=.664/n;
     band(a+b*.14,a+b*.86,.312,.709,.327,(j+level)%4?gold:lamp);
     if(!low&&big){
      band(a+b*.48,a+b*.52,.29,.73,.331,red);
      band(a+b*.09,a+b*.91,.59,.634,.332,ox);
     }
    }
    for(let j=0;j<=n;j++){
     const u=.689*(j/n-.5);
     if(low)band(u-.015,u+.015,.127,.86,.35,verm);
     else{
      box(x+w*u,y+h*.123,z+s*d*.352,w*.026,h*.736,w*.026,verm,3);
      if(big)box(x+w*u,y+h*.752,z+s*d*.363,w*.049,h*.113,w*.057,gold,2);
     }
    }
    if(!low)for(let j=-1;j<=1;j++){
     const a=x+w*s*.334,b=z+j*d*.198;
     face([a,y+.29*h,b-.073*d],[a,y+.29*h,b+.073*d],[a,y+.704*h,b+.073*d],[a,y+.704*h,b-.073*d],tile,[s,0,0],.94,.55);
    }
    if(big&&!low)for(const k of signs)lantern(x+s*w*.411,y+h*.846,z+k*d*.451,h*.104);
   }
   roof(x,y+h,z,w,d,r,green?jade:level%2?tile:gold,big);
   y+=h+r*.659;
  }
  if(stories>1){
   const a=y+H*.19;
   spindle(x,z,[[a,.066*H],[a+H*.23,.05*H,gold],[a+H*.31,.114*H,gilt],[a+H*.686,0,gold]],low?4:7);
  }
 }
 // 双瀑。水幕使用完整的 RGB 标识，飞行时可穿过。
 function falls(x,z,y,w){
  const rows=low?4:7,cols=low?5:11;
  const P=(j,k)=>{
   const t=k/rows,u=j/cols-.5;
   return [x+w*u*(1+.21*t)+.008*sin(8*u+7*t),y-(y+.83)*t*t,z+.132*t+.032*sin(t*3)+.014*sin(37*u+1.39*t)];
  };
  for(let j=0;j<cols;j++)for(let k=0;k<rows;k++)
   face(P(j,k),P(j+1,k),P(j+1,k+1),P(j,k+1),water,front);
 }
 for(const s of signs){
  peak(s*.494,.756,-1.083,.366,.39,s);
  peak(s*.695,.663,-.896,.195,.222,s*3);
  peak(s*.813,1.081,-1.217,.193,.198,s*5);
  peak(s*1.237,.925,-.652,.264,.245,s*6);
  peak(s*1.475,.61,-.271,.196,.193,s*7);
  peak(s*.669,.319,.646,.156,.188,s*4);
  peak(s*.376,.195,.649,.165,.186,s*7);
  peak(s*.373,.709,-1.44,.187,.192,s*9);
  box(s*.445,.663,-.983,.485,.12,.616,stone,0,true);
  falls(s*.391,-.656,.778,.247);
  palace(s*.802,1.067,-1.219,.284,.253,.114,3,false,true);
  palace(s*1.237,.916,-.652,.337,.295,.144,s>0?3:2);
  palace(s*.668,.315,.649,.264,.269,.115,1,false,true);
 }
 // Flying bridge. A clear gap in the middle below the main reading room.
 box(0,.69,-1.084,1.127,.107,.576,stone,0,true);
 box(0,.776,-1.084,1.272,.046,.633,marble,0,true);
 palace(0,.816,-1.092,1.195,.655,.247,3,true);
 for(const s of signs){
  box(s*.303,.592,-1.087,.238,.103,.532,dark,0,true);
  box(s*.398,.649,-.802,.155,.035,.051,gilt,0);
  box(s*.945,.786,-.891,.452,.036,.181,ox,0,true);
  if(!low)for(const t of signs){
   box(s*.943,.866,-.891+t*.078,.472,.011,.012,verm,0);
   for(let j=-3;j<=3;j++)box(s*.943+j*.071,.82,-.891+t*.078,.013,.055,.013,red,3);
  }
 }
 // 抱月门，内沿与外沿在进出两侧均有鎏金压边。
 const N=low?36:72;
 const profile=low?[[.358,-.056],[.358,.056],[.378,.07],[.468,.07],[.491,.053],[.491,-.053],[.468,-.07],[.378,-.07]]:
 [[.358,-.056],[.358,.056],[.374,.074],[.388,.074],[.397,.06],[.456,.06],[.462,.074],[.478,.074],[.491,.053],[.491,-.053],[.478,-.074],[.462,-.074],[.456,-.06],[.397,-.06],[.388,-.074],[.374,-.074]];
 const ring=(r,a,b)=>[r*cos(a),.578+r*sin(a),.649+b];
 for(let j=0;j<N;j++){
  const a=T*j/N,b=T*(j+1)/N,m=(a+b)/2;
  for(let k=0;k<profile.length;k++){
   const [r,z]=profile[k],[R,Z]=profile[(k+1)%profile.length];
   const color=r===R?(r<.4?tile:red):R-r>.044||r-R>.044?ox:gilt;
   face(ring(r,a,z),ring(r,b,z),ring(R,b,Z),ring(R,a,Z),color,[(z-Z)*cos(m),(z-Z)*sin(m),R-r],.88,1);
  }
  if(!low&&j%2===0)for(const s of signs){
   const q=(r,t)=>ring(r,t,s*.061);
   face(q(.401,m),q(.427,m-.05),q(.452,m),q(.427,m+.05),gold,[0,0,s]);
  }
 }
 for(const s of signs){
  box(s*.358,.139,.649,.124,.186,.185,red,0,true);
  box(s*.358,.306,.649,.141,.031,.2,gilt,0,true);
 }
 // 悬街，身侧是两道低栏，左右两排灯笼交错垂下。
 peak(-.956,.539,.953,.249,.279,8);
 peak(-1.259,.564,.363,.261,.276,11);
 peak(-.952,.588,-.388,.247,.302,15);
 box(-.942,.517,.373,.311,.041,1.746,ox,0,true);
 box(-.942,.558,.373,.304,.012,1.745,stone,2,true);
 // The lodges share a continuous stone shelf, held up by corbelled timbers.
 box(-1.248,.507,.263,.307,.061,1.282,stone,0,true);
 for(let j=1;j<5;j++){
  const z=1.04-j*.315;
  box(-1.17,.467,z,.426,.047,.061,ox,3,true);
  box(-1.17,.433,z,.334,.037,.056,red,3,true);
  if(!low)for(const t of signs){
   box(-1.257,.486,z+t*.09,.274,.025,.026,gold,2);
   box(-1.258,.566,z+t*.148,.288,.019,.014,red,2);
  }
 }
 for(let j=0;j<5;j++){
  const z=1.04-j*.315;
  box(-.942,.486,z,.378,.041,.048,red,0,true);
  if(j>0)palace(-1.254,.565,z,.289,.3,.136,1,false,j%2===0);
 }
 for(const s of signs){
  const x=-.942+s*.135;
  box(x,.611,.373,.014,.013,1.755,verm,0);
  block(x,.567,.373,.022,.059,1.746);
  for(let j=0;j<15;j++){
   const z=1.21-.124*j;
   box(x,.563,z,.016,.078,.016,red,2);
   if(j%2===0){
    box(x,.616,z,.017,.194,.017,ox,3,true);
    box(x-.024*s,.804,z,.07,.011,.013,gilt);
    lantern(x-.046*s,.78,z,.018);
   }
  }
 }
 palace(-.947,.578,-.438,.386,.361,.184,2,true);
 // 千灯阶，叠台沿同一坡度上升，低档合并相邻踏面。
 const n=low?19:38,D=1.424/n,H=.527*D;
 for(let j=0;j<n;j++){
  const z=1.266-(j+.5)*D,y=.092+H*j;
  box(.934,y-.05,z,.314,.053+H,D,marble,0);
 }
 for(const s of signs){
  const x=.934+s*.136;
  for(let j=0;j<=12;j++){
   const z=1.237-j*.113,y=.092+.527*(1.266-z),h=.107+.034*(j%3===0);
   box(x,y-.022,z,.022,h,.022,red,2,true);
   lantern(x,y+h-.012,z,.019);
   if(!low)box(x,y+.004,z,.034,.021,.034,tile,2);
  }
  for(let j=0;j<7;j++){
   const z=1.25-j*.222,y=.092+.527*(1.266-z);
   box(x,y-.144,z,.047,.124,.057,ox,1,true);
  }
 }
 // Continuous stair stringers below the treads and leaf-gold balustrades above.
 function stringer(x,width,y,h,col){
  const P=(u,t,j)=>[x+width*u*.5,y+t*1.424*.527+j*h,1.266-1.424*t];
  for(const a of signs)face(P(a,0,0),P(a,1,0),P(a,1,1),P(a,0,1),col,[a,0,0],.72,.99);
  for(const a of [0,1]){
   face(P(-1,a,0),P(1,a,0),P(1,a,1),P(-1,a,1),col,[0,0,1-2*a]);
   face(P(-1,0,a),P(1,0,a),P(1,1,a),P(-1,1,a),col,[0,2*a-1,0]);
  }
 }
 for(const t of signs){
  const x=.934+t*.136;
  stringer(x,.036,-.027,.089,ox);
  stringer(x,.042,.021,.013,gold);
  stringer(x,.018,.162,.011,verm);
  if(!low)stringer(x,.021,.173,.005,gilt);
  for(let j=0;j<14;j++){
   const z=1.215-j*.103;
   block(x,.527*(1.266-z)-.046,z,.04,.222,.104);
  }
 }
 for(let j=0;j<7;j++){
  const z=1.25-j*.222,y=.092+.527*(1.266-z);
  box(.934,y-.119,z,.334,.04,.061,red,0,true);
  if(!low)for(const t of signs)box(.934+.159*t,y-.118,z,.022,.054,.064,gilt,2);
 }
 peak(.934,.842,-.319,.278,.261,2);
 peak(.969,.118,1.17,.203,.182,8);
 peak(1.299,.516,.33,.22,.217,5);
 palace(.934,.836,-.353,.43,.386,.18,2,true);
 palace(1.299,.504,.33,.293,.296,.132,1,false,true);
 return {v,i};
}
const mesh=build(false);
root.LJNorth={v:mesh.v,i:mesh.i,low:build(true),sites,hit};
})(window);
