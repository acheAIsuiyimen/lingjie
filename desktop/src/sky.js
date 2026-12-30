import {makeDome,precipitation} from './elements.js'
import * as T from 'three'
const V=T.Vector3, C=T.Color, sat=x=>Math.min(1,Math.max(0,x))
export function rng(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
export function makeNoise(){
 const data=new Uint8Array(256*256*4), r=rng(178)
 for(let i=0;i<data.length;i+=4){data[i]=r()*256;data[i+1]=r()*256;data[i+2]=r()*256;data[i+3]=255}
 const tx=new T.DataTexture(data,256,256);tx.magFilter=tx.minFilter=T.LinearFilter;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.needsUpdate=true;return tx
}
export const noiseGLSL=`
uniform sampler2D uNoise;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);return texture2D(uNoise,(i+f*f*(3.-2.*f)+.5)/256.).x;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
vec2 u=i.xy+f.xy+i.z*vec2(31.,67.)+.5;
return mix(texture2D(uNoise,u/256.).r,texture2D(uNoise,(u+vec2(31.,67.))/256.).r,f.z);}
float fb(vec2 p){
mat2 m=mat2(1.69,-1.2,1.2,1.69);
float a=n2(p)*.52;p=m*p;
a+=n2(p)*.263;p=m*p;
a+=n2(p)*.131;p=m*p;
a+=n2(p)*.066;p=m*p;
return a+n2(p)*.034;
}
`
const fs=`
varying vec3 dir;
uniform vec3 uSun,uMoon,uTop,uHorizon,uCloud,uShade;
uniform float uT,uNight,uClouds,uGolden,uSunPower,uMiracle,uValley;
`+noiseGLSL+`
void main(){
 vec3 d=normalize(dir);
 if(d.y < -.035){
   gl_FragColor=vec4(mix(uHorizon,uShade*.7,smoothstep(0.,.39,-d.y)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   return;
 }
 float dy=max(d.y,.00001),a=clamp(dot(d,uSun),0.,1.);
 float alt=smoothstep(.01,.6,dy);
 vec3 sky=mix(uHorizon,uTop,pow(smoothstep(.0,.53,dy),.415));
 // Blue skylight above a narrow warm horizon, including the opposite sky.
 sky=mix(sky,uTop,.38*uGolden*(1.-uNight)*smoothstep(.01,.23,dy));
 sky*=1.-alt*.22;
 // High ice filaments leave the lower sky open above the sculpted banks.
 // Stretched octaves describe wind-swept cloud streaks. Keep full-detail
 // marbling for the zenith and the upper galleries only.
 float vault=smoothstep(.33,.91,dy);
 float veil=smoothstep(.065,.44,dy)*mix(.26+.64*uClouds+.27*vault,.18*uClouds+.04,uValley*(1.-vault));
 if(veil>.008){
   vec2 cp=(d.xz/(dy+.49))*vec2(1.72,3.17)+vec2(.008,.002)*uT;
   float curl=n2(cp*.93+17.)-.5;
   cp+=curl*vec2(.47,.83);
   float high=.59*n2(cp)+.274*n2(cp*2.31)+.136*n2(cp*5.7);
   float feather=smoothstep(.51-.38*uClouds,.90-.21*uClouds,high);
   float rim=smoothstep(.48,.89,high+.27*curl);
   float coverage=mix(.205,.35,vault)+.47*uClouds;
   vec3 cloudCol=mix(uShade,uCloud,mix(.29,.67,rim)*(1.-.26*uClouds));
   sky=mix(sky,cloudCol,feather*coverage*veil*(1.-uNight*.71));
 }
 sky+=vec3(.19,.103,.04)*uGolden*uSunPower*exp(-dy*19.)*(.25+.75*a);
 vec3 sunCol=mix(vec3(1.,.47,.198),vec3(1.,.84,.66),1.-uGolden);
 sky+=sunCol*(.255*pow(a,7.)+1.08*pow(a,91.)+2.93*pow(a,920.)+8.*smoothstep(.99981,.99995,a))*uSunPower;
 // The entire daytime sky avoids the lunar and star lookups.
 if(uNight>.001 || uMiracle>2.5){
 vec3 east=normalize(cross(vec3(0.,1.,0.),uMoon));vec3 north=cross(uMoon,east);
 vec2 mu=vec2(dot(east,d),dot(north,d))/(.119+.028*uNight+.026*(1.-step(.5,abs(uMiracle-1.))));
 float m=length(mu);float vis=step(0.,dot(uMoon,d))*smoothstep(-.02,.04,d.y);
 if(vis>.001 && m<1.){
 float surface=fb(mu*5.1+12.8)*.53+fb(mu*24.)*.19+fb(mu*121.)*.04;
 vec3 moon=vec3(1.32,1.12,.84)*(.72+uNight*.6)*(1.24-surface+smoothstep(.8,1.,m)*.15);
 sky=mix(sky,moon,vis*(1.-smoothstep(.987,1.,m))*(.83-.49*uClouds)*(.002+uNight*.998));
 }
 sky+=vec3(.7,.77,1.)*(.1*exp(-.8*m)+.23*exp(-4.*abs(m-1.)))*vis*uNight;
 vec2 starUV=vec2(atan(d.z,d.x),asin(d.y))*357.;
 vec2 starCell=floor(starUV);
 float st=n2(starCell+121.1);
 if(uMiracle>2.5){
   float f=fb(d.xy*5.3+d.z*2.13+uT*.002);
   float path=d.y+.21*d.z-.57+.25*(f-.5);
   float dust=fb(9.*d.yz+3.*d.x+vec2(uT*.004,.89));
   vec3 neb=mix(vec3(.06,.27,.29),vec3(.43,.26,.17),smoothstep(.35,.69,f));
   sky+=neb*exp(-10.*abs(path))*dust*.84;
   float silk=d.y-.39+.095*sin(5.1*d.x+uT*.05)+.047*sin(9.6*d.x+6.7*d.z+uT*.035);
   float curtain=.35+.65*smoothstep(.12,.79,fb(vec2(31.*d.x+6.*d.y+uT*.032,1.2*d.z)));
   sky+=mix(vec3(.038,.24,.216),vec3(.16,.066,.124),smoothstep(.0,.29,silk))*curtain*exp(-max(silk,-3.1*silk)*8.7)*smoothstep(.0,.55,d.z);
   sky+=vec3(.94,.68,.29)*smoothstep(.968,1.,n2(starCell+113.58))*exp(-30.*abs(path))*(1.-smoothstep(.05,.47,length(fract(starUV)-.5)))*4.;
 }
 sky+=vec3(.86,.93,1.)*(1.-smoothstep(.02,.26,length(fract(starUV)-.5)))*smoothstep(.952,.998,st)*4.*uNight*alt*(1.-uClouds)*smoothstep(.98,1.03,m);
 }
 // Light through the high cloud opening, seen in the gaps between tiers.
 if(d.y>.725){
   vec3 point=cameraPosition+d*((5600.-cameraPosition.y)/d.y);
   vec2 q=(point.xz-vec2(91.,-361.))*.000236;
   float r=length(q),a=atan(q.y,q.x);
   float p=fb(q*12.+uT*.007);
   float cirrus=smoothstep(.07,.22,r)*exp(-1.92*r)*smoothstep(.36,.76,p);
   float rays=.69+.22*sin(a*27.+.31)+.09*sin(a*59.-uT*.013);
   float scatter=.39*exp(-5.4*r)+.26*exp(-12.*r)*rays+1.07*exp(-69.*r);
   float mask=smoothstep(.725,.925,d.y);
   sky+=mask*(scatter*mix(vec3(.65,.79,.93),vec3(1.,.63,.31),uNight)
       +cirrus*mix(uCloud*.46,vec3(.156,.217,.275),uNight));
 }
 // Keep the last scattered sunlight below the horizon. A hard reset
 // at elevation zero cuts a bright horizontal line through sunset.
 if(d.y<0.)sky=mix(sky,mix(uHorizon,uShade*.7,smoothstep(0.,.39,-d.y)),smoothstep(0.,.035,-d.y));
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function atmosphere(scene,renderer){
 const noise=makeNoise(),rand=rng(32)
 const skyU={uNoise:{value:noise}}
 for(let k of ['uSun','uMoon','uTop','uHorizon','uCloud','uShade'])skyU[k]={value:k==='uSun'||k==='uMoon'?new V():new C()}
 for(let k of ['uValley','uMiracle','uNight','uGolden','uClouds','uSunPower','uT'])skyU[k]={value:0}
 const sky=new T.Mesh(new T.SphereGeometry(5400,48,30),new T.ShaderMaterial({uniforms:skyU,vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:fs,depthWrite:false,side:T.BackSide}));sky.renderOrder=20;sky.frustumCulled=false;sky.name='月轮与卷云';scene.add(sky)
 const sun=new T.DirectionalLight(0xffdaa1,3.3)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.near=1;sun.shadow.camera.far=260; sun.shadow.bias=-.00022;sun.shadow.normalBias=.015;sun.shadow.radius=2
 const dome=new T.HemisphereLight(0xc1d6ff,0x896352,1.68)
 const bounce=new T.DirectionalLight(0xadd4ff,.4)
 scene.add(sun,sun.target,dome,bounce)
 scene.fog=new T.FogExp2(0xe0c0a2,.0013)

 makeDome(scene,renderer)
 const drops=precipitation(scene,rand)
 let overcast=0,fog=0,wet=0,rain=0,snow=0,wind=.27
 const flow=new V(),bank={flow,shade:skyU.uShade.value,lit:skyU.uCloud.value}
 const sunVec=skyU.uSun.value, moon=skyU.uMoon.value
 const col=(dst,d,g,n,k,l)=>dst.set(d).lerp(new C(g),k).lerp(new C(n),l)
 function update(s){
  const h=s.hour, camera=s.camera,p=s.pos
  sky.position.copy(camera.position)
  const elev=Math.sin((h-6)*Math.PI/12),night=s.night=1-T.MathUtils.smoothstep(elev,-.18,.18)
  const gold=1-T.MathUtils.smoothstep(Math.abs(elev),.19,.795)
  const lerp=1-Math.exp(-s.dt*1.6)
  overcast+=([0,.44,.67,.97,.18,.74][s.weather]-overcast)*lerp
  fog+=([0,.1,1,.42,0,.41][s.weather]-fog)*lerp
  const dt=s.dt
  const gust=.74+.18*Math.sin(s.t*1.18)+.11*Math.sin(s.t*.617+1.7)+.08*Math.cos(s.t*3.)
  rain=T.MathUtils.damp(rain,s.weather===3?1:0,2.5,dt)
  snow=T.MathUtils.damp(snow,s.weather===5?1:0,2.5,dt)
  const dampDeck=s.view?.index===8?.97:rain
  wet=T.MathUtils.damp(wet,dampDeck,dampDeck>wet?2.8:.18,dt)
  wind=T.MathUtils.damp(wind,[.34,.64,.226,.79,1.24,.48][s.weather],1.85,dt)
  s.wind=wind*gust;s.rain=rain;s.snow=snow;s.wetness=wet;s.fogBank=fog
  flow.x+=dt*(1.61+s.wind*7.1);flow.y-=dt*.32;flow.z+=dt*(.4+s.wind*1.93)
  s.flow=flow;s.atmosphere=bank
  sunVec.set(Math.cos((h-6)*Math.PI/12),Math.max(.105,elev),.546*Math.cos((h-6)*Math.PI/12)-.08).normalize()
  const valley=s.valley=(1.-T.MathUtils.smoothstep(p.x,-425,-258))*T.MathUtils.smoothstep(p.z,-510,-276)
  const meadow=T.MathUtils.smoothstep(p.x,897,1190)
  sunVec.z-=valley*.97+meadow*.31;sunVec.normalize()
  moon.set(.025,.174+night*.087,1).normalize()
  if(s.previewRide&&!s.previewWalk)moon.set(-.438,.174+night*.372,1).normalize()
  if(s.miracle===1)moon.set(0,.188,1).normalize()
  skyU.uValley.value=valley;skyU.uT.value=s.t;skyU.uMiracle.value=s.miracle||0;skyU.uNight.value=night;skyU.uGolden.value=gold;skyU.uClouds.value=overcast;skyU.uSunPower.value=(1-night)*(1-overcast)
  col(skyU.uTop.value,0x1f4a91,0x30465b,0x061329,gold,night).lerp(new C(0x596e7a),overcast*(1-night*.84))
  col(skyU.uHorizon.value,0x6596d1,0xf1c19a,0x1f3b59,gold,night).lerp(new C(0xb2c1c9),overcast*(1-night*.8))
  col(skyU.uCloud.value,0xfffaf4,0xffbf7d,0x607eaa,gold,night).multiplyScalar((1.41-night*1.054)*(1-overcast*.59))
  col(skyU.uShade.value,0x5976a1,0x796c75,0x14223e,gold,night)
  const open=valley*(1-night)*(1-overcast)*(1-.47*gold)
  skyU.uTop.value.lerp(new C(0x204983),open)
  skyU.uHorizon.value.lerp(new C(0x5b8cd2),open*(1-.14*gold))
  skyU.uShade.value.lerp(new C(0x6080ab),open)
  skyU.uCloud.value.lerp(new C(0xfffaf8).multiplyScalar(1.78),open)
  let region=T.MathUtils.smoothstep(p.x,920,1260)
  scene.fog.color.copy(skyU.uHorizon.value).lerp(new C(0x668f91),region*.56).lerp(new C(0x6685ab),valley*.58*(1-night))
  // Only a light distance cushion at cloud height. The density field
  // supplies the actual local mist, so a clear flight through the arch
  // does not wash out distant ridgelines when crossing that altitude.
  let layer=(1-T.MathUtils.smoothstep(Math.abs(p.y-475),6,105))*.00158*(1-valley)
  scene.fog.density=(.00060-.000289*valley)+.00039*(1-sat(p.y/400))+.00222*region+layer+fog*(s.settings.visibility?.002:.009)
  scene.environmentIntensity=(.286-.167*night)*(1.-overcast*.39)
  scene.environmentRotation.y=Math.atan2(sunVec.x,sunVec.z)+1.19
  const lightDir=sunVec.clone().lerp(moon,night).normalize()
  sun.target.position.copy(p)
  col(sun.color,0xfff7e9,0xffcd8e,0xb6d5ff,gold,night)
  sun.intensity=(5.16+1.26*gold-4.38*night)*(1-overcast*.88)
  col(dome.color,0xb5d6ff,0xa3c8f1,0x91bdf1,gold,night)
  col(dome.groundColor,0x9f8e7a,0xa8765e,0x584874,gold,night)
  dome.intensity=.454+.119*night+.93*overcast+.105*region;bounce.intensity=.11+.018*night;bounce.position.copy(lightDir).multiplyScalar(-1)
  const gallery=p.z< -507&&p.z> -630&&Math.abs(p.x)<87&&p.y>625&&p.y<735
  // On the open flight path only the rider and her mount receive the
  // near shadow. Spend the texels on fur, antlers and the edge of the silk.
  const flyingShot=!!s.previewRide&&!s.previewWalk
  const range=flyingShot?(s.mount===5?14:7):gallery?107:s.mount||s.flying?50:s.view?.index===4?9:23
  const side=flyingShot?1024:2048
  if(sun.shadow.mapSize.x!==side){
    sun.shadow.mapSize.set(side,side)
    sun.shadow.map?.setSize(side,side)
  }
  sun.shadow.bias=flyingShot?-.000048:-.00022
  if(gallery)sun.target.position.set(p.x*.46,677,-543)
  sun.position.copy(sun.target.position).addScaledVector(lightDir,gallery?183:118)
  sun.shadow.normalBias=flyingShot?.005:gallery?.05:.015;sun.shadow.camera.far=gallery?381:260
  if(sun.shadow.camera.right!==range){Object.assign(sun.shadow.camera,{left:-range,right:range,top:range,bottom:-range});sun.shadow.camera.updateProjectionMatrix()}
  drops(s)
  s.horizon=skyU.uHorizon.value;s.sunDir=sunVec;s.gold=gold;s.lightDir=lightDir;s.overcast=overcast
 }
 return {update,sky,sun,noise,dome,top:skyU.uTop.value}
}
