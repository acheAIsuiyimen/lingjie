import {createClouds} from './vapour.js'
import * as T from 'three'
// A linear light path with dual scale scattering. Depth-aware focus for portraits and stills.
export function createLens(renderer,scene,camera){
 const c=new T.OrthographicCamera(-1,1,1,-1,0,1), quad=new T.Mesh(new T.PlaneGeometry(2,2)),pass=new T.Scene()
 pass.add(quad)
 const canHdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(32,32,{type:canHdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer,generateMipmaps:false})
 const world=target(true);world.depthTexture=new T.DepthTexture(32,32,T.UnsignedIntType)
 const clouds=createClouds(world.depthTexture,camera)
 const glow=target(),haze=target(),wide=target(),shaft=target(),portraitPoint=new T.Vector3(),sun=new T.Vector3()
 const texel=new T.Vector2()
 const uniforms={banks:{value:clouds.target.texture},shafts:{value:shaft.texture},sunUV:{value:new T.Vector2()},sunGain:{value:0},viewScale:{value:new T.Vector2()},eyeY:{value:0},contact:{value:1},sceneTex:{value:world.texture},glowTex:{value:glow.texture},hazeTex:{value:haze.texture},wideTex:{value:wide.texture},zMap:{value:world.depthTexture},texel:{value:texel},zRange:{value:new T.Vector2(camera.near,camera.far)},aperture:{value:0},focus:{value:6},tint:{value:new T.Color()},mist:{value:0},gold:{value:0},night:{value:0},bloom:{value:1}}
 function shader(fs,extra={}){
  return new T.ShaderMaterial({uniforms:{...uniforms,...extra},depthWrite:false,depthTest:false,vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 uv0;uniform vec2 texel; uniform sampler2D sceneTex;\n'+fs})
 }
 const soft=shader(`
 uniform sampler2D fromTex;uniform vec2 pitch;uniform bool high;
 void main(){
 vec3 c=texture2D(fromTex,uv0).rgb*.2;
 for(int i=0;i<8;i++){
   vec2 r=vec2(cos(float(i)*.78539),sin(float(i)*.78539));
   c+=texture2D(fromTex,uv0+pitch*r).rgb*.10;
 }
 if(high){
   float a=dot(c,vec3(.28,.55,.17))*.64+.36*max(c.r,max(c.g,c.b));
   c=clamp(c,vec3(0.),vec3(4.))*smoothstep(.79,2.44,a);
 }
 gl_FragColor=vec4(c,1.);
 }`,{fromTex:{value:null},pitch:{value:new T.Vector2()},high:{value:false}})
 // Integrate shafts at quarter resolution. The scene depth, not a sprite,
 // masks the light through real gaps in the roof, cloth and canopy.
 const scatter=shader(`
 uniform sampler2D zMap;
 uniform vec2 sunUV;
 uniform float sunGain;
 void main(){
   vec2 r=sunUV-uv0;
   if(sunGain<=.0001){gl_FragColor=vec4(0.);return;}
   float w=1.,a=0.;
   for(int i=0;i<32;i++){
     vec2 p=uv0+r*((float(i)+.5)/43.);
     if(max(abs(p.x-.5),abs(p.y-.5))>.499)break;
     float z=texture2D(zMap,p).x;
     vec3 c=texture2D(sceneTex,p).rgb;
     float luc=smoothstep(.64,1.86,dot(c,vec3(.34,.55,.11)));
     a+=w*(.14+.86*luc)*smoothstep(.995,.99976,z);
     w*=.966;
   }
   gl_FragColor=vec4(vec3(a*.05*sunGain*exp(-2.85*length(r))),1.);
 }`)
 // Ping-pong one texel in linear space. A new light level takes longer
 // to reveal shadow detail than to protect highlights. No CPU readback.
 const pupils=[target(),target()]
 for(const p of pupils)p.setSize(1,1)
 let index=0,first=true
 const meter=shader(`
 uniform sampler2D oldPupil,banks;
 uniform float lapse,initial;
 void main(){
  float luma=0.;
  for(int j=0;j<9;j++)for(int i=0;i<13;i++){
    vec2 p=vec2(float(i)/12.,float(j)/8.)*.84+.08;
    vec4 cloud=texture2D(banks,p);
    vec3 c=texture2D(sceneTex,p).rgb*(1.-cloud.a)+cloud.rgb;
    luma+=log2(.015+min(3.,dot(c,vec3(.2126,.7152,.0722))));
  }
  float wanted=clamp((log2(.134)-luma/117.)*.205,-.34,.54);
  float old=texture2D(oldPupil,vec2(.5)).r*2.-1.;
  float rate=wanted<old?3.35:1.04;
  float ev=mix(old,wanted,max(initial,1.-exp(-lapse*rate)));
  gl_FragColor=vec4(ev*.5+.5,0.,0.,1.);
 }`,{oldPupil:{value:null},lapse:{value:0},initial:{value:1}})
 uniforms.pupil={value:null};uniforms.adaptation={value:1};uniforms.change={value:0};uniforms.recover={value:0}
 // The main frame stays at native preset resolution. A small depth-gated
 // gather is enough to integrate a disk behind the person. Keep the result
 // premultiplied until the last interpolation across the silhouette.
 const bokeh=target()
 let primed=false
 const optics={radius:{value:4},plane:{value:3}}
 const defocus=shader(`
 uniform sampler2D zMap;
 uniform float radius,plane;
 uniform vec2 zRange;
 void main(){
   vec4 sum=vec4(0.);
   for(int i=0;i<12;i++){
     float angle=(float(i)+.28)*2.39996323;
     vec2 d=texel*radius*sqrt((float(i)+.28)/12.)*vec2(cos(angle),sin(angle));
     vec2 pixel=uv0+d;
     float t=texture2D(zMap,pixel).r;
     float z=zRange.x*zRange.y/(zRange.y-t*(zRange.y-zRange.x));
     float k=smoothstep(plane+.19,plane+.76,z);
     vec3 sampleLJ=texture2D(sceneTex,pixel).rgb;
     sum+=vec4(sampleLJ,1.)*k;
   }
   gl_FragColor=sum/12.;
 }`,optics)
 uniforms.farField={value:bokeh.texture}
 uniforms.portrait={value:0};uniforms.backDepth={value:3.4}
 const final=shader(`
 uniform sampler2D banks,zMap,glowTex,hazeTex,wideTex,shafts;
 uniform vec2 viewScale;
 uniform sampler2D farField;
 uniform float portrait,backDepth;
 uniform float contact,adaptation,eyeY,change,recover;
 uniform sampler2D pupil;
 uniform vec2 zRange;
 uniform vec3 tint;
 uniform float aperture,focus,mist,gold,night,bloom;
 float depth(vec2 uv){
  float a=texture2D(zMap,uv).r;
  return zRange.x*zRange.y/(zRange.y-a*(zRange.y-zRange.x));
 }
 // Opposed depth taps cancel out on sloping stone, retaining only creases.
 float occlusion(vec2 uv,float z){
   if(z>160.||contact<.5)return 0.;
   vec2 radius=texel*clamp(.46/max(.001,viewScale.y*texel.y*z),6.,27.);
   float ao=0.;
   for(int i=0;i<7;i++){
     float a=float(i)*1.19998;
     vec2 r=radius*vec2(cos(a),sin(a))*(.112+.133*float(i));
     float width=max(.003,length(r*viewScale)*z);
     float p=(z-depth(uv+r))/width,q=(z-depth(uv-r))/width;
     // Odd, bounded slope response; paired taps cancel a plane.
     vec2 slope=vec2(p,q);
     vec2 angle=slope*inversesqrt(1.+.539*slope*slope);
     float k=angle.x+angle.y-.096;
     ao+=max(0.,k)*(1.-smoothstep(2.,10.,max(abs(p),abs(q))));
   }
   return min(.43,ao*.071)*(1.-smoothstep(37.,156.,z));
 }
 vec3 frame(vec2 uv,float z){
  vec3 base=texture2D(sceneTex,uv).rgb;
  // Resolve the moving HDR surface at display resolution. Limit local
  // contrast around white hems so reconstruction never draws a bright halo.
  if(recover>0.&&aperture<.001){
   vec3 x=texture2D(sceneTex,uv+vec2(texel.x,0.)).rgb+texture2D(sceneTex,uv-vec2(texel.x,0.)).rgb;
   vec3 y=texture2D(sceneTex,uv+vec2(0.,texel.y)).rgb+texture2D(sceneTex,uv-vec2(0.,texel.y)).rgb;
   vec3 offset=base-.25*(x+y);
   vec3 limit=.103*base+.003;
   base+=clamp(offset*recover,-limit,limit);
  }
  if(portrait>.001){
    // Leave the near robe, lashes, motion and ornaments at full frequency.
    float mixLJ=smoothstep(focus+.35,focus+backDepth,z)*portrait;
    if(mixLJ<.002)return base;
    vec4 farLJ=texture2D(farField,uv);
    return mix(base,farLJ.rgb/max(farLJ.a,.065),mixLJ*smoothstep(.064,.31,farLJ.a));
  }
  if(aperture<.001)return base;
  float radius=clamp(abs(z-focus)/max(z,1.),0.,1.)*aperture*texel.y*13.;
  if(radius<.001)return base;
  float weight=1.;
  for(int i=0;i<14;i++){
   float a=float(i)*2.399963;
   vec2 st=uv+vec2(cos(a)*texel.x/texel.y,sin(a))*radius*sqrt((float(i)+1.)/14.);
   float k=step(min(focus,z)*.75,depth(st));
   base+=texture2D(sceneTex,st).rgb*k;weight+=k;
  }
  return base/weight;
 }
 void main(){
 vec2 uv=uv0;
 float z=depth(uv);vec3 col=frame(uv,z)*(1.-occlusion(uv,z));
 vec3 spread=texture2D(glowTex,uv).rgb*.21+texture2D(hazeTex,uv).rgb*.33+texture2D(wideTex,uv).rgb*.46;
 float v=dot(uv-.5,uv-.5);
 float fog=(1.-exp(-z*mist))*(1.-smoothstep(1500.,5100.,z));
 col=mix(col,tint,fog);
 // Cloud colour is premultiplied. Keep it out of the hair, antlers
 // and costume, and reject taps across hard near/far transitions.
 vec4 veil=texture2D(banks,uv);
 float edge=abs(dFdx(z))+abs(dFdy(z));
 if(z>30.&&z<6900.&&edge>z*.035){
   vec2 grid=vec2(textureSize(banks,0));
   vec2 fc=uv*grid-.5;
   vec2 t=fract(fc),a=(floor(fc)+.5)/grid;
   float weights=0.;
   vec4 sum=vec4(0.);
   for(int i=0;i<4;i++){
     vec2 offset=vec2(float(i%2),float(i/2));
     vec2 p=a+offset/grid;
     float w=dot(vec2(1.-t.x,t.x),vec2(1.-offset.x,offset.x))*dot(vec2(1.-t.y,t.y),vec2(1.-offset.y,offset.y));
     w*=1.-smoothstep(.028,.15,abs(depth(p)-z)/z);
     sum+=texture2D(banks,p)*w;
     weights+=w;
   }
   if(weights>.12)veil=sum/weights;
 }
 vec3 cameraRay=vec3((uv-.5)*viewScale,-1.);
 float distanceToCloud=z*length(cameraRay);
 float volumeHeight=smoothstep(120.,315.,eyeY);
 float layer=smoothstep(mix(116.,30.,volumeHeight),mix(174.,56.,volumeHeight),min(z*1.04,distanceToCloud));
 col=col*(1.-veil.a*layer)+veil.rgb*layer;
 vec3 warmth=mix(vec3(1.,.947,.855),vec3(1.,.781,.553),gold);
 col+=spread*warmth*(.118+.129*night+.041*gold)*bloom;
 vec3 radiant=texture2D(wideTex,uv).rgb;
 col+=radiant*vec3(.054,.032,.019)*bloom*(1.-smoothstep(.16,.7,veil.a));
 float shaft=texture2D(shafts,uv).r;
 col+=mix(vec3(1.,.81,.54),vec3(1.,.52,.19),gold)*shaft*bloom*(1.-.65*veil.a);
 float l=dot(col,vec3(.23,.63,.14));
 // Keep blue-grey penumbrae under the roof. Bright shoulders compress
 // gently, so fine lit details survive very different times of day.
 float peak=max(col.r,max(col.b,col.g));
 float fade=smoothstep(.66,3.9,peak);
 // Preserve the local colour of cinnabar and indigo. Desaturate
 // only at the highlight shoulder, not the midtone architecture.
 col=mix(vec3(l),col,1.038-.044*night-.235*fade);
 col*=mix(vec3(.906,.975,1.061),vec3(1.045,1.026,.984),smoothstep(.022,.448,l));
 float k=smoothstep(.15,1.12,l);
 col+=vec3(.001,.002,.004)*(1.-k);
 col*=mix(vec3(.978,.997,1.01),vec3(1.018,1.007,.987),k*gold);
 col*=1.-.41*v;
 col*=.952+.074*smoothstep(.009,.14,l);
 // Cooler ambient skylight under warm, low sun. No extra emissive blue
 // in the darks. Keep white silk below the ACES shoulder.
 float warmKey=gold*(1.-night);
 float lightBand=smoothstep(.087,.83,l);
 col*=mix(mix(vec3(.949,.986,1.034),vec3(1.036,1.012,.964),lightBand),
          mix(vec3(.988,.984,1.04),vec3(1.092,1.026,.913),lightBand),warmKey);
 col*=1.-.085*smoothstep(.63,1.36,l)*(1.-smoothstep(1.48,3.5,l));
 col*=exp2(adaptation*(texture2D(pupil,vec2(.5)).r*2.-1.));
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.038,.073,.114),change);
 }`)
 function down(from,out,k,high){
  soft.uniforms.fromTex.value=from.texture;soft.uniforms.high.value=high
  soft.uniforms.pitch.value.set(k/from.width,k/from.height)
  quad.material=soft;renderer.setRenderTarget(out);renderer.render(pass,c)
 }
 let samples,shaftLit=true
 function draw(s){
  const output=renderer.domElement,health=s.frameHealth
  const ratio=s.settings.quality==='auto'&&!s.photo&&!s.forceMirror&&!s.view?.shot&&s.dt>0?(health?.scale??1):1
  const w=ratio===1?output.width:Math.round(output.width*ratio/2)*2
  const h=ratio===1?output.height:Math.round(output.height*ratio/2)*2
  if(health){health.width=w;health.height=h}
  uniforms.recover.value=Math.min(.46,2.12*(1-ratio))
  const aa=s.settings.quality==='low'?0:2
  if(w!==world.width||h!==world.height||aa!==samples){
   if(samples!==undefined&&aa!==samples&&w===world.width&&h===world.height)world.dispose()
   world.samples=samples=aa
   world.setSize(w,h);texel.set(1/w,1/h)
   shaftLit=true
   shaft.setSize(Math.ceil(w*.25),Math.ceil(h*.25));glow.setSize(Math.ceil(w*.25),Math.ceil(h*.25));haze.setSize(Math.ceil(w*.1),Math.ceil(h*.1));wide.setSize(Math.ceil(w*.05),Math.ceil(h*.05))
  }
  // A vertical shot from the empty upper tier has no visible receiver
  // for ground shadows. The statues use their own baked sky occlusion.
  // Only suspend updates during this draw; never leak the state to the
  // wardrobe, stills, the temple eaves or a returning player camera.
  const overhead=s.view?.index===11&&s.view.shot&&!s.photo&&camera.position.y>=898&&
    -camera.matrixWorld.elements[9]>.994
  const map=renderer.shadowMap,wasAuto=map.autoUpdate
  s.highSky=!!overhead
  if(overhead)map.autoUpdate=false
  try{
   renderer.setRenderTarget(world);renderer.render(scene,camera)
  }finally{map.autoUpdate=wasAuto}
  const counts={...renderer.info.render}
  clouds.update(s,w,h,renderer,quad,pass,c)
  uniforms.banks.value=clouds.target.texture
  down(world,glow,1.55,true);down(glow,haze,2.18,false);down(haze,wide,3.68,false)
  uniforms.eyeY.value=camera.position.y;uniforms.contact.value=aa?1:0
  uniforms.viewScale.value.set(2/camera.projectionMatrix.elements[0],2/camera.projectionMatrix.elements[5])
  sun.copy(s.lightDir).transformDirection(camera.matrixWorldInverse)
  const cosine=-sun.z
  if(cosine>.27)sun.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5)
  uniforms.sunUV.value.set(sun.x,sun.y)
  uniforms.sunGain.value=(aa?1:0)*(1-s.night)*(1-s.overcast)*T.MathUtils.smoothstep(cosine,.35,.75)*(.28+.49*s.gold)
  const lit=uniforms.sunGain.value>.0001
  if(lit||shaftLit){
   quad.material=scatter;renderer.setRenderTarget(shaft);renderer.render(pass,c)
  }
  shaftLit=lit
  const locked=s.lockExposure||s.photo||s.settings.lowFlash
  if(!locked||first){
   meter.uniforms.oldPupil.value=pupils[index].texture
   meter.uniforms.lapse.value=Math.max(0,s.dt);meter.uniforms.initial.value=first?1:0
   quad.material=meter;index^=1;renderer.setRenderTarget(pupils[index]);renderer.render(pass,c)
   first=false
  }
  uniforms.change.value=s.rideFade||0
  uniforms.adaptation.value=locked?0:1;uniforms.pupil.value=pupils[index].texture
  quad.material=final
  // Optical separation in close-up. Work in eye space, with a depth
  // threshold in frame() so the whole face and its moving hair stay sharp.
  const head=portraitPoint.copy(s.pos);head.y+=s.lampStudy?.995:1.62
  head.applyMatrix4(camera.matrixWorldInverse)
  const {smoothstep:ease}=T.MathUtils
  const close=!s.photo&&!s.mount&&!s.hidePlayer&&camera.fov<39&&head.z<-.75?
    (1-ease(camera.fov,20,39))*(1-ease(-head.z,2.32,3.35))*(1-ease(Math.hypot(head.x,head.y),.27,.65)):0
  uniforms.aperture.value=s.photo?.aperture??0
  const track=!!s.previewWalk&&!s.previewArc&&s.walkScene===1&&!s.hidePlayer&&!s.photo
  const portrait=s.lampStudy?.72:track?.88:Math.min(1,close*1.8)
  uniforms.focus.value=s.photo?.focus??(portrait?-head.z-.06:6)
  uniforms.portrait.value=portrait
  uniforms.backDepth.value=s.lampStudy?1.12:3.4
  if(portrait>.001||!primed){
   const scale=Math.min(1.32,h/1080)
   bokeh.setSize(Math.ceil(w*.5),Math.ceil(h*.5))
   optics.plane.value=uniforms.focus.value
   optics.radius.value=(s.lampStudy?2.86:track?3.56:7.61)*scale
   quad.material=defocus;renderer.setRenderTarget(bokeh);renderer.render(pass,c)
   quad.material=final
   primed=true
  }
  uniforms.tint.value.copy(s.horizon).multiplyScalar(s.night>.5?.52:.66)
  uniforms.gold.value=s.gold;uniforms.night.value=s.night;uniforms.bloom.value=s.settings.lowFlash?.45:1
  const {smoothstep,lerp}=T.MathUtils
  const upper=lerp(.000095,.000174,smoothstep(s.pos.x,-415,-242))
  const lower=lerp(.00084,.00108,smoothstep(s.pos.x,923,1156))
  const air=lerp(lower,upper,smoothstep(s.pos.y,277,470))
  uniforms.mist.value=lerp(.000095,air,smoothstep(s.pos.x,-416,-232))*(1-.902*smoothstep(-camera.matrixWorld.elements[9],.28,.58))
  renderer.setRenderTarget(null);renderer.render(pass,c)
  s.drawCalls=counts.calls;s.triangles=counts.triangles
 }
 // Compile with the same target type as the live pass. Compiling to
 // the canvas here would build a second, unused tone-mapped variant.
 function prime(root){
   const prev=renderer.getRenderTarget()
   try{
     renderer.setRenderTarget(world)
     // Some materials can be replaced during asynchronous asset loading.
     // Compile now and wait for the shared GPU fence after the warm-up draws.
     renderer.compile(root,camera,scene)
   }finally{renderer.setRenderTarget(prev)}
 }
 return {draw,prime,ready:clouds.ready}
}
