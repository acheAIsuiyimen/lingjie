import {festival,receiving} from './story-festival.js'
import {stonework,radiance} from './radiance.js'
import {selectiveIndex} from './architecture-visibility.js'
import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {rng,noiseGLSL} from './sky.js'
import {sites} from './sites.js'
const {sin,cos,PI,abs,hypot}=Math
const V=T.Vector3,C=T.Color
export function river(scene,sky){
 const r=rng(191)
 const water=new Reflector(new T.PlaneGeometry(8400,8400),{textureWidth:1024,textureHeight:640,multisample:0,clipBias:.001})
 water.rotation.x=-PI/2;water.position.y=.02
 water.name='照川 · 河面';scene.add(water)
 const mat=water.material
 Object.assign(mat.uniforms,{uCrop:{value:1},uT:{value:0},uLantern:{value:new T.Vector2(0,0)},uNoise:{value:sky.noise},uMirror:{value:0},uBreeze:{value:.4},uFog:{value:0},uNight:{value:0},uWet:{value:0},uHorizon:{value:new C()},uPos:{value:new V()},uFinish:{value:0},uSun:{value:new V()}})
 mat.vertexShader=`
 uniform mat4 textureMatrix;
 varying vec4 vUv;varying vec3 wp;
 void main(){
  vUv=textureMatrix*vec4(position,1.);
  wp=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`
 mat.fragmentShader=`
 varying vec4 vUv;varying vec3 wp;uniform sampler2D tDiffuse;
 uniform vec2 uLantern;
 uniform float uCrop,uT,uMirror,uWet,uNight,uFinish,uBreeze,uFog;uniform vec3 uHorizon,uPos,uSun;
 `+noiseGLSL+`
 vec2 droplet(vec2 at,float time){
   vec2 tile=floor(at);
   vec3 dice=texture2D(uNoise,(tile+.5)/256.).rgb;
   float cycle=fract(dice.r+time*.94);
   vec2 v=fract(at)-.5-(dice.yz-.5)*.26;
   float r=length(v);
   float phase=83.*(r-.31*cycle);
   return v/max(.01,r)*cos(phase)*exp(-.039*phase*phase)*(1.-cycle)*smoothstep(0.,.087,cycle)*(1.-smoothstep(.31,.37,r));
 }
 void main(){
 vec3 d=cameraPosition-wp;float dist=length(d);d=normalize(d);
 vec2 pos=wp.xz;
 float t=uT*.76;
 float deep=length(pos-uPos.xz);
 float wave=sin(13.*deep-t*10.)*(1.-smoothstep(1.,7.,deep))*(1.-smoothstep(.4,4.,uPos.y));
 float wake=.59+min(uBreeze,1.45)*.61;
 vec2 move=vec2(.13*t,.16*t);
 vec2 swell=vec2(n2(pos*.28+move),n2(pos*.36-move.yx))-.5;
 vec2 current=pos+swell*.273;
 vec2 drift=vec2(sin(dot(current,vec2(3.83,1.96))-t*2.12),sin(dot(current,vec2(1.34,3.12))+t*1.3))*.153+swell*.46;
 vec2 ripple=vec2(n2(current*vec2(4.1,.84)-move*2.),n2(current*vec2(1.35,5.6)+move.yx*3.))-.5;
 drift+=ripple*.66*(1.-smoothstep(16.,80.,dist));
 drift*=wake;
 drift+=vec2(wave,-wave)*.092;
 float nearWater=1.-smoothstep(16.,43.,dist);
 if(uWet>.04&&nearWater>0.) drift+=(droplet(pos*.83,t)+droplet(pos*1.21+7.,t*1.12))*.74*uWet*nearWater;
 drift*=mix(1.,.205,uFinish);
 float fres=pow(1.-clamp(d.y,0.,1.),3.);
 vec3 H=mix(uHorizon*.245,vec3(.015,.11,.13),.77);
 vec3 base=mix(vec3(.006,.054,.059),vec3(.002,.007,.018),uNight);
 vec3 col=mix(base,H,fres*(.28-.21*uNight));
 vec2 uv=vUv.xy/max(.01,vUv.w)+drift*vec2(.005,.017)*(1.-smoothstep(12.,85.,dist))*(.9+fres);
 vec3 mirrored=texture2D(tDiffuse,uCrop*clamp(uv,.002,.998)).rgb;
 vec2 softTap=vec2(.00094,.0031+abs(drift.y)*.006);
 mirrored=.55*mirrored+.225*(texture2D(tDiffuse,uCrop*clamp(uv+softTap,.002,.998)).rgb+texture2D(tDiffuse,uCrop*clamp(uv-softTap,.002,.998)).rgb);
 col+=mix(uHorizon*.32,mirrored*(.47+fres*.19),uMirror)*(.37+.38*fres);
 vec3 lightDir=reflect(-uSun,normalize(vec3(drift.x*.15,1.,drift.y*.15)));
 col+=pow(max(dot(lightDir,d),0.),360.)*vec3(2.,1.45,.94)*(1.-uNight);
 vec2 towards=normalize(wp.xz-cameraPosition.xz+.0001);
 float axial=dot(pos,towards);
 float beam=dot(pos,vec2(towards.y,-towards.x));
 float bend=dot(towards,drift);
 float gleam=exp(-1.84*abs(beam+4.52*bend))*(.44+1.27*smoothstep(.02,.24,bend));
 float amber=exp(-.017*abs(axial)-.00063*dot(pos,pos));
 col+=vec3(1.,.395,.092)*amber*(gleam+.138*exp(-.45*abs(beam)))*(.09+1.33*uNight);
 // Warm light from the procession slides across the specular peaks.
 vec2 offset=wp.xz-uLantern;
 float stretch=dot(offset,towards);
 float crosslight=dot(offset,vec2(towards.y,-towards.x));
 float pool=exp(-.038*abs(stretch)-.033*crosslight*crosslight);
 float spangle=smoothstep(.055,.32,abs(bend));
 col+=vec3(1.,.357,.047)*pool*(.051+.31*spangle)*(.064+.97*uNight);
 // The shaft through the old tree catches only the sunward ripple facets.
 // Keep this local to the pool and fade fine waves before they alias.
 if(pos.x>1120.&&pos.x<1430.&&abs(pos.y-16.)<94.&&dist<150.){
   vec2 creek=pos-vec2(1173.,8.7);
   float band=(creek.y-.263*creek.x+1.35*swell.y)/max(1.55,1.5+.143*creek.x);
   float patchLight=exp(-.88*band*band-.00087*(creek.x-23.)*(creek.x-23.));
   float v=length(pos-vec2(1188.,15.6));
   float rings=cos(9.5*v-3.1*t+1.8*swell.x+.84*ripple.y);
   float ringLight=smoothstep(.56,.98,rings)*exp(-.19*v*v)*(.28+.31*swell.x+.13*drift.x);
   float wide=n2(current*vec2(1.83,.48)-move);
   float chop=n2(current*vec2(5.3,1.77)+move*2.3);
   float slope=.53*chop+.29*wide+.18*(.5+ripple.x)+.16*drift.y;
   float sparks=smoothstep(.623,.795,slope);
   float fade=1.-smoothstep(.08,.43,fwidth(pos.x));
   float gleams=.036+.29*smoothstep(.44,.77,slope)+(1.96*sparks+.13*ringLight)*fade;
   col+=vec3(1.,.646,.196)*patchLight*gleams*(1.-uNight)*(1.-.8*uWet)*(1.-smoothstep(76.,140.,dist));
   col+=vec3(.16,.27,.225)*ringLight*fade*(1.-uNight);
 }
 float bank=(.054+.29*uFog)*smoothstep(12.,65.,dist)*(.29+.64*n2(pos*.032-vec2(t*.076,.0)));
 col=mix(col,uHorizon,bank);
 // At the western bend the water receives the same haze as the
 // neighbouring rock rather than the full brightness of the sky.
 float westFlood=1.-smoothstep(-1820.,-1090.,wp.x);
 vec3 distantWater=mix(uHorizon,uHorizon*vec3(.46,.52,.61),westFlood);
 col=mix(col,distantWater,smoothstep(230.,1550.,dist));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
 let state
 const before=water.onBeforeRender,target=water.getRenderTarget()
 const eye=new V(),prev=new V(),dir=new V(),rot=new T.Quaternion(),oldRot=rot.clone()
 const hidden=[],clip=new T.Vector4(),stats={frames:0,coverage:0,culled:0}
 water.userData.reflection=stats
 let last=-Infinity,fov=0,hfov=0,busy=false
 const savedViewport=new T.Vector4()
 let cropped=false,lastMotion=-Infinity
 // Estimate exposed water independently from the continuous ripple shader.
 function coverage(cam){
  let n=0
  for(let j=0;j<9;j++)for(let i=0;i<13;i++){
   dir.set((i-6)/6.5,(j-4)/4.5,.5).applyMatrix4(cam.projectionMatrixInverse).transformDirection(cam.matrixWorld)
   if(dir.y>=0)continue
   const t=(.02-eye.y)/dir.y,x=eye.x+t*dir.x,z=eye.z+t*dir.z
   if(abs(x)<166&&abs(z)>19&&abs(z)<130)continue
   if(abs(x)<4200&&abs(z)<4200)n++
  }
  return n/117
 }
 water.onBeforeRender=function(renderer,scene,cam,...rest){
  if(!state||busy)return
  eye.setFromMatrixPosition(cam.matrixWorld)
  const near=abs(eye.z)<84&&eye.y<83&&eye.y>.02
  mat.uniforms.uMirror.value=near?1:0
  if(!near){last=-Infinity;stats.coverage=0;return}
  const e=cam.projectionMatrix.elements,w=cam.matrixWorld.elements
  // Reflection flips screen X only. Scissor above the horizon including a
  // generous guard for distortion, filter taps and sub-frame camera motion.
  const top=cam.isPerspectiveCamera&&w[5]>.01?
    (w[9]-w[1]*e[8]/e[0]+abs(w[1]/e[0]))*e[5]/w[5]-e[9]:1
  if(top<=-1){last=-Infinity;stats.coverage=0;return}
  const cover=stats.coverage=coverage(cam)
  rot.setFromRotationMatrix(cam.matrixWorld)
  const distance=eye.distanceTo(prev),angle=rot.angleTo(oldRot)
  const q=state.settings.quality
  // While moving above the bridge, ripples low-pass the image to far
  // less than one source texel. Draw only part of the existing attachment.
  // World-space projection and the crop change together. No reallocation.
  const moving=state.speed>.4||distance>.09||angle>.013
  if(moving)lastMotion=state.t
  const compact=(q==='low'||q==='auto')&&!state.photo&&!state.forceMirror&&eye.y>1.21&&
    cover<(cropped?.53:.395)&&state.t>=lastMotion&&state.t-lastMotion<.55
  const scale=compact?(q==='low'?.5625:.75):1
  const changed=scale!==mat.uniforms.uCrop.value
  const wait=q==='high'?(.044+.035*(1.-Math.min(1,cover*3.3))):q==='low'?.133:
    distance>.06||angle>.009||state.speed>1?.052:
    .205-.118*Math.min(1,cover*3)
  if(!changed&&!state.photo&&!state.forceMirror&&!water.forceUpdate&&state.t>=last&&
     state.t-last<wait&&distance<.38&&angle<.048&&Math.abs(fov-e[5])<.009&&Math.abs(hfov-e[0])<.009)return
  const shadow=renderer.shadowMap,needs=shadow.needsUpdate,test=target.scissorTest
  clip.copy(target.scissor);savedViewport.copy(target.viewport)
  busy=true
  try{
   shadow.needsUpdate=false
   target.scissorTest=true
   const w=target.width*scale,h=target.height*scale
   target.viewport.set(0,0,w,h)
   target.scissor.set(0,0,w,Math.min(h,Math.ceil(h*(.60+top*.5))))
   // Fine forest ground cover beyond the eastern ridge cannot be seen
   // from the city. Keep the ridge, sky, all lamps, actors and river props.
   if(abs(eye.x)<260&&eye.y<48){
    for(const o of scene.children){
     if(!o.visible)continue
     if(o.name==='千岁林'||o.name==='守木庐 / 暖枝'||/^山林 [34] /.test(o.name)){
      hidden.push(o);o.visible=false
     }
     if(o.name==='三地器物')for(const a of o.children){
      if(a.visible&&(a.name==='A25'||a.name==='A26')){hidden.push(a);a.visible=false}
     }
    }
   }
   stats.culled=hidden.length
   scene.userData.mirrorPass=true
   before.call(this,renderer,scene,cam,...rest)
   mat.uniforms.uCrop.value=scale;cropped=compact;stats.scale=scale;stats.coverage=cover
   prev.copy(eye);oldRot.copy(rot);last=state.t;fov=e[5];hfov=e[0];stats.frames++
  }finally{
   scene.userData.mirrorPass=false
   for(const o of hidden)o.visible=true
   hidden.length=0
   target.viewport.copy(savedViewport);target.scissor.copy(clip);target.scissorTest=test
   shadow.needsUpdate=needs
   busy=false
  }
 }
 const boat=new T.Group();scene.add(boat)
 function part(g,color,x,y,z,basic=false){
  let mesh=new T.Mesh(g,basic?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color}))
  mesh.position.set(x,y,z);boat.add(mesh);mesh.castShadow=true;return mesh
 }
 const mesh=part(new T.SphereGeometry(1,26,11,0,PI*2,PI*.46,PI*.54),0x5c301f,0,.44,0)
 mesh.scale.set(4.25,.74,1.1)
 part(new T.BoxGeometry(7.1,.1,1.46),0x8e5941,0,.5,0)
 const shade=part(new T.CylinderGeometry(.95,.95,3.3,14,1,true,-PI*.5,PI),0x594737,0,.58,0)
 shade.rotation.z=-PI/2;shade.rotation.y=PI*.5;shade.rotation.order='ZXY';shade.material.side=T.DoubleSide
 for(let i=0;i<6;i++){let x=-1.65+i*.66;let o=part(new T.TorusGeometry(.953,.043,5,20,PI),0x2e201e,x,.57,0);o.rotation.y=PI*.5}
 part(new T.CylinderGeometry(.032,.048,2.18,7),0x362527,3,1.37,0)
 part(new T.SphereGeometry(.23,9,6),new C(0xffae53).multiplyScalar(3),3,2.3,0,true)
 return {stats,update(s){
  state=s
  boat.position.set(117*sin(s.t*.034),.061*sin(s.t*1.2),sin(s.t*.042)*3.5);boat.rotation.z=.014*sin(s.t*1.19)
  if(s.boat)boat.position.set(s.pos.x-2.22,.06*sin(s.t*1.2),s.pos.z)
  const u=mat.uniforms
  if(s.parade)u.uLantern.value.set(s.parade.x,s.parade.z-2.2)
  u.uT.value=s.t;u.uNight.value=s.night;u.uHorizon.value.copy(s.horizon);u.uWet.value=s.rain;u.uBreeze.value=s.wind;u.uFog.value=s.fogBank;u.uPos.value.copy(s.pos)
  u.uFinish.value=+(s.miracle===2||s.mount===2&&(s.speed<.6||s.skill===2));u.uSun.value.copy(s.sunDir)
 }}
}
export function artifacts(scene,actors,arch,load){
 const atmosphere=radiance(scene,rng(1529))
 const group=new T.Group();group.name='三地器物';scene.add(group)
 const eye=new T.PointLight(0xffb566,5,9,1.65);scene.add(eye)
 const lampGlow=new T.PointLight(0xff963d,14,15,1.92);scene.add(lampGlow)
 // Warm key over the stage and a quieter bounce from the river.
 const key=new T.PointLight(0xffbb72,12.5,6.4,2);key.position.set(51.76,4.63,20.74);scene.add(key)
 const parade=festival(group,actors),receive=receiving(group,actors,eye)
 const roster={...arch.anchors,A25:[1216,-1,58],A26:[1310,-5,-27]}
 const art={},asked=new Set()
 const sculptureScale={L01:1.43,L02:1.43,L03:1.65,B01:1.08,B02:1.08,A26:.73}
 const rotations={A15:0,L01:0,L02:0,L03:PI,B01:-PI/2,B02:PI/2,A25:0,A26:0}
 async function bring(id){
  if(asked.has(id))return
  asked.add(id)
  let o=await load(id);if(!o)return
  art[id]=o;o.scale.setScalar(sculptureScale[id]||1);o.position.fromArray(roster[id]);o.rotation.y=rotations[id];o.name=id
  o.traverse(m=>{
   if(!m.isMesh)return
   m.castShadow=true;m.receiveShadow=true
   if(/^[BL]/.test(id))stonework(m.material,id[0]==='B')
   // The two guardians breathe via a rigid transform. Their local vertices
   // stay fixed, so both the view and sun can reuse the original GLB cells.
   if(/^(B0[12]|L0[123])$/.test(id)&&selectiveIndex(m,2.75,{ordered:true})){
    m.userData.rigidRelief=true
    m.userData.trimStatic=true
   }
   if(id==='L01'||id==='L02'||id==='L03'){let b=new T.Box3().setFromObject(m);o.position.z+=(id==='L03'?1:-1)*((b.max.z-b.min.z)*.46-.14)}
  })
  if(id==='A15')parade.dress(o)
  group.add(o)
 }
 const hang={1:[-2.2,652.1,-600],2:[-5.6,644.4,-472],4:[84,619.2,-491],5:[-84,568,-423],6:[4.28,6.18,0],7:[-25,4.2,-26],8:[49,4.35,20],10:[107,4.1,-19.4],11:[1172,3.18,10],12:[1249,8.18,-33],13:[1342,3.12,21],14:[1319,55.3,-48]}
 function lightbox(pic=null,shape=1,paper=0){
  const obj=new T.Group(),rh=[.45,.47,.32][shape]||.44,ht=[.7,.85,1.2][shape]||.78
  const sides=shape===1?6:28,wood=new T.MeshStandardMaterial({color:0x612a1b,roughness:.77})
  const add=(g,m,x,y,z)=>{let a=new T.Mesh(g,m);a.position.set(x,y,z);obj.add(a);return a}
  let mat=new T.MeshBasicMaterial({color:new C([0xffc376,0xffebc2,0xc2efff][paper]||0xffce86).multiplyScalar(pic?1.37:1.69),side:T.DoubleSide})
  if(!pic)mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 paper;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n paper=position;')
   shader.fragmentShader='varying vec3 paper;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float a=atan(paper.x,paper.z);
    float grain=.023*cos(142.*paper.y)*(1.-smoothstep(.27,1.24,142.*fwidth(paper.y)));
    float motif=pow(.5+.5*cos(12.*a),4.);
    float band=abs(abs(paper.y)-.281-.026*motif);
    float reed=smoothstep(.011,.033,band);
    float warmth=exp(-14.*paper.y*paper.y);
    diffuseColor.rgb*=vec3(1.,.64,.43)*(.38+.95*warmth+grain)*(.59+.41*reed);
   `)
  }
  if(pic){mat.map=new T.TextureLoader().load(pic);mat.map.colorSpace=T.SRGBColorSpace}
  let shell=add(shape===0?new T.SphereGeometry(rh,24,15):new T.CylinderGeometry(rh,rh,ht,sides,1,true),mat,0,0,0)
  for(let a of [-1,1])add(new T.CylinderGeometry(rh*.99,rh*.99,.042,sides),wood,0,.5*ht*a,0)
  for(let i=0;i<6;i++)add(new T.CylinderGeometry(.012,.012,ht,4),wood,sin(i*PI/3)*rh,0,cos(i*PI/3)*rh)
  add(new T.CylinderGeometry(.012,.01,.31,6),wood,0,ht*.5+.15,0)
  add(new T.CylinderGeometry(.022,.035,.34,6),new T.MeshStandardMaterial({color:0x951b10}),0,-ht*.5-.17,0)
  return obj
 }
 const guide=lightbox(),saved=new Map();group.add(guide);guide.scale.setScalar(.69)
 const rand=rng(591),count=450
 const fire=new T.InstancedMesh(new T.CylinderGeometry(.23,.2,.62,6),new T.MeshBasicMaterial({color:new C(0xffa458).multiplyScalar(2.56)}),count)
 fire.frustumCulled=false;group.add(fire)
 const sparks=[];for(let i=0;i<count;i++)sparks.push([(rand()-.5)*375,rand()*83,rand()*212-106,rand()*1.31+.38])
 const landing=new T.Mesh(new T.TorusGeometry(.86,.033,6,48),new T.MeshBasicMaterial({color:new C(0xffdf8c).multiplyScalar(2.12)}))
 landing.rotation.x=PI*.5;group.add(landing)
 // A few ribbons of starlight trace the shape of the living canopy.
 const swirl=[],tint=[]
 for(let j=0;j<3;j++)for(let i=0;i<280;i++){
  const a=i/279,r=41+74*a+(rand()-.5)*12,q=a*5.8+j*2.09+.055*rand()
  swirl.push(1300+Math.cos(q)*r,79+a*199+5*Math.cos(7*q)+(rand()-.5)*7,Math.sin(q)*r)
  tint.push(a,j,rand())
 }
 const stars=new T.BufferGeometry()
 stars.setAttribute('position',new T.Float32BufferAttribute(swirl,3));stars.setAttribute('pulse',new T.Float32BufferAttribute(tint,3))
 const path=new T.Points(stars,new T.ShaderMaterial({uniforms:{clock:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`attribute vec3 pulse;uniform float clock;varying vec3 color;
   void main(){
    float a=.5+.5*sin(pulse.x*16.-clock*.72+pulse.y);
    vec3 p=position+vec3(0.,4.*sin(clock*.52+pulse.x*15.+pulse.y),3.*cos(clock*.44+pulse.z*2.));
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    color=mix(vec3(1.,.51,.095),vec3(.25,.84,1.),pulse.y*.38)*(.55+2.42*a);
    gl_PointSize=clamp((.28+pulse.z)*1510./max(1.,-mv.z),1.,24.);
   }`,
  fragmentShader:`varying vec3 color; void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p);
   gl_FragColor=vec4(color,(exp(-r*67.)+.15*exp(-r*18.))*(1.-smoothstep(.16,.25,r)));}`}))
 path.name='树上星河';path.frustumCulled=false;group.add(path)
 // Three opalescent strands run through the three-dimensional star field.
 const ribbon=new T.PlaneGeometry(1,1,250,1),ink=new T.ShaderMaterial({
  uniforms:{clock:path.material.uniforms.clock},transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  vertexShader:`uniform float clock;varying vec2 v;void main(){
   v=uv;float h=uv.x,branch=position.z;
   float theta=5.8*h+branch*2.09+.02;
   float r=41.+74.*h;
   float center=79.+199.*h+5.*cos(7.*theta)+4.*sin(clock*.52+h*15.+branch);
   vec3 p=vec3(1300.+cos(theta)*r,center+(v.y-.5)*18.,sin(theta)*r+3.*cos(clock*.44+1.));
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  fragmentShader:`varying vec2 v;uniform float clock;void main(){
   float a=sin(11.*v.x-.61*clock), y=v.y-.5, f=y-.09*sin(25.*v.x+clock*.35);
   float light=.036*exp(-26.*y*y)+.105*exp(-431.*f*f)+.23*exp(-2800.*y*y);
   vec3 col=mix(vec3(.28,.81,1.),vec3(1.,.742,.37),.5+.5*a);
   gl_FragColor=vec4(col,light*(.86+.35*a)*smoothstep(.05,.32,v.x)*(1.-smoothstep(.89,1.,v.x)));
  }`
 })
 for(let i=0;i<3;i++){
   const strip=new T.Mesh(ribbon.clone().translate(0,0,i),ink)
   strip.name='星河 · 流光';strip.frustumCulled=false;path.add(strip)
 }
 ribbon.dispose()
 const temp=new T.Object3D()
 function renew(arr){
  for(const [site,o] of saved){if(arr.find(l=>l.site===site&&l.image===o.userData.src))continue
   o.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()});group.remove(o);saved.delete(site)}
  for(const l of arr){
   if(saved.has(l.site))continue
   let obj=lightbox(l.image,l.shape,l.paper),point=sites[l.site-1]
   obj.position.fromArray(hang[l.site]||[point.x+1.2,point.y+2,point.z]);obj.userData.src=l.image;group.add(obj);saved.set(l.site,obj)
  }
 }
 function update(s){
  atmosphere(s)
  const p=s.pos,t=s.t
  for(let [id,pos] of Object.entries(roster)){
   let d=hypot(p.x-pos[0],p.z-pos[2],p.y-pos[1]);if(d<(id==='A26'?1500:id[0]==='L'?270:520))bring(id)
   if(art[id])art[id].visible=d<(id==='A26'?1700:id[0]==='L'?325:680)
  }
  parade.update(s,art.A15)
  if(art.B01)art.B01.rotation.x=sin(t*.24)*.04
  if(art.B02)art.B02.scale.y=sculptureScale.B02*(1+sin(t*.75)*.008)
  path.visible=s.miracle===3&&p.x>820;path.material.uniforms.clock.value=t
  landing.visible=!!s.landing&&!s.photo
  if(s.landing)landing.position.fromArray(s.landing)
  renew(s.lamps)
  for(const [index,l] of saved){l.rotation.y=t*.125;l.rotation.z=.092*sin(index+t*1.2);l.visible=p.distanceToSquared(l.position)<32000}
  guide.visible=s.started&&!s.cinema&&s.view?.index!==3&&!s.photo&&!s.receiveLamp&&!s.encounter&&s.stage<2&&s.settings.guidance!==false&&(s.stage===0||s.site!==6||s.distance>15)
  let site=sites[(s.stage===0?1:s.target||6)-1]||sites[0]
  const delta=new V(site.x,site.y+1.4,site.z).sub(p)
  if(s.stage===0)guide.position.set(-.78,651.2+.18*sin(t*1.6),-602.3)
  else guide.position.copy(p).add(delta.clampLength(0,7+s.speed*.56)).add(new V(0,1.1+.2*sin(t*1.7),0))
  guide.rotation.y=t*.54;guide.rotation.z=sin(t)*.115
  eye.position.copy(guide.position);eye.intensity=guide.visible?5:0
  if(!guide.visible&&saved.size){let o=[...saved.values()].sort((a,b)=>a.position.distanceToSquared(p)-b.position.distanceToSquared(p))[0];eye.position.copy(o.position);eye.intensity=5}
  key.intensity=7.3+6.5*s.night
  if(p.y>595){
   lampGlow.position.set(p.x+2.4,p.y+2.32,p.z+1.49);lampGlow.intensity=3.45
  }else if(Math.abs(p.x-53)<12&&Math.abs(p.z-22)<9){
   lampGlow.position.set(54.3,4.4,22.91);lampGlow.intensity=9.5
  }else{
   const {x,y,z}=s.parade
   const flicker=s.settings.lowFlash?1:1+.034*sin(t*4.7)+.026*sin(t*6.2)
   lampGlow.position.set(x-.91,y+.11,z-3.83);lampGlow.intensity=(9+14*s.night)*flicker
   if(!guide.visible&&(!saved.size||p.lengthSq()<44**2)){
    eye.position.set(x-1.04,y+.29,z+1.12);eye.intensity=(6.7+9.6*s.night)*flicker
   }
  }
  fire.visible=s.pos.y<390&&(s.night>.15||s.finale||s.miracle===2);fire.count=s.finale||s.miracle===2?count:95
  if(fire.visible){
   for(let i=0;i<fire.count;i++){
    const [x,y,z,k]=sparks[i];temp.position.set(x+sin(t*.15+y)*2,15+(y+t*.72)%83,z+cos(t*.18+x)*3);temp.scale.setScalar(k);temp.rotation.z=sin(t+z)*.14;temp.updateMatrix();fire.setMatrixAt(i,temp.matrix)
   }
   fire.instanceMatrix.needsUpdate=true
  }
 }
 function afterActors(s){parade.after(art.A15);receive(s)}
 return {update,afterActors,art,bring,saved,group}
}
