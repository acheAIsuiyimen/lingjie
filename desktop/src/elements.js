import * as T from 'three'
export function makeDome(scene,renderer){
 const g=new T.PMREMGenerator(renderer),env=new T.Scene()
 const vault=new T.Mesh(new T.SphereGeometry(12,44,24),new T.ShaderMaterial({
  side:T.BackSide,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;void main(){
   vec3 d=normalize(dir);
   vec3 col=mix(vec3(.087,.057,.037),vec3(.29,.45,.69),smoothstep(-.29,.55,d.y));
   col+=vec3(.56,.37,.24)*exp(-11.*abs(d.y-.08));
   col+=vec3(5.,3.4,1.8)*pow(max(0.,dot(d,normalize(vec3(-1.,.38,.4)))),48.);
   col+=vec3(.84,1.,1.3)*pow(max(0.,dot(d,normalize(vec3(.36,.24,-.86)))),14.);
   gl_FragColor=vec4(col,1.);
  }`
 }))
 env.add(vault)
 scene.environment=g.fromScene(env,.035,.1,26).texture
 g.dispose();vault.geometry.dispose();vault.material.dispose()
}
export function precipitation(scene,rand){
 const geom=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const count=9700,points=[]
 for(let i=0;i<count;i++)points.push(rand(),rand(),rand(),rand())
 geom.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(points),4))
 geom.instanceCount=count
 const u={clock:{value:0},snow:{value:0},rain:{value:0},burst:{value:0},wind:{value:new T.Vector3()},dusk:{value:0},leaves:{value:0}}
 const m=new T.Mesh(geom,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 vertexShader:`attribute vec4 place;
 uniform float clock,snow,rain,burst,dusk,leaves;
 uniform vec3 wind;
 varying vec2 st;varying vec4 tint;
 void main(){
   float seed=place.w;float flake=step(.69,seed);
   float drift=step(.989,seed);
   float life=clock*(.78+.45*seed);
   vec3 size=vec3(51.,30.,51.);
   vec3 p=(place.xyz-.5)*size;
   p.y-=mix(19.,1.31,flake)*life;
   p.xz-=wind.xz*(.48+.23*seed);
   p.xz+=flake*vec2(1.12*sin(life*1.26+seed*13.),cos(life*.87+seed*92.));
   p=mod(p-cameraPosition+.5*size,size)-.5*size;
   vec4 eye=viewMatrix*vec4(p+cameraPosition,1.);
   float distanceTo=length(p);
   float veil=smoothstep(1.6,5.,distanceTo)*(1.-smoothstep(15.,25.,distanceTo))*(1.-smoothstep(11.,15.,abs(p.y)));
   vec3 fall=mat3(viewMatrix)*vec3(burst*4.5,-17.,-burst*1.58);
   vec2 ax=normalize(fall.xy+.0001);
   float width=.009+.00063*distanceTo;
   float height=.31+place.x*.42;
   vec2 offset=position.x*vec2(-ax.y,ax.x)*width+position.y*ax*height;
   float fold=cos(life*2.05+seed*4.);
   vec2 fl=position.xy*(.038+.105*place.x)*mix(1.,2.1,drift);
   fl*=vec2(1.,mix(1.,.76*fold,drift));
   float spin=life*1.73+seed*15.5;
   eye.xy+=mix(offset,mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*fl,flake);
   gl_Position=projectionMatrix*eye;
   st=uv;
   vec3 base=mix(vec3(.68,.83,1.03),vec3(1.28,1.33,1.44),flake)*(1.-dusk*.62);
   tint=vec4(mix(base,vec3(1.1,.51,.123),drift),veil*mix(rain*.31,mix(snow*.86,leaves*.88,drift),flake)*(.53+.44*place.z));
 }`,
 fragmentShader:`varying vec2 st;varying vec4 tint;
 void main(){float f=1.-smoothstep(.17,.51,length(st-.5));gl_FragColor=vec4(tint.rgb,tint.a*f);}`}))
 m.name='风携雨雪';m.frustumCulled=false;m.renderOrder=41;scene.add(m)
 return s=>{
   const p=s.pos
   u.clock.value=s.t;u.snow.value=s.snow;u.rain.value=s.rain;u.burst.value=s.wind;u.wind.value.copy(s.flow);u.dusk.value=s.night
   u.leaves.value=(p.y<110&&p.x>950?1:.56)*Math.max(0,Math.min(1,(s.wind-.48)*2.6))*(1-s.rain)*(1-s.snow)
   m.visible=(s.rain+s.snow+u.leaves.value>.008)&&!(p.z< -607&&p.y>=649&&p.y<667&&Math.abs(p.x)<21)
   if(m.visible){
    if(s.rain>.01){geom.instanceCount=count;geom.getAttribute('place').meshPerAttribute=1}
    else geom.instanceCount=count
   }
 }
}
