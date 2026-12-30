import {releaseAfterUpload} from './runtime-maps.js'
import * as T from 'three'
const {cos,sin,PI}=Math,V=T.Vector3,C=T.Color
export const iconNames=['Vow','Lotus','Vigil']
const captions=['寂照 · 云上','垂莲 · 水月','止戈 · 长风']

// PBR stays live. The blocking integral in _SKYLIGHT is computed in local space
// per LOD, so lighting can turn with the hour without another shadow camera.
function stone(m,u,id){
 m.fog=false
 m.transparent=true;m.depthWrite=true;m.side=T.FrontSide
 m.map.anisotropy=4
 if(m.normalMap)m.normalScale.setScalar(.84)
 m.customProgramCacheKey=()=>'carved-'+id
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,u)
  sh.vertexShader=`attribute vec4 _skylight;
   varying float stratum;varying vec4 vBlock;varying vec4 vStatue;
  `+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   stratum=step(2010.,modelMatrix[3].y);vBlock=vec4(normalize(mat3(modelMatrix)[0])*(2.*_skylight.g-0.99608)+
    normalize(mat3(modelMatrix)[1])*(2.*_skylight.b-0.99608)+
    normalize(mat3(modelMatrix)[2])*(2.*_skylight.a-0.99608),_skylight.r);
   vStatue=vec4((modelMatrix*vec4(position,1.)).xyz,position.y);
  `)
  sh.fragmentShader=`
    varying float stratum;varying vec4 vBlock;varying vec4 vStatue;
    uniform vec3 sunward,upperTint,skyline;
    uniform float evening,cloud,gold,gaze;
  `+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor*.91+.08,.35,.95);
  `).replace('#include <opaque_fragment>',`
   vec3 eye=vStatue.xyz-cameraPosition;
   float len=length(eye);
   eye/=len;
   float alt=smoothstep(535.,894.,cameraPosition.y);
   float above=stratum;
   float reveal=smoothstep(.17,.50,gaze)*mix(1.,smoothstep(.783,.985,gaze),above);
   float vis=reveal*smoothstep(mix(.44,.164,alt),mix(.62,.41,alt),eye.y);
   vec3 N=inverseTransformDirection(normal,viewMatrix);
   float occl=smoothstep(.014,.89,vBlock.a);
   float shade=1.-smoothstep(.025,.44,dot(vBlock.xyz,sunward));
   float t=smoothstep(.18,4.38,vStatue.w);
   vec3 direct=reflectedLight.directDiffuse+reflectedLight.directSpecular;
   vec3 indirect=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
   vec3 base=diffuseColor.rgb;
   float limb=pow(1.-max(0.,dot(N,-eye)),3.);
   float top=smoothstep(-.34,.86,N.y);
   float side=pow(max(0.,dot(N,normalize(vec3(-.88,.42,.07)))),1.4);
   vec3 chiseling=vec3(1.,.61,.246)*side*(.078+.415*evening);
   vec3 returnLight=vec3(.154,.207,.293)*(.31+.83*top)*(.42+.33*evening);
   vec3 body=direct*(.13+.87*shade)+indirect*vec3(.50,.72,1.08)+base*(chiseling+returnLight);
   // Light reflected from the gilded lotus, and grazing cool light
   // along a second plane of the cheek and the palm at night.
   float moonKey=smoothstep(.03,.91,dot(N,normalize(vec3(.57,.47,-.83))));
   float goldKey=smoothstep(.07,.91,dot(N,normalize(vec3(-.84,-.15,-.67))));
   float brow=smoothstep(3.19,5.74,vStatue.w);
   body+=base*evening*(.46+.54*t)*(1.-.51*cloud)*(
      vec3(.244,.391,.673)*moonKey*(.69+.53*brow)
     +vec3(.827,.429,.154)*goldKey*(.43+.68*brow));
   body*=mix(.18,1.04,occl)*(.53+.47*t);
   body+=limb*(.035+.13*side)*mix(vec3(.69,.87,1.),vec3(1.,.71,.37),gold)*(.35+.65*occl);
   body+=limb*evening*(.079+.19*goldKey)*vec3(1.,.599,.269)*(.37+.63*occl);
   float dist=max(0.,len-990.);
   float haze=1.-exp(-dist*dist*.00000044-len*(.000028+.000139*cloud));
   float skirt=(1.-smoothstep(.01,1.84,vStatue.w))*.174;
   vec3 air=mix(skyline*.79,upperTint*.83,smoothstep(.21,.655,eye.y));
   air=mix(air,skyline*.64,.126+.14*(1.-t));
   outgoingLight=mix(body,air,clamp(haze+skirt,0.,1.));
   diffuseColor.a=vis*mix(smoothstep(.075,.933,vStatue.w),1.,above)*(1.-.94*above*(1.-smoothstep(.06,2.32,vStatue.w)))*(1.-.58*smoothstep(2060.,4000.,len))*(1.-smoothstep(3950.,5490.,len));
   if(diffuseColor.a<.018)discard;
   #include <opaque_fragment>
  `)
 }
}
// Thin aureoles, positioned in the local plane of each sculpture.
function aureole(u){
 const material=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
   vertexShader:`varying float stratum;varying vec2 xy;varying vec3 w;
   void main(){stratum=step(2908.,modelMatrix[3].y);xy=position.xy;w=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:`uniform float evening,cloud,gaze;varying float stratum;varying vec2 xy;varying vec3 w;
   void main(){
    float r=length(xy),a=atan(xy.y,xy.x);
    float fw=max(.0009,fwidth(r));
    float ridge=1.-smoothstep(.0,.004+fw,abs(r-.64));
    float edge=1.-smoothstep(.0,.0016+fw,abs(r-.661));
    float inn=1.-smoothstep(.0,.002+fw,abs(r-.537));
    float petal=.592+.037*pow(abs(sin(a*11.)),.7);
    float pet=1.-smoothstep(.0,.0019+fw,abs(r-petal));
    float flare=exp(-6.5*abs(r-.467))*(1.-smoothstep(.62,.997,r));
    vec3 d=w-cameraPosition;
    float alt=smoothstep(535.,894.,cameraPosition.y);
    float visible=smoothstep(mix(.49,.235,alt),mix(.68,.476,alt),normalize(d).y);
    float above=stratum;
    float reveal=smoothstep(.17,.50,gaze)*mix(1.,smoothstep(.783,.985,gaze),above);
    float power=(1.-.45*stratum)*reveal*(.415+.145*evening)*(1.-.45*cloud)*visible*(1.-smoothstep(1970.,4590.,length(d)));
    float line=(.9*ridge+.21*edge+.18*inn+.18*pet)*(1.-smoothstep(.007,.02,fw));
    gl_FragColor=vec4(vec3(1.,.54,.177),power*(.32*flare+line));
   }`})
 return new T.Mesh(new T.PlaneGeometry(2,2),material)
}
export function heavens(scene,loader,sky){
 const root=new T.Group()
 root.name='云上观境 · 无尽上界';scene.add(root)
 const u={gaze:{value:0},sunward:{value:new V()},skyline:{value:new C()},upperTint:{value:new C()},evening:{value:0},cloud:{value:0},gold:{value:0}}
 const data=[],figs=[],radiance=aureole(u)
 async function read(n,id,level){
  const g=(await loader.loadAsync('assets/sky-'+n+(level?'-far':'')+'.glb')).scene
  g.traverse(o=>{if(o.isMesh){
   if(!o.geometry.attributes._skylight)throw Error(n+' 未烘焙天空遮蔽')
   stone(o.material,u,id);o.renderOrder=-5
  }})
  releaseAfterUpload(g)
  return g
 }
 function add(id,x,y,z,size,focusX,focusY,focusZ,tilt=0,halo=true){
  const o=new T.Group()
  o.name=captions[id];o.userData.statue=true
  o.position.set(x,y,z);o.scale.setScalar(size)
  o.lookAt(focusX,focusY,focusZ);o.rotateX(tilt)
  const levels=data[id].map(a=>a.clone())
  levels[0].visible=false
  o.add(...levels)
  if(halo){
   const glow=radiance.clone()
   const [hy,hz,r]=[[5.73,-.36,3.38],[5.46,-.63,2.86],[5.87,-.41,2.44]][id]
   glow.position.set(0,hy,hz);glow.scale.setScalar(r);glow.renderOrder=-6;o.add(glow)
  }
  const mid=o.localToWorld(new V(0,3.52,0))
  figs.push({o,mid,size,levels,id});root.add(o)
 }
 const ready=Promise.all(iconNames.map(async(n,i)=>{data[i]=[await read(n,i,0),await read(n,i,1)]})).then(()=>{
   add(0,33,1298,433,153,144,585,-991,.075)
   add(1,1154,1534,1204,129,141,720,-811,-.095)
   add(2,-1498,1709,936,152,-86,740,-501,-.078)
   add(2,1682,1443,-844,112,231,764,-324)
   add(1,-986,1483,-1347,150,-250,827,-500)
   add(0,549,1500,-1798,105,91,713,-79)
   // Three tiers sharing a vanishing point but with staggered azimuths.
   for(let j=0;j<3;j++){
    const count=[5,7,8][j],r=[1530,1037,694][j]
    for(let k=0;k<count;k++){
     const t=PI*2*k/count+[.67,.798,.34][j]
     const y=[2300,3170,4270][j]+93*sin(k*3.9)
     add((k+j*2)%3,91+r*cos(t),y,-361+r*sin(t),[91,77,51][j]*(1+.092*cos(k*3.1)),91,899,-361,.034,j<3)
    }
   }
 })
 const look=new V(),toward=new V()
 function update(s){
  const p=s.camera.position;s.camera.getWorldDirection(look)
  u.gaze.value=look.y;u.sunward.value.copy(s.lightDir);u.skyline.value.copy(s.horizon);u.upperTint.value.copy(sky.top)
  u.evening.value=s.night;u.cloud.value=s.overcast;u.gold.value=s.gold
  const limit=Math.cos(Math.atan(Math.tan(s.camera.fov*PI/360)*Math.hypot(s.camera.aspect,1)))
  let count=0
  for(const {o,mid,size,levels} of figs){
   toward.subVectors(mid,p)
   const d=toward.length(),r=size*5.1
   toward.divideScalar(d)
   o.visible=look.y>(o.position.y>2010?.783:.17)&&toward.dot(look)>limit-r/d&&d-r<5480&&toward.y+r/d>(p.y>525?.16:.432)
   if(!o.visible)continue
   const high=d<size*(levels[0].visible?15.25:14.5)
   levels[0].visible=high;levels[1].visible=!high
   count++
  }
  root.visible=count>0
 }
 return {root,ready,update,figs}
}
