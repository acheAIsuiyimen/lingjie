import * as T from 'three'
// Carved figures take a cool reflected edge from the cloud sea. Gold catches
// the key only where the surface already has a suitably warm hue.
export function stonework(material,beast){
 const m=material
 m.customProgramCacheKey=()=>beast?'guard-rim':'bronze-rim'
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float gilt=smoothstep(.044,.166,diffuseColor.r-diffuseColor.b)*smoothstep(.09,.23,diffuseColor.r);
    roughnessFactor=mix(.734,.37,gilt);
    metalnessFactor=mix(.044,.72,gilt);
   `)
   .replace('#include <opaque_fragment>',`
    vec3 nCarved=normalize(mix(nonPerturbedNormal,normal,.48));
    float lip=pow(1.-abs(clamp(dot(nCarved,normalize(vViewPosition)),-1.,1.)),2.74);
    float daylight=.28;
    vec3 keyGlow=vec3(.86,.51,.213);
    #if NUM_DIR_LIGHTS > 0
     keyGlow=directionalLights[0].color;
     daylight=smoothstep(-.33,.74,dot(nCarved,directionalLights[0].direction));
    #endif
    outgoingLight*=mix(vec3(.53,.66,.87),vec3(1.),.07+.93*daylight);
    outgoingLight+=vec3(.023,.048,.081)*lip;
    outgoingLight+=keyGlow*(.027+.155*daylight)*lip*(1.-smoothstep(.125,.52,geometryRoughness));
    outgoingLight+=vec3(.36,.146,.036)*gilt*(.033+.198*lip);
    #include <opaque_fragment>
   `)
 }
}
// A broken solar arc behind the palace, in world space and occluded by
// real roof lines. It moves in parallax as the player crosses the valley.
export function radiance(scene,rand){
 const u={t:{value:0},night:{value:0},shine:{value:0},gust:{value:0}}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:u,
 vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 p;uniform float t,shine,night;
 float ring(float d,float w){
   float a=max(.0006,fwidth(d)*.66);
   return (1.-smoothstep(max(0.,w-a),w+a,abs(d)))*min(1.,w/a);
 }
 void main(){
  float r=length(p),a=atan(p.y,p.x),d=r-.832;
  float cap=smoothstep(-.05,.59,p.y);
  float pulse=.87+.13*sin(t*.63);
  float sector=.5+.5*cos(12.*a+.11*t);
  float detail=pow(sector,9.);
  float marks=ring(d-.033,.00164)*smoothstep(.14,.87,sector)+ring(d+.049,.00124)*detail;
  float petals=ring(d-.028-.043*cos(12.*a+.11*t),.0016)*detail;
  float ray=exp(-130.*abs(d))*.265+exp(-28.*abs(d))*.121;
  float jewel=exp(-68.*abs(d))*pow(.5+.5*cos(24.*a+.22*t),26.);
  float density=(ring(d,.00215)*(.44+.54*sector)+.76*marks+petals+ray+.75*jewel)*pulse;
  vec3 c=mix(vec3(1.29,.639,.201),vec3(.51,.735,1.1),night);
  gl_FragColor=vec4(c,density*cap*shine);
 }`})
 const arc=new T.Mesh(new T.PlaneGeometry(236,236),mat)
 arc.position.set(0,639,-438);arc.name='日轮 · 十二瓣';scene.add(arc)
 const sparks=new T.BufferGeometry(),p=[],seed=[]
 for(let i=0;i<275;i++){
  p.push(rand()*47-23.5,rand()*19-7,rand()*47-23.5)
  seed.push(rand(),rand(),rand())
 }
 sparks.setAttribute('position',new T.Float32BufferAttribute(p,3))
 sparks.setAttribute('seed',new T.Float32BufferAttribute(seed,3))
 const motes=new T.Points(sparks,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:u,
  vertexShader:`
   uniform float t,night,gust;
   attribute vec3 seed;varying float opacity;
   void main(){
    vec3 offset=vec3(sin(t*.47+seed.z*27.)*.57-t*.563,t*(.138+.343*seed.y),cos(t*.35+seed.x*39.)-t*.23);
    vec3 span=vec3(47.,19.,47.);
    vec3 p=mod(position+offset-cameraPosition+.5*span,span)-.5*span;
    float a=length(p);
    opacity=(.39+.57*sin(seed.y*75.+.89*t))*(1.-smoothstep(9.,21.,a))*smoothstep(1.5,4.4,a)*(1.-smoothstep(7.,9.45,abs(p.y)))*gust;
    vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.45+seed.x)*94./max(1.,-mv.z),3.,24.);
   }`,
  fragmentShader:`
   varying float opacity;uniform float night;
   void main(){
    vec2 p=gl_PointCoord-.5;float d=dot(p,p);
    float f=(exp(-133.*d)+.14*exp(-18.*d))*(1.-smoothstep(.14,.25,d));
    gl_FragColor=vec4(mix(vec3(2.85,1.79,.55),vec3(.96,1.76,2.66),night*.59),max(0.,opacity)*f);
   }`}))
 motes.name='浮光';motes.frustumCulled=false;scene.add(motes)
 return s=>{
  u.t.value=s.t;u.night.value=s.night
  u.gust.value=(1-s.overcast)*(.49+.31*s.gold)*(s.settings.lowFlash?.21:1)
  u.shine.value=(.36+.29*s.gold)*(1-s.overcast*.69)*(s.settings.lowFlash?.5:1)
  const dist=arc.position.distanceTo(s.camera.position)
  u.shine.value*=T.MathUtils.smoothstep(dist,82,191)*(1-T.MathUtils.smoothstep(dist,308,506))
  arc.visible=u.shine.value>.006;motes.visible=u.gust.value>.06
 }
}
