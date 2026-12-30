import * as T from 'three'
// Height and density controls stay in world space while the visible lobes
// advect in 3D. One bilinear fetch replaces the repeated distance functions
// in every camera and light step. The 1.125 MiB map is made once at startup.
function bankMap(){
 const n=384,data=new Uint16Array(n*n*4),pack=T.DataUtils.toHalfFloat
 const {abs,sin,cos,sqrt}=Math
 const smooth=(x,a,b)=>x<=a?0:x>=b?1:(x=(x-a)/(b-a),x*x*(3-2*x))
 const mix=(a,b,t)=>a+(b-a)*t
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5)*10-1920,z=(j+.5)*10-1280,r=abs(x)
  const w=sin(x*.0083+z*.0041)*.58+sin(z*.0121-x*.00553)*.42
  const ridge=smooth(sqrt(x*x+(z+492)**2),336,1204)
  const inner=1-smooth(sqrt(x*x+(z+492)**2),180,495)
  const west=(1-smooth(x,-118,-39))*smooth(z,-824,-628)*(1-smooth(z,-153,92))*(1-smooth(-x,407,560))
  const hall=Math.max(inner,west)
  const fall=smooth(z,-527,-432)*(1-smooth(z,-201,-48))*(1-smooth(r,32,178))*(1-.96*west)
  const hollow=(1-smooth(x,-393,-255))*smooth(z,-594,-253)
  const taper=smooth(z,-135,236)
  const arch=Math.max(hollow,taper)
  const distant=smooth(z,749,1014)
  // Empty air around the arch and the drop, a deeper sheet beyond the
  // book terrace. The wall's western face emerges only above the crowns.
  let base=mix(404-29*w,554+5*w,hall)
  let top=mix(734+ridge*172+64*w,656+4.1*w,hall)
  const crestAtWall=west*smooth(z,-478,-182)
  top+=8*crestAtWall+4*west
  top+=10*smooth(x,19,79)*inner
  top-=5*(1-smooth(Math.hypot(x+90,z+595),27,60))
  top-=7*(1-smooth(Math.hypot(x,z+555),21,92))
  const spray=smooth(z,-493,-399)*(1-smooth(z,-302,-221))
  base=mix(base,324+79*spray-29*w,fall)
  top=mix(top,435+109*spray+43*w,fall)
  // Allow the mounted east-west approach to clear the cloud tops. It
  // follows the hanging gallery between the outer gate and the waterfall.
  const route=smooth(z,-571,-415)*(1-smooth(z,-370,-224))*(1-smooth(x,-90,94))*smooth(x,-615,-386)
  top=mix(top,591+12*w,route)
  const edge=1-smooth(sqrt((x+118)**2+(z+556)**2),24,95)
  top+=12*edge
  base=mix(base,423+14*w,route)
  let bias=.032-.194*hall-.113*fall+arch*.69+.089*route
  // Across the south ravine a tall shelf melts into a low bank. A
  // smooth, broad envelope here keeps the bank thick along side rays.
  // The older offset shifted 50 metres vertically in one ten-metre cell.
  const gorge=smooth(z,-324,-235)*(1-smooth(z,-112,44))*(1-smooth(r,128,228))
  const cut=1-smooth(abs(x+12),17,192)
  base=mix(base,497+19*w-184*cut,gorge)
  top=mix(top,663+27*w-238*cut,gorge)
  bias+=(.13+.059*w)*gorge
  // Two ragged banks sit below the southern portal. The gap in the
  // middle follows the flying route up from the falls, keeping the far
  // pavilion legible. These are real density and height changes, so they
  // remain at the same location when viewed from above or from the side.
  const ridgeLine=24*sin(z*.024)+8*cos(x*.037+z*.011)
  const portal=smooth(z,-328,-251)*(1-smooth(z,-104,-35))*(1-smooth(r,121,198))
  const rise=smooth(abs(x-ridgeLine),8,84)
  const lobes=.61*sin(x*.033-z*.019)+.39*cos(z*.058+x*.029)
  base=mix(base,442+36*lobes,portal)
  top=mix(top,599+94*rise+44*lobes+22*w,portal)
  bias=mix(bias,-.146+.065*w-.065*rise,portal)
  // Overlapping sunset crests beyond the west reading window. They live
  // in the same volume as the other banks. Leave the flight corridor open.
  const shore=smooth(-x,136,182)*(1-smooth(-x,314,366))*
     smooth(z,-667,-617)*(1-smooth(z,-537,-498))
  if(shore>0){
    const arch=.54*sin(.057*x-.086*z)+.26*sin(.094*x+.045*z)+.20*cos(.037*x-.119*z)
    const swell=shore*(1-route)*(1-route)
    top+=(36+13*arch)*swell
    base+=(17+6*arch)*swell
    bias-=.037*swell
  }
  let fine=Math.max(hall,.58*fall,.46*portal)
  if(distant>0){
   // The valley is lined by loose towers, changing altitude in both axes.
   // Density reaches zero before switching sheets, so no vertical curtains.
   const crest=.56*cos(x*.014+z*.0067)+.44*sin(x*.022-z*.014)
   base=mix(base,449+18*w+14*crest,distant)
   top=mix(top,613+51*w+40*crest,distant)
   bias=mix(bias,.091-.081*w-.071*crest+.049*sin(z*.03+x*.005),distant)
   // A second ridge beyond the playable valley. Break its upper edge
   // beneath the three halls, with drifting, separately lit crests.
   const shoulder=smooth(z,808,1045)*(1-smooth(r,96,348))
   base=mix(base,534+12*w+17*crest,shoulder)
   top=mix(top,749+29*w+32*crest,shoulder)
   bias=mix(bias,-.046-.048*crest+.03*sin(z*.03+x*.005),shoulder)
   fine*=1-distant
  }
  // Shoulder of the northern sea. Cup out the air along the bridge
  // approach, separated by sunlit peaks of denser vapour off to the side.
  const shelf=1-smooth(z,-752,-557)
  const swell=.53*sin(.0183*x-.0132*z)+.27*cos(.0317*x+.0052*z)+.2*sin(.0392*z)
  base+=shelf*(32*swell-8)
  top+=shelf*(41*swell-13)
  bias+=shelf*(-.052-.038*swell)
  // Seal the underlayer along the outer edge of the northern gallery.
  // The highly lit upper surface still breaks into individual turrets.
  bias-=.092*shelf*smooth(x,-362,-124)
  // Above the western floodplain build a receding, backlit sea.
  // This bank is beyond the playable limit. The opening under the
  // suspended gallery stays clear across all allowed flight heights.
  const outside=(1-smooth(x,-1350,-955))*(1-smooth(z,159,664))
  if(outside>0){
   const fold=.57*sin(.017*x+.012*z)+.43*cos(.026*z-.013*x)
   base=mix(base,311+49*w,outside)
   top=mix(top,649+129*fold+57*w,outside)
   bias=mix(bias,-.104+.054*w-.081*fold,outside)
   fine*=1-outside
  }
  const k=(j*n+i)*4
  data[k]=pack(base);data[k+1]=pack(top-base)
  data[k+2]=pack(bias);data[k+3]=pack(fine)
 }
 const t=new T.DataTexture(data,n,n,T.RGBAFormat,T.HalfFloatType)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
