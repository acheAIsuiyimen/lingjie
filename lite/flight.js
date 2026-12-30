(function(root){
'use strict';
const {sin,cos,abs,min,max,sqrt,hypot,floor,ceil}=Math;
const map=root.LJValley;
const solids=`
precision highp float;
attribute vec3 pos,normal,attr;
uniform highp vec4 model,anim,turn;
uniform highp vec3 eye,forward,right,up;
uniform highp vec2 lens;
uniform mediump float kind;
uniform vec2 follow[5];
varying mediump vec3 N,C;
varying highp vec3 W;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 p=pos,n=normal;
 float t=anim.x;
 C=attr;
 if(kind>3.5){
  if(kind<4.5){
   float r=abs(p.x);
   float beat=t*3.08-r*.64;
   float w=smoothstep(.13,.285,r)*(1.-smoothstep(.06,.3,p.z));
   float bend=.245+.34*sin(beat)+.074*sin(2.*beat+.7);
   mat2 m=rot(sign(p.x)*w*bend);
   vec2 hinge=vec2(sign(p.x)*.13,-.084);
   p.xy=hinge+m*(p.xy-hinge);n.xy=m*n.xy;
   float trail=smoothstep(.25,.96,p.z);
   p.x+=trail*.03*sin(beat-p.z*3.);p.y+=trail*.025*cos(beat-2.*p.z);
  }else if(kind<5.5){
   float z=p.z,front=smoothstep(.13,.65,-z),tail=smoothstep(.105,1.75,z);
   float wave=t*2.46-z*3.18;
   float steer=anim.y*.65;
   float look=.075*sin(1.88*t)+steer;
   float bend=(.088+.125*tail)*sin(wave);
   vec2 h=vec2(0.,-.34);
   mat2 r=rot(front*look);
   p.xz=h+r*(p.xz-h);n.xz=r*n.xz;
   p.y+=front*(.04*cos(t*2.)+.013*sin(z*3.+t*1.8));
   vec2 a=mix(follow[0],follow[1],clamp(2.*z,0.,1.));
   a=mix(a,follow[2],clamp(2.*z-1.,0.,1.));
   a=mix(a,follow[3],clamp(2.*z-2.,0.,1.));
   a=mix(a,follow[4],clamp(2.*z-3.,0.,1.));
   p.xy+=smoothstep(.23,.65,z)*a+vec2(tail*(bend+.17*anim.w),tail*.125*cos(wave*.89));
   float foot=(1.-smoothstep(-.46,-.33,p.y))*smoothstep(.09,.27,abs(p.x));
   p.z+=foot*.055*sin(2.46*t+3.*z+sign(p.x));
  }else{
   float sash=smoothstep(.062,.35,p.z);
   p.x+=sash*(.028*sin(t*4.8-p.z*14.)-anim.y*.08);
   p.y+=sash*.021*cos(4.*t-p.z*10.);
   float top=smoothstep(.09,.38,p.y);
   p.z-=top*(.018*anim.w+.004*cos(2.*t));
  }
  mat2 roll=rot(anim.y+.024*sin(t*1.4)),tip=rot(anim.z);
  p.xy=roll*p.xy;n.xy=roll*n.xy;p.yz=tip*p.yz;n.yz=tip*n.yz;
 }
 mat2 yaw=rot(turn.x);
 p.xz=yaw*p.xz;n.xz=yaw*n.xz;
 W=model.xyz+model.w*p;
 N=n;
 vec3 d=W-eye;
 float dep=dot(d,forward);
 gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,dep*1.00020-.00360,dep);
}`;
const surface=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying mediump vec3 N,C;
varying highp vec3 W;
uniform highp vec3 eye;
uniform vec3 sun,mist,amb,tint,side,axis;
uniform mediump float kind;
uniform float mode,soft,wind;
uniform vec4 tile;
uniform sampler2D tex,sunmap,grain;
float readSun(vec2 uv,float d){
 vec2 v=texture2D(sunmap,uv).ra;
 return smoothstep(-.00018,.00031,d-dot(v,vec2(.996109,.003891)));
}
float visibility(vec3 p,float k){
 if(soft<.5||kind==3.||k<.02)return 1.;
 vec3 q=p-vec3(tile.xy,0.).xzy;
 vec2 uv=vec2(dot(q,side),dot(q,axis))*.18182+.5;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>.499)return 1.;
 uv=uv*.5+tile.zw;
 float d=dot(q,sun)*.1+.5+.00098+.00083*(1.-k);
 vec2 e=vec2(.00034,.000128);
 return .25*(readSun(uv+e,d)+readSun(uv-e,d)+readSun(uv+vec2(e.y,-e.x),d)+readSun(uv-vec2(e.y,-e.x),d));
}
void main(){
 vec3 n=normalize(N),diff=W-eye,dir=normalize(diff);
 float key=dot(n,sun);
 float lit=smoothstep(-.055,.23,key)*(.35+.65*max(0.,key))*visibility(W,key);
 float rim=pow(max(0.,1.-abs(dot(n,dir))),3.);
 float night=step(1.5,mode);
 float gold=1.-abs(1.-mode);
 vec3 col,base;
 float dist=length(diff);
 if(kind<1.5){
   base=C;
   vec2 coord=vec2(W.x+W.z*.63,W.y-W.z*.37);
   vec3 detail=texture2D(grain,coord*1.18).rgb;
   float m=detail.r*.064+detail.g*.061+detail.b*.046-.085;
   if(kind<-.5){
     base*=1.+m*.91;
     float nearDetail=1.-smoothstep(.45,1.73,dist);
     if(nearDetail>.001){
       float horizontal=abs(n.x)>abs(n.z)?W.z:W.x;
       // Glazed tiles, window muntins and the grain of the red columns.
       if(n.y>.50&&n.y<.998&&(C.b>C.r*.88||C.r>C.g*1.19)){
         vec2 uv=vec2(horizontal*85.,W.y*94.);
         float ridge=.5+.5*cos(uv.x*6.283185);
         float valley=smoothstep(.72,1.,ridge);
         base*=1.+(.057-.225*valley-.074*smoothstep(.77,.999,fract(uv.y)))*nearDetail;
       }
       if(abs(n.y)<.1&&C.r>.66&&C.g>.36&&C.b<.49&&C.g<C.r*.88){
         vec2 lattice=abs(fract(vec2(horizontal,W.y)*vec2(84.,61.))-.5);
         base*=1.-.27*nearDetail*smoothstep(.366,.482,max(lattice.x,lattice.y));
       }
       if(C.r>C.g*1.8&&C.b<C.g*.98){
         float lacquer=texture2D(grain,vec2(horizontal*4.,W.y*.211)).g;
         base*=1.+.14*(lacquer-.44)*nearDetail;
       }
     }
     if(W.x< -4.){
       if(C.g>C.r*1.05)base*=.84+.24*detail.g+.17*detail.b;
       if(C.r>C.g*1.15&&C.r<.61&&C.g>C.b*1.15){
         vec3 bark=texture2D(grain,vec2((W.x+W.z*.48)*1.84+detail.r*.013,W.y*.085)).rgb;
         base*=.67+.28*bark.r+.21*bark.g+.18*bark.b;
       }
     }
   }else if(kind<.5){
     float stone=(W.z<.32?1.:0.)*smoothstep(.46,.72,C.b)*step(.5,abs(n.z));
     vec2 cut=vec2(atan(W.y,abs(W.x))*37.,length(W.xy)*84.);
     cut.x+=.5*mod(floor(cut.y),2.);
     vec2 seam=abs(fract(cut)-.5);
     float groove=smoothstep(.451,.495,max(seam.x,seam.y))*(1.-smoothstep(.34,1.24,dist));
     base*=1.+m-.115*stone*groove;
   }else{
     vec2 q=vec2(dot(W,vec3(.956,.08,.558)),dot(W,vec3(-.66,.751,.73)));
     vec3 noise=texture2D(grain,q*.79).rgb;
     float cover=smoothstep(.445,.647,noise.r*.53+.22*noise.g+.25*noise.b+.26*n.y);
     vec3 striation=texture2D(grain,vec2(W.x*.78-W.z*.68+W.y*.086,W.y*.14+W.z*.057)).rgb;
     float crag=smoothstep(.24,.71,.65*striation.r+.35*striation.g);
     base=mix(base*1.08,vec3(.114,.241,.153),cover)*(1.+m*1.3+.36*(noise.r-.5))*(.787+.35*crag);
     lit*=.77+.34*crag;
   }
 }else{
   base=texture2D(tex,C.xy).rgb;
 }
 vec3 fill=amb*(.81+.273*n.y)+vec3(.084,.055,.045)*max(0.,-n.y);
 if(kind>3.5){
    vec3 bounce=fill*.86+.163;
    col=base*(bounce+tint*(.156+.646*lit))+rim*tint*(.042+.116*lit);
    col*=mix(vec3(1.),vec3(.83,.90,1.02),night);
    col+=.027*pow(max(0.,dot(reflect(dir,n),sun)),15.);
 }else{
    vec3 direct=tint*lit*(.84-.13*night-.063*gold);
    col=base*(fill+direct)+tint*(.025*rim+.03*lit);
    if(kind<.5||kind==2.){
       float trim=smoothstep(.142,.31,base.r-base.b);
       col+=trim*vec3(1.,.51,.109)*(.044*lit+night*.22);
       col+=tint*smoothstep(.5,.89,base.r)*pow(max(0.,dot(reflect(dir,n),sun)),23.)*.064;
    }
    if(kind<-.5){
      if(distance(C,vec3(47.,121.,144.)/255.)<.009){
        vec2 uv=W.xz;
        vec3 n1=texture2D(grain,uv*vec2(.43,.97)+wind*vec2(.009,-.006)).rgb;
        vec3 n2=texture2D(grain,uv*vec2(.7,1.4)-wind*.011).rgb;
        vec3 surf=normalize(vec3(.082*(n1.g-n2.b),1.,.074*(n1.r-n2.g)));
        vec3 rd=reflect(dir,surf);
        float fres=pow(1.-clamp(dot(-dir,surf),0.,1.),3.);
        vec3 refl=mix(mist,tint,.15+max(0.,rd.y)*.22);
        float sparkle=pow(max(0.,dot(rd,sun)),126.);
        col=mix(base*(fill+direct)*.83,refl*(.58+.38*lit),.14+.73*fres)+tint*(sparkle*.77+.069*n1.r*n2.g)*lit;
        // The red bridge and two lit quays in the canal have known planes.
        // Intersect a disturbed reflection ray instead of redrawing the city.
        if(W.x>4.){
          vec3 p=W-vec3(6.,0.,-.25);
          vec3 dirW=normalize(rd+vec3(.022*(n1.b-.5),.026*(n2.r-.5),.029*(n1.g-.5)));
          float shore=(sign(dirW.z)*.328-p.z)/(abs(dirW.z)<.001?.001:dirW.z);
          vec3 wall=p+dirW*shore;
          float horizon=1.-smoothstep(1.4,1.715,abs(wall.x));
          float reflection=(1.-smoothstep(.184,.327,wall.y))*horizon*step(0.,shore);
          float pool=pow(.5+.5*cos(wall.x*38.5),6.);
          vec3 house=mix(vec3(.079,.116,.152),vec3(.255,.137,.090),lit);
          float glint=pool*(.47+.89*n2.b)*smoothstep(.018,.14,wall.y);
          house+=vec3(1.,.569,.154)*glint*(.29+.72*night+.48*gold);
          col=mix(col,house,.61*reflection);
          float crossing=-p.x/(abs(dirW.x)<.001?.001:dirW.x);
          vec3 bridge=p+dirW*crossing;
          float arch=.255-.216*pow(abs(bridge.z)/.361,2.);
          float width=.062+.027*n2.g;
          float echo=(1.-smoothstep(.045,width,abs(bridge.y-arch)))*step(0.,crossing)*(1.-smoothstep(.32,.37,abs(bridge.z)));
          col=mix(col,vec3(.55,.173,.085)*(.55+.6*lit),.69*echo);
        }
        float fleck=smoothstep(.59,.95,n1.r*.38+.22*n1.g+.4*n2.r);
        col+=vec3(.98,.68,.34)*fleck*(.24+.45*night)*smoothstep(.05,.35,abs(W.z+.25));
      }else if(distance(C,vec3(166.,216.,235.)/255.)<.009){
        vec2 uv=vec2((W.x+.56*W.z)*3.76,W.y*.47+wind*.22);
        vec3 fall=texture2D(grain,uv).rgb;
        float spray=.6*fall.r+.27*fall.g+.13*fall.b;
        col=mix(col,mist,.54)+(.02+.35*spray)*tint;
        col+=.083*pow(.5+.5*sin(uv.x*103.+fall.g),3.);
      }else if(C.r>.88&&C.g>.42&&C.g<.89&&C.b<.49){
        col+=vec3(1.,.53,.19)*(.042+.14*gold+.47*night)*(.96+.047*sin(wind*2.+W.z*104.));
      }
    }
    if(kind==3.){
       col=base*(fill*1.22+tint*(.093+.81*lit))*(.53+.76*C.z)+rim*vec3(.88,.667,.35)*.148;
       col+=vec3(.18,.103,.05)*night*max(0.,-n.x);
    }
    float depth=1.-exp(-dist*(.047+.009*gold)-.009*dist*dist);
    float fog=(1.-smoothstep(-.926,.036,W.y))*.88;
    if(kind==3.)fog+=.42*(1.-smoothstep(1.31,1.82,W.y));
    col=mix(col,mist,clamp(depth+fog*(1.-depth),0.,1.));
 }
 gl_FragColor=vec4(col,1.);
}`;
const quad=`
precision highp float;
attribute vec2 pos;
uniform vec3 right,up,forward;
uniform vec2 lens;
varying highp vec3 ray;
void main(){
 ray=forward+right*(pos.x/lens.x)+up*(pos.y/lens.y);
 gl_Position=vec4(pos,1.,1.);
}`;
const backdrop=`
precision highp float;
uniform sampler2D west,east;
uniform vec3 sun,tint;
uniform float mode,wind;
varying highp vec3 ray;
void main(){
 vec3 d=normalize(ray);
 float u=fract(.5+atan(d.x,-d.z)*.1591549431);
 float band=smoothstep(.015,.15,d.y)*(1.-smoothstep(.52,.81,d.y));
 float fixedLight=1.-smoothstep(.76,.962,dot(d,sun));
 u=fract(u+(.009*sin(.11*wind)+.004*sin(.17*wind+7.*d.y))*band*fixedLight);
 vec2 uv=vec2((fract(2.*u)*2046.+1.)/2048.,.5-asin(clamp(d.y,-1.,1.))*.3183098862);
 vec3 sky=u<.5?texture2D(west,uv).rgb:texture2D(east,uv).rgb;
 float l=max(0.,dot(d,sun));
 sky+=tint*(.053*pow(l,12.)+.087*pow(l,61.));
 gl_FragColor=vec4(sky,1.);
}`;
const bank=`
precision highp float;
attribute vec3 pos;
attribute vec2 uv;
attribute float fade;
uniform vec3 eye,right,up,forward;
uniform vec2 lens;
varying mediump vec2 st;
varying mediump float alpha;
void main(){
 vec3 d=pos-eye;
 float dep=dot(d,forward);
 gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,dep*1.00020-.00360,dep);
 st=uv;alpha=fade;
}`;
const vapor=`
precision mediump float;
uniform vec3 mist,tint;
uniform float mode,dir,wind;
uniform sampler2D tex;
varying mediump vec2 st;
varying mediump float alpha;
void main(){
 vec2 edge=fract(st*2.);
 vec2 shift=.009*edge*(1.-edge)*vec2(sin(wind*.34+st.y*43.),cos(wind*.46+st.x*35.));
 vec3 v=texture2D(tex,st+shift).rgb;
 float feather=smoothstep(.0,.092,min(min(edge.x,1.-edge.x),min(edge.y,1.-edge.y)));
 float a=smoothstep(.015,1.,v.r)*alpha*feather;
 float beam=mix(v.b,v.g,dir)/max(.055,v.r);
 vec3 shade=mist*vec3(.83,.821,.862)+.025;
 vec3 light=mix(vec3(1.,.99,.985),vec3(1.,.942,.79),1.-abs(1.-mode));
 if(mode>1.5)light=vec3(.52,.613,.85);
 gl_FragColor=vec4(mix(shade,light,min(1.,beam*1.14+.086)),a);
}`;
const relief=`
precision mediump float;
uniform vec3 mist,tint;
uniform float mode;
uniform sampler2D tex;
varying mediump vec2 st;
varying mediump float alpha;
void main(){
 vec4 px=texture2D(tex,st);
 if(px.a<.01)discard;
 vec3 c=px.rgb*(.44+.62*tint)*mix(vec3(1.),vec3(.54,.57,.73),step(1.5,mode));
 gl_FragColor=vec4(mix(mist,c,alpha),px.a*min(1.,alpha*1.85)*(1.-smoothstep(.805,.99,fract(st.y*3.))*.75));
}`;
const circle=`
precision mediump float;
varying mediump vec2 st;
varying mediump float alpha;
uniform float mode;
void main(){
 vec2 v=(st-.5)*2.;
 float d=length(v),phi=atan(v.x,v.y);
 float edge=abs(d-.717);
 float line=1.-smoothstep(.001,.008,edge);
 float inner=1.-smoothstep(.001,.006,abs(d-.667));
 float petal=1.-smoothstep(.001,.005,abs(d-.632-.026*sin(phi*24.)));
 float flame=exp(-edge*14.)*.26+.86*line+.38*inner+.17*petal+.062*(1.-smoothstep(.2,.8,d));
 gl_FragColor=vec4(vec3(1.,.7,.31),flame*alpha);
}`;
function program(g,a,b){
 const p=g.createProgram();
 for(const pair of [[g.VERTEX_SHADER,a],[g.FRAGMENT_SHADER,b]]){
  const s=g.createShader(pair[0]);g.shaderSource(s,pair[1]);g.compileShader(s);
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
  g.attachShader(p,s);g.deleteShader(s)
 }
 g.bindAttribLocation(p,0,'pos');g.bindAttribLocation(p,1,'normal');g.bindAttribLocation(p,2,'attr');
 g.bindAttribLocation(p,1,'uv');g.bindAttribLocation(p,2,'fade');
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
 const u={p:p};
 for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
   let name=g.getActiveUniform(p,i).name;
   u[name.split('[')[0]]=g.getUniformLocation(p,name)
 }
 return u
}
function normalize(a){const d=hypot(a[0],a[1],a[2]);return a.map(x=>x/d)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
const sun=[[-.55,.643,.574],[.709,.252,.588],[-.024,.452,-.967]].map(normalize);
const mist=[[.542,.698,.846],[.987,.735,.60],[.166,.224,.374]];
const amb=[[.329,.415,.533],[.378,.316,.378],[.335,.399,.581]];
const tint=[[1.038,.96,.828],[1.16,.707,.394],[.78,.882,1.098]];
const axes=sun.map(s=>normalize(cross([0,1,0],s))),vertical=sun.map((s,i)=>cross(s,axes[i]));
// Rasterise the immutable bridge and gate just once for the selected sun.
// Two channels store linear light-space depth. No GPU readback or second per-frame pass.
function lightAtlas(zone){
 const n=1536,r=n/2,u=axes[zone],v=vertical[zone],d=sun[zone],depth=new Uint16Array(n*n);
 function add(src,stride,model,tile){
  const ox=tile%2*r,oy=floor(tile/2)*r;
  let vs=src.v,idx=src.i,P=new Float32Array(3*vs.length/stride);
  for(let a=0,i=0;a<vs.length;a+=stride,i+=3){
    const x=vs[a]*.0001*model[3]+model[0],y=vs[a+1]*.0001*model[3]+model[1],z=vs[a+2]*.0001*model[3]+model[2];
    P[i]=(x*u[0]+y*u[1]+z*u[2])*(r/5.5)+r*.5-.5+ox;
    P[i+1]=(x*v[0]+y*v[1]+z*v[2])*(r/5.5)+r*.5-.5+oy;
    P[i+2]=(x*d[0]+y*d[1]+z*d[2])*6553.5+32767.5;
  }
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
   let x=P[a],y=P[a+1],z=P[a+2],m=P[b]-x,l=P[b+1]-y,f=P[c]-x,h=P[c+1]-y;
   let det=m*h-l*f;if(abs(det)<.001)continue;
   let x0=max(ox,ceil(min(x,P[b],P[c]))),x1=min(ox+r-1,floor(max(x,P[b],P[c])));
   let y0=max(oy,ceil(min(y,P[b+1],P[c+1]))),y1=min(oy+r-1,floor(max(y,P[b+1],P[c+1])));
   for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
    let q=((k-x)*h-(j-y)*f)/det,t=((j-y)*m-(k-x)*l)/det;
    if(q<0||t<0||t+q>1)continue;
    let id=j*n+k;
    depth[id]=max(depth[id],z+q*(P[b+2]-z)+t*(P[c+2]-z))
   }
  }
 }
 const origin=[0,0,0,1];
 add(root.LJArch,9,origin,0);add(root.LJVeranda,9,origin,0);add(root.LJGate,8,map.gate,0);
 map.regions.forEach((a,i)=>{for(const part of (a.mesh.parts||[a.mesh]))add(part,9,origin,i+1)});
 let bytes=new Uint8Array(n*n*2);
 for(let i=0;i<depth.length;i++){bytes[2*i]=depth[i]>>8;bytes[2*i+1]=depth[i]&255}
 return bytes
}
function noise(){
 const bytes=new Uint8Array(256*256*3);let s=4839;
 for(let k=0;k<3;k++){
   const n=16<<2*k,grid=new Float32Array(n*n);
   for(let i=0;i<n*n;i++)grid[i]=(s=s*16807%2147483647)*255/2147483647;
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
     let a=x*n/256,b=y*n/256,i=floor(a),j=floor(b),p=(i+1)%n,q=(j+1)%n;
     a-=i;b-=j;a=a*a*(3-2*a);b=b*b*(3-2*b);
     bytes[3*(256*y+x)+k]=(grid[n*j+i]*(1-a)+grid[n*j+p]*a)*(1-b)+(grid[n*q+i]*(1-a)+grid[n*q+p]*a)*b
   }
 }
 return bytes
}
// Small clusters are rooted at points on the actual triangle surface.
// Pre-bake their leaf silhouettes once, then send the visible crowns as one batch.
function trees(){
 const atlas=document.createElement('canvas');atlas.width=atlas.height=256;
 const g=atlas.getContext('2d'),data=[];
 let seed=93071;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let j=0;j<4;j++){
   g.save();g.translate(64+j%2*128,64+floor(j/2)*128);g.fillStyle='#554b34';
   g.fillRect(-2,0,4,51);
   for(let k=0;k<56;k++){
     let phi=rand()*6.283,r=sqrt(rand()),x=cos(phi)*43*r,y=sin(phi)*37*r-8;
     let d=rand()*.36+.49-y*.005-x*.003;
     for(let i=0;i<59;i++){
       const a=rand()*6.283,h=sqrt(rand()),b=x+cos(a)*13*h,c=y+sin(a)*12*h;
       let light=d*(.76+rand()*.35-.33*sin(a)*h);
       g.fillStyle='rgb('+floor(99*light)+','+floor(132*light)+','+floor(76*light)+')';
       g.beginPath();g.arc(b,c,1+rand()*3,0,6.283);g.fill()
     }
   }
   g.restore()
 }
 const v=map.rocks.v;
 for(let i=0;i<1045;i++){
   let index=(floor(rand()*14)*360+floor(rand()*90))*27;
   const a=rand(),b=rand()*(1-a),c=1-a-b;
   const x=(a*v[index]+b*v[index+9]+c*v[index+18])*.0001;
   const y=(a*v[index+1]+b*v[index+10]+c*v[index+19])*.0001;
   const z=(a*v[index+2]+b*v[index+11]+c*v[index+20])*.0001;
   let size=.052+rand()*.117;
   if(abs(z+2.58)<.34&&abs(x+1.63)<.87||abs(z)<.17&&abs(x)<1.86)continue;
   data.push([x,y+size*.165,z,size,.8+rand()*.36])
 }
 map.regions.forEach((a,i)=>{
   if(a.mesh.trees)for(const q of a.mesh.trees)data.push([q[0]+a.model[0],q[1],q[2]+a.model[2],q[3],q[4],q[5]||0,i+1])
 });
 return {img:atlas,data:data}
}
const leaf=`
precision mediump float;
uniform vec3 mist,tint;
uniform sampler2D tex;
uniform float mode;
varying mediump vec2 st;
varying mediump float alpha;
void main(){
 vec4 f=texture2D(tex,st);
 if(f.a<.49)discard;
 vec3 c=f.rgb*(.55+.62*tint)*vec3(.78,.877,.899);
 if(alpha<0.)c=mix(vec3(.69,.451,.406),vec3(1.,.984,.903),smoothstep(.14,.55,f.g))*tint;
 c*=1.-.59*step(1.5,mode);
 gl_FragColor=vec4(mix(c,mist,1.-abs(alpha)),1.);
}`;

function build(gl,images,low){
 const unit=gl.TEXTURE0,tex=gl.TEXTURE_2D,buf=gl.ARRAY_BUFFER,idx=gl.ELEMENT_ARRAY_BUFFER;
 const sky=program(gl,quad,backdrop),scene=program(gl,solids,surface),fog=program(gl,bank,vapor),halo=program(gl,bank,circle),tiers=program(gl,bank,relief);
 const resources=[];
 function buffer(type,a,dynamic){
   let b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,a,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
   resources.push(b);return b
 }
 function use(i,t){gl.activeTexture(unit+i);gl.bindTexture(tex,t)}
 function texture(repeat){
   let t=gl.createTexture();use(0,t);
   gl.texParameteri(tex,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
   gl.texParameteri(tex,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
   gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t
 }
 const resize=document.createElement('canvas');
 function load(t,img,dim,mip){
   if(img.width>dim){
     resize.width=dim;resize.height=Math.round(dim*img.height/img.width);
     resize.getContext('2d').drawImage(img,0,0,resize.width,resize.height);img=resize
   }
   use(0,t);gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(mip&&!low){gl.generateMipmap(tex);gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
   if(img===resize){resize.width=resize.height=1}
 }
 function object(o,stride,limit){
   let v=new Float32Array(o.v.length);
   for(let j=0;j<v.length;j++){
    let k=j%stride;
    v[j]=o.v[j]/(k<3?1e4:k<6?127:stride===8||(o===root.LJVow||o===root.LJLotus||o===root.LJVigil)&&k<8?1e4:255)
   }
   if(v.length/stride>65535)throw Error('mesh index range');
   let vb=buffer(buf,v),ib=buffer(idx,new Uint16Array(o.i)),count=limit||o.i.length;
   const draw=function(kind,material,model,yaw){
     gl.uniform4fv(scene.model,model);gl.uniform4f(scene.turn,yaw,0,0,0);gl.uniform1f(scene.kind,kind);
     use(0,material);gl.bindBuffer(buf,vb);gl.bindBuffer(idx,ib);
     for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2&&stride===8?2:3,gl.FLOAT,false,stride*4,i*12);
     gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
   }
   draw.cost=count/3;return draw
 }
 function group(o){
   const list=(o.parts||[o]).map(m=>object(m,9));
   const draw=(k,t,m,a)=>list.forEach(b=>b(k,t,m,a));
   draw.cost=list.reduce((n,b)=>n+b.cost,0);return draw
 }
 const hull=object(root.LJArch.low,9),fineHull=low?hull:object(root.LJArch,9);
 const cliff=object(low?map.coarse:map.rocks,9);
 const palace=object(root.LJGate,8,root.LJGate.lowCount),fineGate=low?palace:object(root.LJGate,8);
 const statues=[root.LJVow,root.LJLotus,root.LJVigil].map(m=>object(m,9));
 const sectors=map.regions.map(a=>({near:low?null:group(a.mesh),far:group(a.mesh.low)}));
 const crane=object(root.LJCrane,8),dragon=object(low?root.LJDragon.low:root.LJDragon,8);
 const mounted=[object(root.LJCrane.rider,8),object(root.LJDragon.rider,8)];
 const grain=texture(true);gl.texImage2D(tex,0,gl.RGB,256,256,0,gl.RGB,gl.UNSIGNED_BYTE,noise());
 gl.generateMipmap(tex);gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const shadow=texture(false);gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 if(low)gl.texImage2D(tex,0,gl.LUMINANCE_ALPHA,1,1,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,new Uint8Array(2));
 const pavilion=object(root.LJVeranda,9),pines=program(gl,bank,leaf);
 const forest=trees(),leaves=new Float32Array(forest.data.length*36),vines=buffer(buf,leaves,true);
 const mat={leaf:texture(false)};load(mat.leaf,forest.img,256,true);
 for(let id of ['stone','lotus','vigil','tiers','cloud','rider','gate','mount','a','b'])mat[id]=texture(false);
 for(let k of ['stone','lotus','vigil'])load(mat[k],images[k],low?512:1024);
 load(mat.tiers,images.tiers,low?768:1024);
 load(mat.gate,images.gate,low?1024:1280);load(mat.cloud,images.cloud,1024);
 load(mat.rider,images.rider,1024,true);
 const screen=buffer(buf,new Float32Array([-1,-1,1,-1,-1,1,1,1]));
 const floats=new Float32Array(6*6*map.banks.length),bill=buffer(buf,floats,true);
 const identity=[0,0,0,1],model=new Float32Array(4),ordered=[];
 let mount=-1,zone=-1;
 const X=[-1,1,-1,-1,1,1],Y=[1,1,-1,-1,1,-1];
 function setZone(z,pano){
  if(zone===z)return;
  load(mat.a,pano[0],low?1024:1664);load(mat.b,pano[1],low?1024:1664);
  if(!low){
   use(0,shadow);
   gl.texImage2D(tex,0,gl.LUMINANCE_ALPHA,1536,1536,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,lightAtlas(z));
  }
  zone=z
 }
 function setMount(m){
   if(mount!==m){load(mat.mount,m?images.long:images.crane,1024,true);mount=m}
 }
 function camera(p,s){
   gl.useProgram(p.p);gl.uniform2f(p.lens,s.fx,s.fy);
   gl.uniform3fv(p.forward,s.F);gl.uniform3fv(p.right,s.R);gl.uniform3fv(p.up,s.U);
   if(p.wind)gl.uniform1f(p.wind,s.t);
   if(p.eye)gl.uniform3fv(p.eye,s.eye);
   if(p.mode)gl.uniform1f(p.mode,zone);
   if(p.tint)gl.uniform3fv(p.tint,tint[zone]);
   if(p.sun)gl.uniform3fv(p.sun,sun[zone]);
   if(p.mist)gl.uniform3fv(p.mist,mist[zone])
 }
 const shown=[false,false,false,false];
 function renderTrees(s){
   let j=0;
   for(let i=0;i<forest.data.length;i+=low?2:1){
    const q=forest.data[i];
    if(!shown[q[6]||0])continue;
    let x=q[0]-s.eye[0],y=q[1]-s.eye[1],z=q[2]-s.eye[2],d=x*s.F[0]+y*s.F[1]+z*s.F[2];
    if(d<.061||abs(x*s.R[0]+z*s.R[2])>d/s.fx+.12||abs(x*s.U[0]+y*s.U[1]+z*s.U[2])>d/s.fy+.12)continue;
    const a=max(.28,1.-d*.079-max(0,-q[1])*.7),r=q[3]*.55;
    for(let k=0;k<6;k++){
     const w=X[k]*r,h=Y[k]*r*q[4];
     leaves[j++]=q[0]+w*s.R[0]+h*s.U[0];leaves[j++]=q[1]+h*s.U[1];leaves[j++]=q[2]+w*s.R[2]+h*s.U[2];
     leaves[j++]=(i%2)*.5+.25+.247*X[k];leaves[j++]=((i>>1)%2)*.5+.25-.247*Y[k];leaves[j++]=q[5]?-a:a
    }
   }
   if(!j)return;
   camera(pines,s);use(0,mat.leaf);gl.uniform1i(pines.tex,0);
   gl.bindBuffer(buf,vines);gl.bufferSubData(buf,0,leaves.subarray(0,j));
   for(let i=0;i<3;i++)gl.vertexAttribPointer(i,3-i,gl.FLOAT,false,24,i===2?20:i*12);
   gl.drawArrays(gl.TRIANGLES,0,j/6)
 }

 function sprites(s){
   gl.bindBuffer(buf,bill);
   for(let i=0;i<3;i++)gl.vertexAttribPointer(i,3-i,gl.FLOAT,false,24,i===2?20:i*12);
   gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
   let idx=0;
   function upload(){
     if(!idx)return;
     gl.bufferSubData(buf,0,floats.subarray(0,idx));gl.drawArrays(gl.TRIANGLES,0,idx/6);idx=0
   }
   // The three front sculptures retain real geometry near the player. Distant
   // terraces use the same sculptures baked from three directions.
   const visible=[];
   const pitch=max(0,min(1,(s.F[1]-.21)/.371)),skyMix=pitch*pitch*(3.-2.*pitch);
   for(const a of entourage){
     const m=a.model,r=m[3],x=m[0]-s.eye[0],y=m[1]+3.5*r-s.eye[1],z=m[2]-s.eye[2];
     a.depth=x*s.F[0]+y*s.F[1]+z*s.F[2];if(a.depth<.03||a.depth>17.84)continue;
     if(abs(x*s.R[0]+z*s.R[2])>a.depth/s.fx+5*r||abs(x*s.U[0]+y*s.U[1]+z*s.U[2])>a.depth/s.fy+5*r)continue;
     a.fade=a.row<0?max(.27,1.-a.depth*.105):(.58-.075*a.row)*min(1,(17.84-a.depth)*.8)*skyMix;
     if(a.fade<.01)continue;
     visible.push(a)
   }
   visible.sort((a,b)=>b.depth-a.depth);
   function plate(a,ring){
     const m=a.model,r=m[3],row=a.k,c=cos(a.angle),sn=sin(a.angle),real=a.real;
     let col=a.col;
     if(a.row<0){
       const az=Math.atan2(s.eye[0]-m[0],s.eye[2]-m[2])-a.angle;
       col=sin(az)>.36?2:sin(az)<-.36?0:1
     }
     for(let i=0;i<6;i++){
        const u=X[i],v=Y[i],x=r*(ring?3.22:3.82)*u,y=r*((ring?1.94:0)+(ring?3.22:3.82)*v);
        if(real){
           floats[idx++]=m[0]+x*c-1.32*r*sn;floats[idx++]=m[1]+3.5*r+y;floats[idx++]=m[2]-x*sn-1.32*r*c
        }else{
           floats[idx++]=m[0]+x*s.R[0]+y*s.U[0];floats[idx++]=m[1]+3.5*r+y*s.U[1];floats[idx++]=m[2]+x*s.R[2]+y*s.U[2]
        }
        floats[idx++]=ring?.5+.5*u:(col+.5+.498*u)/3;
        floats[idx++]=ring?.5+.5*v:(row+.5-.498*v)/3;
        floats[idx++]=ring?(real?.51:a.fade*.51):a.fade
     }
   }
   camera(halo,s);for(const a of visible)plate(a,true);upload();
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   camera(tiers,s);use(0,mat.tiers);gl.uniform1i(tiers.tex,0);
   for(const a of visible)if(!a.real)plate(a,false);
   upload();
   camera(fog,s);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.uniform1f(fog.dir,.5-.5*(s.R[0]*sun[zone][0]+s.R[2]*sun[zone][2]));
   use(0,mat.cloud);gl.uniform1i(fog.tex,0);
   ordered.length=0;
   for(let i=0;i<map.banks.length;i++){
    if(map.banks[i].sky&&skyMix<.006)continue;
    if(low&&i%2&&!map.banks[i].sky&&!map.banks[i].altar)continue;
    let q=map.banks[i],t=s.t*(.092+.019*q.b),flow=t+q.phase;
    let x=q.x+min(.421,.18*q.w)*sin(flow)-s.eye[0],y=q.y+.033*cos(t*1.37+q.phase)-s.eye[1],z=q.z+.147*sin(flow*.76)-s.eye[2];
    q.depth=x*s.F[0]+y*s.F[1]+z*s.F[2];
    if(q.depth<.054||abs(x*s.R[0]+z*s.R[2])>q.w*.51+q.depth/s.fx||abs(x*s.U[0]+y*s.U[1]+z*s.U[2])>q.h*.55+q.depth/s.fy)continue;
    q.dx=x+s.eye[0];q.dy=y+s.eye[1];q.dz=z+s.eye[2];ordered.push(q)
   }
   ordered.sort((a,b)=>b.depth-a.depth);
   let j=0;
   for(let q of ordered){
     const clearWater=abs(s.x)>4.1&&abs(s.z)<2.38&&abs(q.dx)>3.87&&q.y<.8;
     const f=q.a*(q.sky?skyMix:clearWater?.37:1.)*min(1,(q.depth-.054)*2.4)*max(0,1-.097*max(0,q.depth-8.));
     for(let i=0;i<6;i++){
       let x=q.w*.5*X[i],y=q.h*.5*Y[i];
       floats[j++]=q.dx+x*s.R[0]+y*s.U[0];floats[j++]=q.dy+y*s.U[1];floats[j++]=q.dz+x*s.R[2]+y*s.U[2];
       floats[j++]=.5*(q.b%2)+.25+.249*X[i];floats[j++]=.5*floor(q.b/2)+.25-.248*Y[i];floats[j++]=f
     }
   }
   if(j){gl.bufferSubData(buf,0,floats.subarray(0,j));gl.drawArrays(gl.TRIANGLES,0,j/6)}
   gl.disable(gl.BLEND);gl.depthMask(true)
 }
 const entourage=map.statues.map((a,i)=>({k:i,row:-1,model:a.model,angle:a.angle})).concat(map.skyRows);
 const stones=[mat.stone,mat.lotus,mat.vigil];
 function visible(s,x,y,z,r){
   const d=x*s.F[0]+y*s.F[1]+z*s.F[2];
   return d>-r&&abs((x*s.R[0]+z*s.R[2])*s.fx)<d+r*sqrt(s.fx*s.fx+1)&&
     abs((x*s.U[0]+y*s.U[1]+z*s.U[2])*s.fy)<d+r*sqrt(s.fy*s.fy+1)
 }
 // Reserve all transparent layers and the active mount first. Give the
 // closest landmarks an inexpensive mesh, then spend any surplus nearby.
 function scenery(s){
   let remain=(low?50000:100000)-2*(ceil(forest.data.length/(low?2:1))+map.banks.length+entourage.length*2)-12;
   if(!s.clean&&!s.occluded)remain-=(mount?dragon:crane).cost+mounted[mount].cost;
   const candidates=[];shown.fill(false);
   function offer(center,radius,range,mesh,detail,kind,texture,model,groupId,statue){
     const x=center[0]-s.eye[0],y=center[1]-s.eye[1],z=center[2]-s.eye[2],d=hypot(x,y,z);
     if(d>range||!visible(s,x,y,z,radius))return;
     candidates.push({d:d,order:d-radius*.65,mesh:mesh,detail:detail,texture:texture,model:model,kind:kind,g:groupId||0,statue:statue})
   }
   offer([0,.31,0],2.27,7.7,hull,fineHull,0,grain,identity);
   offer([-.33,-.38,-.21],3.76,8.6,cliff,null,1,grain,identity);
   offer([-1.25,.36,2.54],1.01,5.4,pavilion,null,0,grain,identity);
   offer([-1.63,.64,-2.58],1.12,7.4,palace,fineGate,2,mat.gate,map.gate);
   for(let k=0;k<3;k++){
     const a=entourage[k],m=a.model;a.real=false;
     offer([m[0],m[1]+3.5*m[3],m[2]],1.31,low?3.95:5.92,statues[k],null,3,stones[k],m,0,a);
     const b=map.regions[k],j=b.model,t=sectors[k];
     offer([j[0],.57,j[2]],2.26,low?4.85:6.56,t.far,t.near,-1,grain,j,k+1)
   }
   candidates.sort((a,b)=>a.order-b.order);
   for(const a of candidates){
     if(a.mesh.cost>remain)continue;
     remain-=a.mesh.cost;a.visible=true;
     if(a.statue)a.statue.real=true;
     if(a.kind===1||a.g)shown[a.g]=true
   }
   for(const a of candidates){
     if(!a.visible)continue;
     if(a.detail&&a.d<4.95&&a.detail.cost-a.mesh.cost<=remain){
       remain-=a.detail.cost-a.mesh.cost;a.mesh=a.detail
     }
     gl.uniform4f(scene.tile,a.g?a.model[0]:0,a.g?a.model[2]:0,.5*(a.g%2),.5*floor(a.g/2));
     a.mesh(a.kind,a.texture,a.model,a.statue?-a.statue.angle:0)
   }
   gl.uniform4f(scene.tile,0,0,0,0)
 }
 function draw(s,W,H){
   gl.viewport(0,0,W,H);gl.clearColor(.34,.57,.8,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.enableVertexAttribArray(0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
   camera(sky,s);
   use(0,mat.a);use(1,mat.b);gl.uniform1i(sky.west,0);gl.uniform1i(sky.east,1);
   gl.bindBuffer(buf,screen);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);gl.enable(gl.DEPTH_TEST);
   camera(scene,s);gl.uniform3fv(scene.amb,amb[zone]);gl.uniform3fv(scene.axis,vertical[zone]);gl.uniform3fv(scene.side,axes[zone]);
   gl.uniform1f(scene.soft,low?0:1);gl.uniform1i(scene.tex,0);
   use(1,shadow);use(2,grain);gl.uniform1i(scene.sunmap,1);gl.uniform1i(scene.grain,2);
   gl.uniform4f(scene.anim,s.t,s.bank,s.tilt,s.speed);gl.uniform2fv(scene.follow,s.follow);
   scenery(s);
   if(!s.clean&&!s.occluded){
     model[0]=s.x;model[1]=s.y+s.bob;model[2]=s.z;model[3]=s.size;
     if(mount===0)crane(4,mat.mount,model,s.yaw);else dragon(5,mat.mount,model,s.yaw);
     mounted[mount](6,mat.rider,model,s.yaw)
   }
   renderTrees(s);sprites(s);
 }
 function release(){
   resources.forEach(b=>gl.deleteBuffer(b));
   Object.keys(mat).forEach(k=>gl.deleteTexture(mat[k]));
   [shadow,grain].forEach(t=>gl.deleteTexture(t));
   [sky,scene,fog,halo,pines,tiers].forEach(p=>gl.deleteProgram(p.p))
 }
 return {draw:draw,setZone:setZone,setMount:setMount,release:release}
}
root.LJFlight=build
})(window);
