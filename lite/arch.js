/* 灵界 · 回天廊
 * Compact mobile mesh derived from the desktop architecture-cloister and
 * architecture roof profiles. Y up, looking from +Z, soffit radius 307 m.
 * Every station uses its own tangent frame; the outer terraces stay level.
 * Packed vertex order: position * 1e4, signed normal * 127, display RGB bytes.
 */
(function (root) {
  'use strict';
  function build(low){
  var V=[], I=[], sin=Math.sin, cos=Math.cos, abs=Math.abs, round=Math.round;
  var R=330, knee=1.295*R, end=knee+365, scale=10000/(R-23);
  var cream=0xf0e2c8, marble=0xd3c6b3, wall=0xe5d7bf, carved=0xbaab94, dark=0x61584f;
  var vermilion=0xb93320, lacquer=0x923320, plum=0x472926, tile=0x353942, bronze=0xb27c42;
  var gold=0xd6a75b, ink=0x2f2c31, clay=0x87694a, moss=0x395546, pine=0x546c4d;
  function minus(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
  function length(a){return Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);}
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  function vertex(a,n,c,k) {
    V.push(round(-a[0]*scale),round(a[1]*scale),round(-a[2]*scale),round(-n[0]),round(n[1]),round(-n[2]),
      Math.min(255,round((c>>16)*k)),Math.min(255,round(((c>>8)&255)*k)),Math.min(255,round((c&255)*k)));
  }
  // Orient the polygons from the solid's centre. Inverted courts and western
  // stairs have opposite handedness, so reversing the normals alone is unsafe.
  function face(a,b,c,d,center,col,lo,hi) {
    var n=cross(minus(b,a),minus(c,a)), q=minus(a,center), size=length(n);
    if(size<0.00001)return;
    var sign=n[0]*q[0]+n[1]*q[1]+n[2]*q[2]<0?-1:1;
    var k=127*sign/size, j=V.length/9;
    n[0]*=k;n[1]*=k;n[2]*=k;
    hi=hi||lo;
    vertex(a,n,col,lo);vertex(b,n,col,lo);vertex(c,n,col,hi);
    if(d)vertex(d,n,col,hi);
    if(sign>0){I.push(j,j+1,j+2);if(d)I.push(j,j+2,j+3);}
    else{I.push(j,j+2,j+1);if(d)I.push(j,j+3,j+2);}
  }
  function box(P,x,y,z,w,h,depth,c,shade,flare,embedded) {
    var r=w*.5,u=r*(flare||1),p=z-depth*.5,q=z+depth*.5,t=y+h;
    var a=P(x-r,y,p),b=P(x+r,y,p),d=P(x-u,t,p),e=P(x+u,t,p);
    var f=P(x-r,y,q),g=P(x+r,y,q),j=P(x-u,t,q),k=P(x+u,t,q);
    var o=P(x,y+h*.5,z),v=shade||1;
    face(a,b,e,d,o,c,v*.8,v);face(f,g,k,j,o,c,v*.76,v*.95);
    face(a,f,j,d,o,c,v*.76,v*.94);face(b,g,k,e,o,c,v*.76,v*.94);
    if(!(embedded&2))face(d,e,k,j,o,c,v);if(!(embedded&1))face(f,g,b,a,o,c,v*.66);
  }
  // The central 148-degree arc transitions tangentially into both ridge roads.
  function curve(d) {
    var a=abs(d),sign=d<0?-1:1;
    if(a<=knee)return [R*sin(d/R),R*cos(d/R),cos(d/R),-sin(d/R)];
    var k=knee/R, x=R*sin(k),y=R*cos(k),u=(a-knee)/365,v=1-u;
    var X=x+cos(k)*129,Y=y-sin(k)*129;
    var U=v*v*(X-x)+2*v*u*(397-X)+u*u*153, W=v*v*(Y-y)+2*v*u*(-109-Y)-u*u*22;
    var m=Math.sqrt(U*U+W*W);
    return [sign*(v*v*v*x+3*v*v*u*X+3*v*u*u*397+u*u*u*550),v*v*v*y+3*v*v*u*Y-3*v*u*u*109-u*u*u*131,U/m,sign*W/m];
  }
  function at(d,h,z){var p=curve(d);return [p[0]-h*p[3],p[1]+h*p[2],z+sin(.004*d)*22];}
  function frame(d,z,side,base) {return function(x,y,Z){return at(d+x,side*(base+y),z+Z);};}
  function level(X,Y,Z){return function(x,y,z){return [X+x,Y+y,Z+z];};}
  // Continuous closed barrel with stone courses, a raised curb and a chamfered,
  // shaded underside. End faces are closed, including the courses under the lip.
  var courses=[
    [-18,-32,0x9f9380,.86],[-16,-35,marble,1],[-13,-32,cream,1.01],[-11,-33,carved,.72],
    [-8,-33,cream,1.03],[-8,-32,carved,.71],[6,-32,wall,.98],[8,-33,cream,1.03],
    [12,-31,wall,.96],[14,-34,carved,.83],[14,-28,cream,1.03],[21,-8,marble,.9],
    [24,16,carved,.84],[18,36,marble,.95],[-14,37,wall,.91],[-22,24,carved,.7],[-23,-14,0x817566,.75],
    [-21,-28,0x786958,.68]
  ];
  function spine(n){
    var step=2*end/n;
    for(var i=0;i<n;i++){
      var d=-end+i*step,e=d+step,m=d+step*.5,o=at(m,0,0),a,b,c,f;
      for(var j=0;j<courses.length;j++){
        a=courses[j];b=courses[(j+1)%courses.length];
        var v=b[3]*(.987+.01*cos(i*.84));
        face(at(d,a[0],a[1]),at(e,a[0],a[1]),at(e,b[0],b[1]),at(d,b[0],b[1]),o,b[2],v*.89,v);
        if(i===0||i===n-1){
          f=i===0?d:e;
          face(at(f,0,0),at(f,a[0],a[1]),at(f,b[0],b[1]),null,o,marble,.74);
        }
      }
      // Crown cap rail, projecting parapet posts and individual parapet slabs.
      box(at,m,16.1,-32,step+.06,1.18,1.88,cream);
      box(at,d,12.98,-32,1.79,5.25,1.87,cream,.99,.82);
      if(!low&&abs(d)<495){
        if(i%3===0){
          box(at,d,-15.42,-34.01,3.1,7.6,4.04,marble,1,1.4);
          box(at,d,-9.62,-34.8,4.82,2.12,4.03,cream);
          box(at,d,-8.68,-33.13,2.18,15,2.95,marble,.94);
          box(at,d,4.6,-33.62,3.38,2.91,3.55,cream,.98,1.33);
          box(at,d,17.21,-32,2.65,1.63,2.33,cream,.98,.65);
        } else {
          box(at,d,-11.62,-32.81,1.86,5.99,1.48,dark,.75);
          box(at,d,-6.91,-33,2.9,1.49,1.81,cream);
        }
        box(at,d,-19.21,-32.85,1.84,3.76,3.83,marble,.92,1.72);
      }
      if(i%2===0&&abs(d)>103){
        var h=-37-15*cos(d*.07)*cos(d*.07);
        box(at,m,h,11,step*1.97,-19-h,41,carved,.82,.98,3);
        box(at,m,h-2,11,step*1.97,2.8,43,marble,.79);
      }
    }
  }
  spine(low?38:84);
  // A hip roof with physically separated fascia and soffit. The side gussets
  // meet the front/back panels on their actual edge, not a painted triangle.
  function roof(P,y,w,d,h,detail){
    var W=w/2,D=d/2,r=Math.max(W-.84*D,.26*W);
    var o=P(0,y+.34*h,0),under=P(0,y-.18*h,0);
    var segments=detail>=2?8:4, rows=detail>=1?2:1;
    function panel(u,t,s) {
      return P(u*(r+(W-r)*t),y+h*(Math.pow(1-t,1.68)+Math.pow(abs(u),4)*(.115+.24*t)),s*t*D);
    }
    function eaves(a,b){
      var j=P(0,y,0),k=P(0,y-h*.128,0),v=minus(k,j);
      var A=[a[0]+v[0],a[1]+v[1],a[2]+v[2]],B=[b[0]+v[0],b[1]+v[1],b[2]+v[2]];
      face(A,B,b,a,o,detail?bronze:clay,.78,1.09);
      face(A,B,under,null,o,plum,.77,.47);
    }
    for(var s=-1;s<=1;s+=2){
      for(var j=0;j<segments;j++){
        var l=j*2/segments-1, t=(j+1)*2/segments-1;
        for(var k=0;k<rows;k++){
          var a=k/rows,b=(k+1)/rows;
          face(panel(l,a,s),panel(t,a,s),panel(t,b,s),panel(l,b,s),o,tile,.87,.99);
        }
        eaves(panel(l,1,s),panel(t,1,s));
      }
      var m=panel(s,0,1),A=panel(s,1,-1),B=panel(s,1,1);
      var C=P(s*W,y,0);
      for(var f=-1;f<=1;f+=2){
        var E=f===-1?A:B;
        if(rows===2){
          var q=panel(s,.5,f),L=P(s*(.5*W+.5*r),y+.237*h,0);
          face(m,q,L,null,o,tile,.84);
          face(q,E,C,L,o,tile,.97);
        }else face(m,E,C,null,o,tile,.91);
        eaves(E,C);
      }
    }
    if(detail) {
      box(P,0,y+h*.994,0,r*2.21,h*.153,h*.19,bronze,.99);
      if(detail===2){
        box(P,-r*1.017,y+h*1.07,0,h*.17,h*.29,h*.184,gold,1.06,.75);
        box(P,r*1.017,y+h*1.07,0,h*.17,h*.29,h*.184,gold,1.06,.75);
      }
    }
  }
  // High courts, cantilevered galleries and paired leaves below the crown.
  function court(P,w,h,kind,terrace){
    if(low&&kind<2)kind=0;
    var large=kind===2,tower=kind>0,D=w*(large? .49:.74);
    var r=large?19:h*(terrace? .37:.64),body=r+h*(large? .91:.73),inkrail=tower?lacquer:clay;
    var paint=kind?wall:marble;
    box(P,0,-7,0,w*.75,r+7,D*.81,paint,.91,1,3);
    box(P,0,r-h*.069,0,w*.82,h*.125,D*.91,cream,.96);
    var i,s;
    if(large){
      for(s=-1;s<=1;s+=2){
        box(P,s*w*.204,r,0,w*.276,h*.86,D*.67,vermilion,.98);
        box(P,s*w*.204,r,0,w*.31,h*.11,D*.76,cream);
        for(i=0;i<4;i++){
          var x=s*w*(.092+.076*i);
          box(P,x,r+h*.137,-D*.359,w*.018,h*.65,D*.078,lacquer,.96);
          box(P,x,r+h*.148,-D*.376,w*.027,h*.054,D*.09,bronze,1.1);
        }
        box(P,s*w*.2,r+.692*h,-D*.367,w*.3,.056*h,.08*D,gold);
      }
      box(P,0,r+.758*h,0,w*.74,h*.114,.72*D,lacquer);
      box(P,0,r+.853*h,0,w*.822,h*.057,.84*D,cream);
      box(P,0,1,-D*.414,w*.747,r*.599,D*.104,ink,.76);
      for(i=-6;i<=6;i++)box(P,w*.057*i,1.9,-D*.468,1.62,r*.609,D*.14,wall);
      box(P,0,r*.651,-.45*D,w*.815,1.61,D*.16,cream);
      box(P,0,r*.827,-.436*D,w*.848,1.65,D*.214,bronze);
    }else{
      box(P,0,r,0,w*.68,h*.67,D*.64,tower?lacquer:paint,.89,1,3);
      if(!low){
      box(P,0,r+.327*h,-.326*D,w*.61,h*.242,D*.082,ink,.91);
      box(P,0,r+.63*h,0,w*.79,h*.11,D*.74,marble,.93);
      var span=tower?2:1;
      for(i=-span;i<=span;i++)box(P,i*w*.26/span,r+.293*h,-.369*D,w*.039,.337*h,D*.092,tower?gold:paint,.96);
    }
    }
    if(tower){
      box(P,0,body,0,w*.68,h*.264,D*.68,tile,.74,1,3);
      for(i=-3;i<=3;i++)box(P,i*w*.096,body,-D*.351,w*.026,h*.277,D*.08,lacquer);
      box(P,0,body+.235*h,0,w*.814,h*.063,.78*D,bronze);
      body+=.294*h;
    }
    if(large){
      for(i=-4;i<=4;i++){
        box(P,i*w*.098,body-.106*h,-D*.415,w*.026,h*.091,D*.171,vermilion,1,1.51);
        box(P,i*w*.098,body-.053*h,-D*.438,w*.054,.036*h,D*.124,gold,.99,1.32);
      }
    }
    roof(P,body,w,D,h*(large? .32:tower? .425:.503),kind);
  }
  function perch(d,z,side,w,h,k){
    court(frame(d,z,side,side>0?(z<0?20:24):k===2?29:30),w,h,k,false);
  }
  var out=[[29,16,8],[63,29,10],[91,17,9],[126,31,15,1],[163,18,9],[195,25,12]];
  var outer=[[44,18,10],[102,25,12],[162,37,17,1]];
  var inner=[[72,35,21,1],[113,28,13],[144,24,17],[178,32,12],[222,34,16],[283,22,11],[333,32,12],[401,27,11],[476,34,15]];
  var back=[[59,28,24],[94,23,21,1],[129,27,17],[213,31,16],[305,34,11]];
  function row(data,z,side){
    for(var s=-1;s<=1;s+=2)for(var j=0;j<data.length;j++){
      var a=data[j];
      perch(s*a[0]-(side<0?16:0),z,side,a[1],a[2],a[3]||0);
    }
  }
  perch(0,-6,1,35,14,1);
  row(out,-6,1);if(!low)row(outer,18,1);row(inner,-1,-1);if(!low)row(back,23,-1);
  perch(-16,6,-1,98,43,2);
  // The step profile is sampled where the outer wall intersects a vertical
  // plane. Both footings stay embedded as the arch changes direction.
  function bed(x){
    var a=0,b=end;
    for(var j=0;j<14;j++){
      var m=(a+b)*.5;
      if(at(m,9,0)[0]>x)b=m;else a=m;
    }
    return at(a,9,0)[1];
  }
  function wallSpan(x,y,X,Y,b,B,z,width,c){
    var v=[x,b,z],w=[X,B,z],a=[x,y,z],d=[X,Y,z];
    var u=[x,b,z+width],q=[X,B,z+width],h=[x,y,z+width],k=[X,Y,z+width];
    var o=[(x+X)*.5,(y+Y+b+B)*.25,z+width*.5];
    face(v,w,d,a,o,c,.62,.97);face(u,q,k,h,o,c,.57,.93);
    face(v,u,h,a,o,c,.58,.91);face(w,q,k,d,o,c,.56,.9);
    face(a,h,k,d,o,marble,.91,.97);face(v,u,q,w,o,dark,.59);
  }
  var terraces=[[209,240,294,28,10],[240,276,266,29,12],[276,338,241,64,18],[338,368,187,27,11],
    [368,389,153,18,8],[389,425,122,36,15],[425,454,85,24,10],[454,486,55,25,11],[486,534,23,41,14],[534,578,-8,34,11]];
  function banks(s){
    for(var j=0;j<terraces.length;j++){
      var t=terraces[j],x=t[0],X=t[1],w=X-x,W=t[3],H=t[4],m=s*(x+X)*.5;
      var y=t[2]+(s<0?6*cos(j*2.16):0),z=s*19+(j<2?-14:10)+4.3*cos(j*2.3);
      var b=Math.min(y-15,bed(x)-3),B=Math.min(y-15,bed(X)-3);
      var P=level(m,y,z);
      wallSpan(s*x,y,s*X,y,b,B,z,56,j%3?marble:0xc7b9a5);
      box(P,0,-1.25,27.5,w+.84,1.86,58.7,cream);
      box(P,0,-3.72,.06,w+1.6,1.97,3.29,carved,.92,1.027);
      box(P,0,2.42,.09,w+.62,1.13,2.36,cream);
      var n=W>34?4:2;
      if(!low)for(var k=0;k<=n;k++){
        var A=w*(k/n-.5);
        box(P,A,.2,.06,1.52,3.94,2.48,cream,.99,.78);
        if(k>0&&k<n)box(P,A,-10.7,-.03,2.21,5.71,.73,ink,.78);
        else{
          var h=y-(k===0?(s>0?b:B):(s>0?B:b))-2.63;
          box(P,A,-h-2.52,0,2.67,h,2.43,marble,.93,.78);
        }
      }
      court(level(m,y+.65,z+W*.37+5),W,H,W>34?1:0,true);
      if(!low&&(j===2||j===5||j===8)){
        box(P,0,0,43,w*.92,11.1,22,marble,.86);
        court(level(m+2.15*s,y+11,z+44),w*.66,H*.84,1,true);
      }
    }
  }
  var flights=[[265,232],[295,212],[318,211],[350,149],[378,148],[401,95],[429,95],[458,42],[486,40],[524,-22],[549,-24]];
  function ramp(s,c,y,z,k) {return function(x,h,d){return [s*(c+x),y+x*k+h,z+d];};}
  function stair(s){
    for(var j=1;j<flights.length;j++){
      var l=flights[j-1],r=flights[j],z=s*19-20+1.55*cos(j*2.7),x=l[0],X=r[0],w=X-x,m=(X+x)*.5;
      var y=l[1],Y=r[1],p=(y+Y)*.5;
      var P=ramp(s,m,p,z,(Y-y)/w);
      wallSpan(s*x,y,s*X,Y,Math.min(y-8,bed(x)-2),Math.min(Y-8,bed(X)-2),z,37,j%3?0xcebda2:0xdbceb4);
      box(P,0,-2.3,0,w,2.47,3.7,cream);
      box(P,0,1.33,.23,w,1.96,1.93,cream);
      box(P,0,.2,20,w,2.21,1.74,marble,.96);
      for(var k=-1;k<=1;k++)box(P,k*w*.38,.02,.12,1.94,3.86,2.73,cream);
      if(y-Y<16) court(level(m*s,p,z+11),w*.91,9.1,0,true);
      else {
        var n=8;
        for(var h=0;h<n;h++){
          var a=w*(h/n-.5),b=a+w/n,H=(y-Y)/n;
          face(P(a,.12,1.18),P(a,.12,19.7),P(b,H+.12,19.7),P(b,H+.12,1.18),P(a,-5,9),cream,.91);
          face(P(b,0,1.18),P(b,0,19.7),P(b,H+.12,19.7),P(b,H+.12,1.18),P(a,-3,9),carved,.54,.96);
        }
      }
    }
  }
  banks(-1);banks(1);if(!low){stair(-1);stair(1);}
  // Ridge vegetation and the crossed lintels of the two exposed tower bases.
  function grove(P,x,y,z,r,phase){
    var q=P(x,y,z),up=P(x+.72*r,y+1.6*r,z+.2*r),down=P(x,y-1.32*r,z-.18*r),a,b;
    for(var j=0;j<6;j++){
      var s=j*Math.PI/3+phase, t=s+Math.PI/3;
      a=P(x+cos(s)*1.38*r,y+.17*r*sin(3*s),z+sin(s)*r);
      b=P(x+cos(t)*1.38*r,y+.17*r*sin(3*t),z+sin(t)*r);
      face(a,b,up,null,q,pine,.74,1.02);face(a,b,down,null,q,moss,.84,.53);
    }
  }
  if(!low)for(var sign=-1;sign<=1;sign+=2){
    for(var j=0;j<7;j++){
      var d=sign*(18+52*j+4*cos(5*j+sign)),P=frame(d,0,-1,j>1?37:23);
      var s=sin(1.44*j+sign),r=4.52+2.18*s;
      grove(P,0,1,-8,r,j*4);
      grove(P,-3,3,-10,r*.86,2+j);
    }
    for(var i=2;i<terraces.length;i++){
      var t=terraces[i],x=t[0],w=t[1]-x,y=t[2]+(sign<0?6*cos(i*2.16):0);
      var Q=level(sign*(x+w*.5),y,sign*19+10+4.3*cos(i*2.3)),u=t[2]-bed(x+w*.5);
      if(u>34) {
        box(Q,0,-u*.5,-1.16,w-2.1,1.96,2.4,marble,.87);
        box(Q,0,-u*.5-1.54,-1.04,w-2.3,1.53,2.37,carved,.61);
        for(var n=-1;n<=1;n+=2)box(Q,n*w*.221,-u*.5-12,-.61,w*.11,8.8,1.71,ink,.77);
      }
      grove(Q,w*.347,1.56,4,4.36+sin(i),3.4*i);
    }
  }
  return {v:V,i:I};
  }
  root.LJArch=build(false);root.LJArch.low=build(true);
})(window);