// One continuous density field in world space. Store premultiplied radiance
// separately so we can integrate it at a lower resolution than silhouettes.
export function createClouds(depth,cam){
 const tex=new T.Data3DTexture(new Uint8Array(2),1,1,1)
 tex.format=T.RGFormat;tex.type=T.UnsignedByteType
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.unpackAlignment=1;tex.needsUpdate=true
 const detailReady=fetch('assets/sky.vol').then(r=>r.arrayBuffer()).then(data=>{
  if(data.byteLength!==112*112*112*2)throw Error('云体积数据损坏')
  tex.dispose();tex.image={data:new Uint8Array(data),width:112,height:112,depth:112};tex.needsUpdate=true
 })
 const cotton=new T.Data3DTexture(new Uint8Array(4),1,1,1)
 cotton.minFilter=T.LinearMipMapLinearFilter;cotton.magFilter=T.LinearFilter;cotton.generateMipmaps=true
 cotton.wrapS=cotton.wrapT=cotton.wrapR=T.RepeatWrapping
 cotton.unpackAlignment=1;cotton.needsUpdate=true
 const ready=Promise.all([detailReady,fetch('assets/cumulus.vol').then(r=>r.arrayBuffer()).then(data=>{
  if(data.byteLength!==128**3*4)throw Error('积云数据损坏')
  cotton.dispose();cotton.image={data:new Uint8Array(data),width:128,height:128,depth:128};cotton.needsUpdate=true
 })])
 const makeTarget=()=>new T.WebGLRenderTarget(2,2,{depthBuffer:false,type:T.HalfFloatType,generateMipmaps:false})
 const travel=makeTarget(),stillFrame=makeTarget(),tracking=makeTarget()
 let target=travel
 const u={cotton,banks:bankMap(),field:tex,depthTex:depth,camMat:cam.matrixWorld,invP:cam.projectionMatrixInverse,clip:new T.Vector2(cam.near,cam.far),srcPx:new T.Vector2(),flow:new T.Vector3(),light:new T.Vector3(),horizon:new T.Color(),shade:new T.Color(),lit:new T.Color(),study:0,sunset:0,overcast:0,night:0,detail:1,t:0}
 const uniforms=Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}]))
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 precision highp sampler3D;
 uniform sampler3D field,cotton;
 uniform sampler2D depthTex,banks;
 uniform vec2 clip,srcPx;
 uniform mat4 camMat,invP;
 uniform vec3 flow,light,lit,shade,horizon;
 uniform float study,t,sunset,overcast,night,detail;
 varying vec2 st;
 // Height taper runs entirely inside the sampled slab. Smooth density
 // falloff at both ends is critical when the player flies below the crowns.
 vec4 profile(vec3 p){
   vec4 b=texture2D(banks,(p.xz+vec2(1920.,1280.))/3840.);
   b.x-=overcast*29.;
   b.y+=overcast*(91.-49.*b.w);
   b.z-=overcast*.071;
   return b;
 }
 float shape(float h){
   float b=1.-smoothstep(0.,.355,h);
   return .29+.21*h+.129*h*h+.67*b+.63*smoothstep(.635,1.,h);
 }
 // Cumulus in world space. RGBA carries both the broad lobes and
 // their outward derivative. The same material crosses every bank.
 const vec3 scaleLJ=vec3(.00127,.00174,.00127);
 vec4 tuft(vec3 p){return textureLod(cotton,(p+flow)*scaleLJ,.78);}
 float block(vec3 p){
   vec4 b=profile(p);float h=(p.y-b.x)/b.y;
   if(h<.035||h>.965||b.z>.54)return 0.;
   return smoothstep(-.052,.123,tuft(p).r-shape(h)-b.z);
 }
 // Thin shreds along the valley flanks. The river itself stays legible.
 float stream(vec3 p){
   float lateral=abs(p.x+564.+87.*sin(.0071*p.z));
   float farSide=smoothstep(164.,296.,lateral)*(1.-smoothstep(491.,1000.,lateral));
   float reach=smoothstep(119.,370.,p.z)*(1.-smoothstep(830.,1275.,p.z));
   vec3 st=(p+flow*.64)*vec3(.00384,.0045,.0027);
   vec2 cloud=texture(field,st).rg;
   float rip=texture(field,st*3.2).g;
   float height=(p.y-207.-47.*sin(.0123*p.x-.0048*p.z))/47.;
   float q=.715*cloud.r+.285*cloud.g+.213*(rip-.5)-height*height*.127;
   return smoothstep(.512,.825,q)*farSide*reach;
 }
 // The crowns rise above this ragged bank. Leave an opening at the zenith.
 vec4 upperSea(vec3 eye,vec3 rd,float len){
   if(rd.y<.09||len<74.||eye.y<328.)return vec4(0.);
   float d=(1068.-eye.y)/rd.y;
   if(d>=len||d>2960.)return vec4(0.);
   float nearH=max(0.,d),farH=min(len,(1454.-eye.y)/rd.y);
   float stepSize=clamp((farH-nearH)/mix(17.,29.,detail),7.,74.);
   vec4 sum=vec4(0.);
   for(int i=0;i<35;i++){
    float k=nearH+(float(i)+.5)*stepSize;
    if(k>=farH||sum.a>.994)break;
    vec3 p=eye+rd*k;
    float h=(p.y-1068.)/386.;
    // Windward ridge swells up around each lotus dais. The hollow in the
    // middle is open to the zenith. No veil at eye level or across faces.
    vec2 center=p.xz-vec2(67.,-437.);
    float reach=length(center*vec2(.73,1.));
    float around=smoothstep(315.,731.,reach);
    vec3 st=(p+flow*.64)*vec3(.00103,.00197,.00103);
    float rack=around;
    rack*=.41+.59*smoothstep(.29,.67,rd.y);
    rack=mix(rack,around,smoothstep(.36,.84,overcast));
    vec2 q=texture(field,st).rg;
    float tr=.4+.178*h+.191*h*h+.38*(1.-smoothstep(.0,.458,h))-.068*overcast;
    float fogSeat=(1.-smoothstep(152.,519.,length((p.xz-vec2(7.,136.))*vec2(.61,1.))))*smoothstep(.07,.39,h);
    float density=(q.r*.76+q.g*.24)-tr-.474*(1.-rack)+.022-.22*smoothstep(.81,.997,h)+.088*fogSeat*(1.-smoothstep(.21,.85,h));
    if(density<-.119)continue;
    density+=.26*(texture(field,st*3.52+flow*.00072).r-.5)+.095*(texture(field,st*9.+flow*.00184).g-.5);
    float a=smoothstep(-.032,.205,density);
    if(a<.001)continue;
    float fwd=max(0.,dot(rd,light));
    float lining=pow(fwd,5.);
    vec2 sun=texture(field,st+light*vec3(.093,.18,.093)).rg;
    float shadeA=texture(field,st+light*.038).r;
    float side=smoothstep(-.19,.22,q.r-.74*sun.r-.26*sun.g+.14*h);
    float soft=exp(-smoothstep(-.12,.14,shadeA-q.r)*1.14-a*.67);
    vec3 col=shade*(.27+.33*h+.23*(1.-a))+
      lit*(.105+.91*h)*(.076+side*1.24+lining*.61)*soft*(1.-.67*overcast);
    col+=lit*.18*(1.-a)*side*(.44+lining);
    col=mix(col,horizon,.52*smoothstep(1270.,3670.,k));
    float alpha=1.-exp(-a*stepSize*.044);
    sum+=vec4(col,1.)*(alpha*(1.-sum.a));
   }
   // A lower cloud shelf is visible below the lowest plinth. It sits
   // at a different height from the billows and drifts more slowly.
   if(rd.y>.105&&sum.a<.996){
     vec3 p=eye+rd*((1116.-eye.y)/rd.y);
     float atPlinth=eye.y+rd.y*length(vec2(33.,433.)-eye.xz)/max(.001,length(rd.xz));
     float shelf=(1.-smoothstep(294.,553.,abs(p.x)))*(1.-smoothstep(1285.,1518.,atPlinth));
     shelf*=1.-smoothstep(551.,812.,length(p.xz-vec2(12.,105.)));
     if(shelf>.001 && (1116.-eye.y)<len*rd.y){
       vec3 loc=(p+flow*.38)*.00184;
       float roll=texture(field,loc).r+.26*(texture(field,loc*3.).g-.5);
       float a=shelf*smoothstep(.115,.404,roll);
       vec3 tint=mix(shade*.81,lit*.64,smoothstep(.21,.83,roll));
       sum+=vec4(tint,1.)*(a*(1.-sum.a));
     }
   }
   return sum*smoothstep(.13,.403,rd.y)*(.07*smoothstep(328.,562.,eye.y)+.93*smoothstep(562.,886.,eye.y));
 }
 // At the high window the visible area is a narrow wedge near the
 // horizon. Resolve the first few hundred metres of low, lit rolls in
 // finer slices than a full valley march. All samples are in world space.
 vec4 westWind(vec3 eye,vec3 dir,float limit){
   float accum=1.;
   vec3 sum=vec3(0.);
   float end=min(limit,516.);
   float d=48.;
   for(int i=0;i<94;i++){
     if(d>end||accum<.006)break;
     float stepLen=2.41+.0117*d;
     vec3 p=eye+dir*d;
     float along=d;
     d+=stepLen;
     float h=(p.y-625.-.024*(along-92.))/21.;
     // Along a descending ray the first sample can be above the bank.
     // Keep marching until we reach it. Fade through the last billows
     // before an upward ray exits to avoid a straight cut on the sky.
     if(h>1.62){if(dir.y>=.024)break;continue;}
     vec3 loc=(p+flow*.39)*vec3(.0067,.0074,.0067);
     vec4 lobe=textureLod(cotton,loc,.67);
     float rho=lobe.r-.325-.412*h;
     if(rho<-.24) continue;
     vec4 tuft=textureLod(cotton,loc*2.61,.84);
     rho+=(tuft.r-.5)*.49;
     float detail=textureLod(field,loc*6.4,.96).g;
     rho+=(detail-.5)*.17;
     float a=smoothstep(-.082,.118,rho)*smoothstep(46.,94.,along)*(1.-smoothstep(1.24,1.62,h));
     if(a<.001)continue;
     vec3 grad=(lobe.gba-.5)+.73*(tuft.gba-.5)+vec3(.0,.192,.0);
     float key=smoothstep(-.36,.91,dot(normalize(grad),vec3(.59,.49,.64)));
     float sun=smoothstep(.21,.99,h+.25*key-.29*a);
     float scatter=.64*key+.38*(1.-a);
     vec3 lightC=mix(vec3(.195,.124,.162),vec3(1.215,.62,.286),sun);
     lightC+=vec3(.982,.686,.396)*scatter*sun;
     lightC+=vec3(.072,.074,.119)*key;
     lightC=mix(lightC,vec3(1.33,.823,.537),.38*smoothstep(148.,526.,along));
     float opacity=1.-exp(-a*.217*min(stepLen,end-along));
     sum+=lightC*(accum*opacity);
     accum*=1.-opacity;
   }
   float v=accum*smoothstep(150.,497.,limit)*(.156+.226*(1.-smoothstep(.04,.21,dir.y)));
   sum+=mix(vec3(.92,.525,.376),vec3(.137,.207,.317),smoothstep(.014,.31,dir.y))*v;
   return vec4(sum,1.-accum+v);
 }
 void main(){
   vec3 ray=(invP*vec4(st*2.-1.,1.,1.)).xyz;
   ray/=max(.001,-ray.z);
   vec3 dir=normalize(mat3(camMat)*ray);
   vec3 origin=camMat[3].xyz;
   float z=max(max(texture2D(depthTex,st+srcPx).r,texture2D(depthTex,st-srcPx).r),max(texture2D(depthTex,st+vec2(srcPx.x,-srcPx.y)).r,texture2D(depthTex,st+vec2(-srcPx.x,srcPx.y)).r));
   float limit=min(2230.,length(ray)*clip.x*clip.y/(clip.y-z*(clip.y-clip.x)));
   float eastGrove=smoothstep(760.,1190.,origin.x)*(1.-smoothstep(15.,265.,origin.y));
   limit=mix(limit,min(limit,333.),eastGrove);
   float dy=abs(dir.y)>.0001?dir.y:.0001;
   // Only two limited bands of thin mist exist below the broad banks.
   // Fast rejection of near rooms, street level and the eastern forest.
   if(limit<28.||max(origin.y,origin.y+limit*dy)<79.||eastGrove>.996){
     gl_FragColor=vec4(0.);return;
   }
   if(study>.5){gl_FragColor=westWind(origin,dir,limit);return;}
   bool crossValley=max(origin.z,origin.z+dir.z*limit)>135.;
   float bottom=crossValley?80.:279.;
   float lo=(bottom-origin.y)/dy,hi=(1046.-origin.y)/dy;
   float enter=max(3.,min(lo,hi)),leave=min(limit,max(lo,hi));
   if(enter>=leave||limit<6.){gl_FragColor=upperSea(origin,dir,limit);return;}
   float phase=max(dot(dir,light),0.);
   float silver=pow(phase,7.)+.78*pow(phase,39.);
   float power=1.-.74*overcast;
   float acc=1.;
   vec3 sum=vec3(0.);
   float d=enter;
   float rate=mix(1.19,.725,detail);
   float warmGate=sunset*smoothstep(492.,628.,origin.y)*(1.-night)*mix(.04,1.,smoothstep(-429.,-155.,origin.x));
   // The former uniform sunset extinction integrated over 2 km into a
   // featureless wall. Keep the low warm shelf; clear a window above
   // it along the line of sight to the peaks beyond the moon gate.
   float throughGate=smoothstep(.78,.953,dir.z)*(1.-smoothstep(112.,295.,abs(origin.x)))*smoothstep(384.,588.,origin.y);
   vec3 vapor=mix(horizon,shade,mix(.338,.686,smoothstep(.0,.18,dir.y)));
   vec3 warm=mix(lit,lit*vec3(1.13,.705,.538),sunset*(1.-night));
   vec3 cool=shade*mix(vec3(.88,.95,1.),vec3(.828,.77,.854),sunset);
   float crossing=smoothstep(-570.,-461.,origin.x)*(1.-smoothstep(-270.,-83.,origin.x))*smoothstep(.31,.81,dir.x);
   // Along the western pass, adjacent rays repeatedly cross the edge
   // of a sloping bank. Advancing according to the previous sample there
   // causes neighbouring rays to fall onto different optical slices.
   // Lock the sample distances across the frustum near the pass. A smooth
   // footprint and transition preserve adaptive marching over the valley.
   float passAir=1.-smoothstep(218.,361.,length((origin.xz-vec2(-452.,-14.))*vec2(.74,1.)));
   float regular=passAir*smoothstep(426.,509.,origin.y)*(1.-smoothstep(636.,735.,origin.y));
   // The steep banks behind the gate otherwise produce concentric
   // bands when the sampling step tracks the local height discontinuity.
   float frontal=(1.-smoothstep(-627.,-419.,origin.z))*smoothstep(.46,.81,dir.z)*
       (1.-smoothstep(371.,651.,abs(origin.x)))*smoothstep(511.,633.,origin.y);
   float highSea=(1.-smoothstep(-648.,-530.,origin.z))*smoothstep(609.,690.,origin.y);
   regular=max(regular,max(frontal,highSea));
   for(int i=0;i<132;i++){
     if(d>=leave||acc<.009)break;
     vec3 rayP=origin+dir*d;
     vec4 envelope=regular>.999?vec4(rayP.y-31.,82.,0.,.7):profile(rayP);
     float edge=max(envelope.x-rayP.y,rayP.y-envelope.x-envelope.y);
     bool rag=rayP.y<323.&&rayP.y>91.&&rayP.z>103.&&rayP.z<1294.;
     // Skip kilometres of open air without stepping over the thin layers
     // at the lip of the falls. Limit active steps by the layer thickness.
     float voidSize=smoothstep(6.,74.,edge);
     if(!rag)voidSize=max(voidSize,smoothstep(.46,.694,envelope.z));
     else voidSize=0.;
     float stride=mix(min((4.54+.028*d)*rate,mix(22.,12.,envelope.w)*rate),68.,voidSize);
     // A steep vertical lip near the waterfalls would be undersampled by
     // steps intended for a flat cloud top. Subdivide only inside that lip.
     if(rayP.y>378.&&rayP.y<711.&&rayP.z< -125.&&rayP.z> -600.&&abs(rayP.x)<403.){
       float border=max(abs(rayP.x)*.63-209.,abs(rayP.z+377.)-139.);
       float zone=smoothstep(0.,54.,border);
       stride=min(stride,mix(mix(5.9,13.,voidSize)*rate,stride,zone));
       stride=mix(stride,4.4+.019*d,crossing*(1.-zone));
     }
     float fineStep=(4.24+.0069*d+.018*max(0.,d-557.))*mix(1.19,.913,detail);
     stride=mix(stride,fineStep,regular);
     float stepLen=min(leave-d,stride);
     float along=d+stepLen*.5;
     vec3 p=origin+dir*along;
     d+=stride;
     // Elevated valley mist bends with the highland air. A single
     // analytic vertical veil protects the sundown silhouette from
     // distant rock edges without flattening the nearer cliffs.
     if(warmGate>.01 && p.y>552.&&p.y<802.&&p.z> -163.){
       float mist=warmGate*smoothstep(-163.,23.,p.z)*smoothstep(566.,625.,p.y)*(1.-smoothstep(663.,767.,p.y));
       float clear=throughGate*(.799+.201*smoothstep(553.,655.,p.y));
       float veiling=1.-exp(-mix(.0146,.00026,clear)*mist*stepLen);
       sum+=vapor*veiling*acc;acc*=1.-veiling;
     }
     if(rag&&p.y<323.){
       float wisp=stream(p);
       if(wisp>.001){
         float veil=1.-exp(-wisp*stepLen*.007*smoothstep(15.,105.,along));
         vec3 tint=mix(shade,lit,.39+.22*wisp);
         sum+=tint*veil*acc;acc*=1.-veil;
       }
     }
     if(regular<.001&&voidSize>.99&&!rag)continue;
     vec4 b=profile(p);
     float h=(p.y-b.x)/b.y;
     if(h<.02||h>.98||b.z>.518)continue;
     float mip=clamp(log2(max(.97,stepLen*.123)),0.,1.72);
     vec4 bulb=textureLod(cotton,(p+flow)*scaleLJ,mip);
     float density=bulb.r-shape(h)-b.z;
     if(density<-.148)continue;
     // Thin motes erode the bright edges, never a full-screen noise pass.
     vec3 coord=(p+1.16*flow)*scaleLJ;
     vec4 medium=textureLod(cotton,coord*3.21,.27+1.25*mip);
     float frost=medium.r-.5;
     float striation=.295+.143*b.w;
     density+=striation*frost;
     float focus=(1.-smoothstep(148.,780.,along))*detail;
     if(focus>.04){
       vec2 fine=texture(field,coord*12.1+flow*.0015+vec3(0.,-.005*t,0.)).rg;
       density+=focus*dot(fine-.5,vec2(.165,.052));
     }
     float scaleFade=clamp(.0038*(stepLen-4.),0.,.129);
     float across=smoothstep(162.,351.,along)*crossing;
     scaleFade+=.063*across+regular*.014+.07*mip;
     float air=smoothstep(-.046-scaleFade,.138+scaleFade,density);
     if(air<.002)continue;
     float extinction=air*stepLen*mix(.047,.079,b.w)/(1.+mip*.28)*smoothstep(3.,18.,along);
     float a=1.-exp(-extinction);
     // Use the local gradient for direct light and integrate only the
     // longer shadow ray. The profile derivative turns over at the cap.
     float top=smoothstep(.19,.833,h);
     vec3 outward=(bulb.gba-.5+.205*focus*(medium.gba-.5))*vec3(1.,1.37,1.);
     outward.y+=.012+.137*smoothstep(.57,.85,h)-.34*(1.-smoothstep(.13,.36,h));
     float mu=dot(outward,light)*inversesqrt(.012+dot(outward,outward));
     float c2=block(p+light*mix(47.,16.,b.w));
     float trans=exp(-2.54*c2-.59*air);
     float incidence=smoothstep(-.43,.91,mu);
     float rim=trans*(.19+1.23*silver)*(1.-.71*air)*(.45+.65*incidence);
     float crestGate=throughGate*(1.-smoothstep(-99.,-25.,p.z))*smoothstep(-342.,-261.,p.z);
     float core=trans*(.035+.898*incidence)*(.13+.81*top)+.123*incidence*top*top;
     vec3 cloud=cool*(.237+.657*top+.091*(1.-air))+
       warm*(.004+.036*top*top+power*(core+rim+.038*silver));
     cloud*=1.-.245*crestGate*(1.-trans)*air;
     cloud+=crestGate*(warm*power*top*(.29*trans+.082*rim)+vec3(.016,.031,.065)*(1.-trans));
     float distant=smoothstep(650.,915.,p.z);
     cloud+=warm*power*(.238*top*top+.029*top)*distant;
     cloud*=1.-.17*distant*(1.-top)*air;
     float haze=mix(.81,.326,distant)*smoothstep(244.,2090.,along);
     haze+=.24*across+.154*smoothstep(.39,1.51,mip);
     haze+=distant*.34*(1.-top)*smoothstep(520.,1635.,along);
     cloud=mix(cloud,horizon,min(1.,haze));
     sum+=cloud*(a*acc);
     acc*=1.-a;
   }
   gl_FragColor=vec4(sum,1.-acc);if(acc>.009)gl_FragColor+=upperSea(origin,dir,limit)*acc;
 }`})
 // Wait for a settled composition before increasing the grid. Hysteresis
 // keeps a stopping rider or small orbit corrections from reallocating it.
 let quiet=0,resting=false
 // Reuse only the high-altitude layer when its motion is subpixel at the
 // two fixed viewpoints. Normal flight, portraits and camera movement
 // always integrate the density field on the current frame.
 const renderedEye=new T.Vector3(),renderedAim=new T.Quaternion(),projection=new T.Matrix4()
 let lastAt=-Infinity,lastVista=-1,lastW=0,lastH=0,lastCloud=0,lastHour=0
 const report={integrations:0,reused:0,age:0}
 const lastEye=new T.Vector3(),lastRotation=new T.Quaternion()
 function update(s,w,h,renderer,quad,pass,c){
   const q=s.settings.quality,cam=s.camera
   const moving=cam.position.distanceToSquared(lastEye)>.000064||Math.abs(cam.quaternion.dot(lastRotation))<.99999972||s.speed>.31||Math.abs(s.vy)>.5
   quiet=moving?0:quiet+Math.min(.07,s.dt)
   if(quiet>.86)resting=true
   else if(moving)resting=false
   lastEye.copy(cam.position);lastRotation.copy(cam.quaternion)
   const still=s.photo||s.forceMirror||s.view?.shot||s.previewZenith||q==='native'
   // Only thin the moving cloud grid under sustained pressure. Preserve
   // the ray step length, the full-resolution depth resolve and the 3D scene.
   // Stills and fixed vistas never inherit a tier from a preceding flight.
   const compact=(s.frameHealth?.tier||0)>0&&!still
   // When the background is already outside the focal plane of the
   // tracking lens, a ray every three pixels resolves the defocused
   // cloud bank. The march, lighting and edge/depth resolve are unchanged.
   const soft=s.previewWalk&&!s.previewArc&&(s.walkScene<2||s.lampStudy)&&cam.fov<46
   const scale=still?.64:soft&&q==='high'?.342:soft&&q==='auto'?.316:q==='high'?(compact?.36:resting?.60:.45):q==='low'?.28:compact?.316:.36
   s.cloudScale=scale
   target=scale>.53?stillFrame:soft?tracking:travel
   target.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
   const a=s.atmosphere
   const vista=s.view?.index,age=s.t-lastAt
   const fixed=(vista===10||vista===11)&&!!s.view.shot&&!!(s.started||s.previewZenith)
   const allow=fixed&&q!=='native'&&!s.photo&&!s.forceMirror&&!s.rideFade&&!moving
   if(allow&&vista===lastVista&&w===lastW&&h===lastH&&age>0&&age<.031&&
      Math.abs(s.overcast-lastCloud)<.00045&&Math.abs(s.hour-lastHour)<.0008&&
      projection.equals(cam.projectionMatrix)&&renderedEye.equals(cam.position)&&
      renderedAim.equals(cam.quaternion)&&u.flow.distanceToSquared(a.flow)<.033){
     report.age=age;report.reused++;return
   }
   lastAt=s.t;lastVista=allow?vista:-1;lastW=w;lastH=h;lastCloud=s.overcast;lastHour=s.hour
   projection.copy(cam.projectionMatrix);renderedEye.copy(cam.position);renderedAim.copy(cam.quaternion)
   report.age=0;report.integrations++;s.cloudStats=report
   u.srcPx.set(.87/w,.87/h);u.flow.copy(a.flow);u.light.copy(s.lightDir)
   u.shade.copy(a.shade);u.lit.copy(a.lit);u.horizon.copy(s.horizon)
   uniforms.detail.value=scale>.53?1:q==='high'?.71:scale>.33?.52:0;uniforms.t.value=s.t
   uniforms.study.value=s.lampStudy?1:0;uniforms.sunset.value=s.gold;uniforms.overcast.value=s.overcast;uniforms.night.value=s.night
   quad.material=material;renderer.setRenderTarget(target);renderer.render(pass,c)
 }
 return {ready,update,get target(){return target}}
}
