import * as T from 'three'

// A real, finite vanishing point through the gate. Even the nearest ridge
// stays beyond the explorable area (z <= 835). Positions are in metres.
export function outerPalace(scene,sky){
 let seed=4728
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const P=[],C=[],I=[],K=[],{sin,cos,PI,abs,pow}=Math
 const palette=[0x64727c,0x9c4a30,0x404452,0xe3b873,0xcac2ad,0x283c3b,0x71391d,0xc08747].map(v=>new T.Color(v))
 function point(p,id,a=1){
  P.push(...p)
  const c=palette[id];C.push(c.r*a,c.g*a,c.b*a)
  K.push(id);return K.length-1
 }
 function quad(id,a,b,c,d,v=1){
  const n=point(a,id,v);point(b,id,v);point(c,id,v);point(d,id,v)
  I.push(n,n+1,n+2,n,n+2,n+3)
 }
 const branches=[]
 function rock(x,z,top,w,t,dx,n=18){
  if(x< -156||(z>2215&&x<411))return
  // Coherent rock columns persist between ledges. The former last ring
  // was a horizontal n-gon on every peak, and the random displacement
  // was larger than the spacing of the top three courses.
  const base=-445,k=K.length,phase=random()*8,spire=n<=14
  const layers=[0,.21,.38,.53,.64,.73,.81,.87,.914,.954,.973,.989,1]
  const radius=spire?[1.81,1.45,1.18,1.06,1.13,.95,.88,.76,.77,.54,.48,.27,.132]:
    [1.53,1.36,1.3,1.16,1.23,1.05,.98,.97,.89,.79,.81,.73,.67]
  const edge=Array.from({length:n},(_,j)=>{
   const a=2*PI*j/n
   return .96+.134*sin(3*a+phase)+.082*cos(5*a-phase)+.163*random()
  })
  // A single oblique summit line rather than independent vertex heights.
  // Open out the darker re-entrants at the base to merge with the valley.
  const lean=spire?(.19+.15*sin(3*phase)):0
  const crest=spire?(.052+.034*cos(phase*2)):0
  const zAt=z=>1566+.5*((z-1566)+Math.hypot(z-1566,34))
  for(let l=0;l<layers.length;l++)for(let j=0;j<n;j++){
   const u=layers[l],a=PI*2*j/n
   const buttress=.16*cos(4*a+phase+.81*u)+.074*cos(9*a+phase-1.31*u)
   const skirt=(.27+.15*sin(phase*2.8))*(1.-T.MathUtils.smoothstep(u,.53,.95))
   const ledgeWave=(.047*sin(phase+18*u+a*2)+.062*cos(phase*.5+25*u-a))*(1.-T.MathUtils.smoothstep(u,.906,1))
   const r=(radius[l]+skirt+ledgeWave)*(edge[j]+buttress+.096*(random()-.5))
   const split=sin(a*3+phase)+.7*sin(a*5-phase+u*.91)
   const xx=x+dx*(u-1)*.62+w*(r*cos(a)+lean*u*u+.12*sin(u*6+phase)*sin(u*PI))
   const zz=z+t*(r*sin(a)+.105*sin(3.4*u+phase)*(1-u))
   const flank=T.MathUtils.smoothstep(-xx,104,251)
   const level=l>0&&l<layers.length-1?random()-.5:0
   const ledge=(.038*split+.05*level)*Math.min(u,1-u)
   const notch=spire?u*u*u*(.011*split-.028+.68*crest*cos(a-phase)):
      -.009*u*u*u*(1+cos(4*a+phase))
   const yy=base+(top-base)*(1-.24*flank)*(u+ledge+notch)
   const ao=(.5+.48*u+.056*random())*(.97+.86*buttress)*(l===4||l===8||l===10?.73:1)
   point([xx+56*flank,yy,zAt(zz)],0,ao)
   // Broken ledges host different sizes of clustered, wind-leaning crowns.
   // Collect anchors first so the mountain index stride remains unchanged.
   if(z<2410&&yy>284&&(l===8||l===10||l===6)&&
     sin(a*3+phase*11+l)>.29&&sin(a)<.19){
      branches.push([xx+56*flank,yy,zAt(zz),phase+a,6+6*cos(phase-a*2)**2])
   }
   if(!l)continue
   const b=k+l*n,c=b+j,d=b+(j+1)%n
   I.push(c-n,c,d,d,d-n,c-n)
  }
  const end=k+(layers.length-1)*n,flank=T.MathUtils.smoothstep(-x,104,251)
  const tip=point([x+lean*w+56*flank,base+(top-base)*(1-.24*flank)*(spire?1.016+.018*sin(phase):1),zAt(z)],0,1.07)
  for(let j=0;j<n;j++)I.push(end+j,tip,end+(j+1)%n)
 }
 function plinth(x,y,z,w,h,d,id,upper=w){
  let a,b
  for(let j=0;j<=4;j++){
   const u=j%4<2?1:-1,v=j%4===1||j%4===2?1:-1
   const c=[x+u*w,y,z+v*d],e=[x+u*upper,y+h,z+v*d*upper/w]
   if(j)quad(id,a,c,e,b)
   a=c;b=e
  }
  quad(id,[x-upper,y+h,z-d*upper/w],[x-upper,y+h,z+d*upper/w],[x+upper,y+h,z+d*upper/w],[x+upper,y+h,z-d*upper/w])
 }
 function hall(x,y,z,w,stories){
  for(let l=0;l<stories;l++){
   plinth(x,y,z,w*.87,w*.064,w*.39,4)
   plinth(x,y+.064*w,z,w*.744,w*.25,w*.338,1)
   for(let j=-4;j<=4;j++){
    const p=x+j*w*.186
    plinth(p,y+.065*w,z-w*.358,w*.017,w*.232,w*.024,6)
    if(j!==4)quad(7,[p+.046*w,y+w*.136,z-w*.34],[p+.14*w,y+w*.136,z-w*.34],[p+.14*w,y+w*.244,z-w*.34],[p+.046*w,y+w*.244,z-w*.34])
   }
   plinth(x,y+.283*w,z,.778*w,.042*w,w*.368,3,.94*w)
   const u0=y+w*.33
   for(const side of [-1,1]){
    const at=(a,b)=>[x+a*w*(1-.36*b),u0+w*(.266*b*b+.099*pow(abs(a),6)*(1.-.54*b)),z+side*w*.51*(1-b)]
    for(let i=-5;i<5;i++){
     const a=i*.2
     for(let q=0;q<3;q++)quad(2,at(a,q/3),at(a+.2,q/3),at(a+.2,(q+1)/3),at(a,(q+1)/3),.87+.13*random())
     const r=at(a,0),s=at(a+.2,0)
     quad(3,r,s,[s[0],s[1]-.023*w,s[2]],[r[0],r[1]-.023*w,r[2]])
    }
    const end=b=>[x+side*w*(1-.36*b),u0+w*(.266*b*b+.099*(1.-.54*b)),z]
    for(let i=0;i<3;i++)quad(2,at(side,i/3),at(side,(i+1)/3),end((i+1)/3),end(i/3))
   }
   plinth(x,u0+w*.266,z,w*.69,w*.019,w*.019,3)
   y+=.498*w;w*=.85
  }
 }
 // Offset masses on two different horizons, with one clear interval.
 for(let row=0;row<2;row++)for(let j=-10;j<=10;j++){
  const step=178+row*98,x=j*step+random()*100,z=2420+row*958+random()*366
  const dip=1.-.86*Math.exp(-x*x/365000)
  rock(x,z,483+dip*(168+random()*485)+row*102,145+random()*208,218,random()*184-72,14)
 }
 for(let j=0;j<27;j++){
  const x=(j%2===0?-1:1)*(260+random()*885)
  rock(x,1772+random()*357,387+439*random(),60+random()*176,146,random()*98-60,12)
 }
 for(const [x,y,z,w] of [[39,833,1907,169],[-39,697,2003,69],[193,729,1970,93],[1247,592,2140,84],[1501,806,2076,143]]){
   rock(x,z,y,w,115,57,32)
   for(let i=0;i<15;i++){
    const a=random()*6.283
    rock(x+cos(a)*w*.84,z+sin(a)*108,y-random()*364-57,29+random()*32,47,62,11)
   }
   plinth(x,y-31,z,w*.68,34,53,4,w*.54)
   plinth(x,y+3,z,w*.615,8,56,4)
   hall(x,y+11,z,w*.553,x===39?3:2)
   for(const dir of [-1,1])hall(x+dir*w*.478,y+11,z-31,w*.17,1)
   // Pines on the exposed ledges, clustered around the earth line.
   for(let j=0;j<16;j++){
     const p=x+(random()-.5)*w*1.35,q=z-44-random()*23,r=4+random()*9
     plinth(p,y-8,q-9,r,14,r*.87,5,r*.044)
   }
 }
 // Projecting clumps of cedar on the shoulder are rooted in the actual
 // ring vertices. Shadow at their base and sun at the lip stay in one draw.
 for(const [x,y,z,a,r] of branches){
   const root=point([x,y-r*.36,z],5,.88),peak=point([x+r*.46*cos(a),y+r*.81,z],5,2.65)
   for(let j=0;j<5;j++){
    const u=a+PI*2*j/5,span=r*(1.17+.33*sin(3*u))
    point([x+span*cos(u),y+r*(.43+.16*sin(2*u)),z+span*sin(u)*.79],5,1.72+.6*cos(u))
   }
   for(let j=0;j<5;j++){
    const i=root+2+j,k=root+2+(j+1)%5
    I.push(root,i,k,i,peak,k)
   }
 }
 // The court faces the palace. Keep the western drainage open all the
 // way to the distant valley mesh, including during the aerial approach.
 const g=new T.BufferGeometry()
 for(const [k,array,n] of [['position',P,3],['tint',C,3],['kind',K,1]])g.setAttribute(k,new T.Float32BufferAttribute(array,n))
 g.setIndex(I);g.computeVertexNormals()
 const u={horizon:{value:new T.Color()},sun:{value:new T.Vector3()},clock:{value:0},gold:{value:0},dark:{value:0},fog:{value:0},field:{value:sky.noise}}
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,vertexShader:`
   attribute vec3 tint;
   attribute float kind;
   varying vec3 vTint,N,p;
   varying float key;
   void main(){
    vTint=tint;p=(modelMatrix*vec4(position,1.)).xyz;key=kind;
    N=normal/vec3(.683,.735,.606);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,fragmentShader:`
   varying vec3 vTint,N,p;
   varying float key;
   uniform float dark,clock,gold,fog;
   uniform vec3 horizon,sun;
   uniform sampler2D field;
   vec2 noise(vec2 c){vec2 f=fract(c);return texture2D(field,(floor(c)+f*f*(3.-2.*f)+.5)/256.).rg;}
   void main(){
    vec3 n=normalize(N);
    vec3 face=normalize(cross(dFdx(p),dFdy(p)));
    if(key<.5)n=normalize(mix(n,face*sign(dot(n,face)),.34));
    if(dot(n,cameraPosition-p)<0.)n=-n;
    float dist=length(cameraPosition-p);
    float keyLight=max(dot(n,sun),0.);
    vec3 sky=vec3(.32,.43,.57)*(.44+.33*max(n.y,0.));
    vec3 direct=mix(vec3(1.54,1.39,1.25),vec3(1.94,1.03,.43),gold)*keyLight;
    vec3 c=vTint*(sky+direct)*(1.-.84*dark);
    if(key<.5){
     // Wide gneiss planes, a sparse ledge of conifers and a narrow bed
     // line. Attenuate the small cleavage before it starts to shimmer.
     vec2 uv=vec2(.81*p.x-.57*p.z,p.y+.16*p.z-.09*p.x);
     vec2 ridge=noise(uv*vec2(.017,.0068));
     vec2 cut=noise(uv*vec2(.124,.033)+ridge*2.2);
     vec2 canopy=noise(uv*vec2(.055,.077)+.7*cut);
     float detail=1.-smoothstep(1500.,3500.,dist);
     float vein=smoothstep(.29,.64,ridge.g*.77+.23*cut.g);
     vec2 gravel=noise(uv*vec2(.319,.094)+cut*2.3);
     vec2 grove=noise(uv*vec2(.168,.229)+ridge+canopy*1.9);
     vec2 bedrock=noise(uv*vec2(.0091,.036)+3.7*ridge);
     float lip=smoothstep(.27,.73,bedrock.r+.21*cut.y-.09);
     float patches=.24*canopy.g+.26*ridge.r+.20*grove.r+.30*bedrock.r;
     float ledge=smoothstep(.49,.715,patches+.44*n.y-.02);
     float branches=smoothstep(.39,.63,grove.g+.3*canopy.r-.13);
     float forest=ledge*(.59+.41*branches);
     float cleft=(1.-smoothstep(.032,.22,cut.r))*detail;
     float flakes=.37*gravel.r+.32*cut.y+.31*bedrock.y;
     float split=smoothstep(.28,.64,flakes+.23*lip-.13);
     float bed=.44+.33*vein+.34*split-.24*cleft;
     bed*=.87+.27*gravel.g;
     float plate=max(0.,.85*keyLight+.51*(gravel.r-.55)+.33*(bedrock.r-.47));
     vec3 cliff=mix(vec3(.38,.49,.61),vec3(1.41,1.24,.985),smoothstep(-.28,.7,dot(n,sun)));
     vec3 foliage=vec3(.116,.263,.13)*(.34+.74*grove.g+.57*branches);
     vec3 granite=cliff*mix(vec3(.59,.63,.661),vec3(.94,.796,.657),lip);
     c*=bed*mix(granite,foliage,forest);
     c+=(1.-dark)*(.03+.97*plate)*(
        vec3(.16,.121,.076)*split*vein*(1.-forest)+
        vec3(.046,.093,.018)*forest*branches*grove.g);
     c*=mix(vec3(.75,.826,.93),vec3(1.),smoothstep(.23,.64,flakes));
    }
    if(key>3.5&&key<4.5)c*=mix(vec3(.52,.55,.596),vec3(.86),smoothstep(.09,.54,n.y));
    if(key>4.5&&key<5.5){
     float needles=noise(vec2(p.x+.73*p.z,p.y)*.52).g;
     c+=vec3(.037,.078,.028)*(.23+.77*needles)*(1.-dark)*(.26+keyLight);
    }
    if(key>6.5)c+=vec3(3.8,1.32,.18)*dark;
    float cloud=noise(p.xz*.007-vec2(.017,.024)*clock).g;
    float belt=p.y-557.+(cloud-.5)*127.;
    float mist=1.-smoothstep(0.,233.,belt);
    float ravine=(1.-smoothstep(-506.,-213.,cameraPosition.x));
    mist*=1.-ravine*.79;
    c*=mix(vec3(1.),vec3(.66,.72,.78),ravine);
    float depth=smoothstep(1730.,4420.,dist);
    float scatter=clamp(.143+.68*depth+.48*mist+.49*fog+.169*ravine,.12,.984);
    vec3 veil=mix(horizon*vec3(.42,.54,.72),horizon*1.23,mist);
    veil=mix(veil,horizon*vec3(.34,.41,.48),ravine*.86);
    if(key<.5){
     float aerial=smoothstep(1330.,3400.,dist);
     float sunlit=smoothstep(.2,.82,keyLight)*(1.-dark);
     scatter=clamp(scatter-.092+.156*aerial-.024*sunlit,.087,.991);
     // A narrow, bright saddle of mist in front of the lower crags.
     float ribbon=1.-smoothstep(13.,121.,abs(belt-92.));
     scatter=mix(scatter,.94,.31*ribbon*(.42+.58*cloud));
     veil*=mix(vec3(.94,.955,1.),vec3(1.23,1.16,1.04),ribbon);
    }
    gl_FragColor=vec4(mix(c,veil,scatter),1.);
   }`})
 const mesh=new T.Mesh(g,mat)
 mesh.position.set(60,277,-103);mesh.scale.set(.683,.735,.606)
 mesh.name='望阙 · 远峰';mesh.renderOrder=2
 scene.add(mesh)
 return s=>{
   const y=s.camera.position.y
   mesh.visible=y>87
   u.horizon.value.copy(s.horizon);u.sun.value.copy(s.lightDir)
   u.gold.value=s.gold;u.dark.value=s.night;u.clock.value=s.t;u.fog.value=Math.min(1,s.fogBank+(1.-T.MathUtils.smoothstep(y,87,413)))
 }
}
