import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3, {sin,cos,PI,abs}=Math, {smoothstep}=T.MathUtils
const up=new V(0,1,0),delta=new V(),end=new V()
const deck=z=>9-7*(z/18)**2
const carriers=[[3,-5.62,-5.29,2.93],[4,-2.16,-2.83,2.62],[5,.34,-.46,2.86],[9,2.39,1.68,3.6]]

// Three batches for the four bamboo shafts, turned brass ferrules and
// vermilion bindings. Both endpoints move, including the animated wrist.
function supports(parent){
 const wood=new T.CylinderGeometry(.037,.046,1,8).translate(0,.5,0)
 const rings=[],tie=[]
 for(const y of [.07,.27,.58,.91,.988]){
  rings.push(new T.CylinderGeometry(.05,.05,.015,10).translate(0,y,0))
  tie.push(new T.CylinderGeometry(.048,.049,.036,10).translate(0,y-.018,0))
 }
 const parts=[wood,mergeGeometries(rings),mergeGeometries(tie)]
 const root=new T.Group()
 root.name='照川 · 托灯竹竿'
 const slots=parts.map((g,i)=>{
  const mat=new T.MeshStandardMaterial({color:[0xbf6531,0xfac77e,0xae2012][i],roughness:i===1?.37:.75,metalness:i===1?.52:0})
  const m=new T.InstancedMesh(g,mat,4)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.frustumCulled=false;root.add(m)
  return m
 })
 parent.add(root)
 const pivot=new T.Object3D()
 return (fish,actors)=>{
  let n=0
  if(fish?.visible){
   fish.updateMatrix()
   for(const [index,,z,y] of carriers){
    const e=actors.crowd[index],grip=e?.grip
    if(!e?.root.visible||!grip)continue
    end.set(-.33,y,z).applyMatrix4(fish.matrix)
    delta.subVectors(end,grip)
    const length=delta.length()
    if(length<.3||length>6.5)continue
    delta.normalize()
    pivot.position.copy(grip).addScaledVector(delta,-.24)
    pivot.scale.y=length+.24;pivot.quaternion.setFromUnitVectors(up,delta)
    pivot.updateMatrix()
    for(const m of slots)m.setMatrixAt(n,pivot.matrix)
    n++
   }
  }
  root.visible=n>0
  for(const m of slots){m.count=n;if(n)m.instanceMatrix.needsUpdate=true}
 }
}

// The last pole terminates at z=1.68. From there a travelling wave
// lifts the streamers and twists successive sections about their spine.
// Colour and sun depth share the same deformation, including the roll.
const streamer=`
  vec2 silkOffset=vec2(0.);
  if(position.z>1.82){
    float u=clamp((position.z-1.82)/5.68,0.,1.);
    float gain=uSilk.y*u*u*(3.-2.*u);
    float phase=uSilk.x-.67*(position.z-1.82);
    vec2 wave=vec2(sin(phase),cos(phase));
    vec2 axis=vec2(3.72-position.y,position.x+1.21);
    vec2 swing=vec2(.352,.164)*wave;
    float roll=dot(wave,vec2(.022,.056));
    silkOffset=gain*(swing+axis*roll);
    #ifdef SILK_NORMAL
      // Inverse transpose of the section transform. Let the highlight
      // travel across a fold as it turns without rebuilding a normal map.
      float slope=uSilk.y*6.*u*(1.-u)/5.68;
      vec2 deriv=.67*vec2(-wave.y,wave.x);
      vec2 bend=slope*(swing+axis*roll)+gain*(vec2(.352,.164)*deriv+axis*dot(deriv,vec2(.022,.056)));
      float turn=gain*roll;
      objectNormal.xy=(objectNormal.xy+turn*vec2(-objectNormal.y,objectNormal.x))/(1.+turn*turn);
      objectNormal.z-=dot(bend,objectNormal.xy);
    #endif
  }
`
function silk(mesh,time){
 const mat=mesh.material
 const depth=mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 depth.customProgramCacheKey=()=> 'jiang-koi-caster'
 depth.onBeforeCompile=shader=>{
  shader.uniforms.uSilk=time
  shader.vertexShader='uniform vec3 uSilk;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ${streamer}
    transformed.xy+=silkOffset;
  `)
 }
 // Reuse the painted peony and the bamboo ribs already sampled in map_fragment.
 // Dark lacquer absorbs light, the pale panels scatter a warm inner glow.
 mat.emissiveMap=null
 mat.normalScale?.setScalar(.42)
 mat.roughness=.85;mat.metalness=0
 mat.customProgramCacheKey=()=> 'jiang-koi-silk'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.uSilk=time
  shader.vertexShader='varying vec3 paper;uniform vec3 uSilk;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     #define SILK_NORMAL
     ${streamer}
   `).replace('#include <begin_vertex>',`
     #include <begin_vertex>
     paper=position;
     transformed.xy+=silkOffset;
   `)
  shader.fragmentShader='varying vec3 paper;uniform vec3 uSilk;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    float z=paper.z, y=paper.y-4.27;
    float radial=length(vec2(y,paper.x*1.09));
    float core=(1.-smoothstep(1.91,3.18,radial))*(1.-smoothstep(1.23,3.,z));
    vec3 dye=diffuseColor.rgb;
    float silkThin=smoothstep(.018,.54,dye.g);
    float edge=1.-clamp(abs(dot(nonPerturbedNormal,normalize(vViewPosition))),0.,1.);
    float rim=edge*edge;
    // A dark articulated hoop with a fine warm binding on the lit side.
    // The weave disappears before the threads become subpixel noise.
    float panel=(z+.082*y*y)*1.37+.19;
    float radius=abs(fract(panel)-.5);
    float blur=max(.004,.73*fwidth(panel));
    float frame=(1.-smoothstep(.013,.039+blur,radius))*.033/(.033+blur);
    float binder=(1.-smoothstep(.003,.015+blur,abs(radius-.044)))*.013/(.013+blur);
    float weave=.015*sin(119.*y+.57*sin(panel*3.))*(1.-smoothstep(.006,.024,fwidth(y)));
    // Two warm pools of light along the spine keep the silk dimensional.
    float wick=exp(-.247*y*y-.084*(z+4.67)*(z+4.67));
    float aft=exp(-.19*(y+.18)*(y+.18)-.23*(z+.48)*(z+.48));
    float lightSilk=core*(.65+1.32*wick+.94*aft)*uSilk.z*(.30+.70*silkThin);
    vec3 lumen=dye*vec3(.355,.181,.117)+core*silkThin*dye*vec3(.73,.27,.081);
    lumen+=dye.r*(lightSilk*(1.-.32*rim)+.092)*vec3(.586,.158,.025);
    lumen*=1.+weave-core*.62*frame;
    lumen+=core*dye.r*binder*vec3(.31,.114,.025);
    // The outer streamer is a deeper lake red. A soft gold selvage
    // catches only the raised folds and fades into the painted pigment.
    float ribbon=smoothstep(1.4,3.2,z)*(1.-silkThin);
    float sweep=exp(-.12*(z-2.1)*(z-2.1));
    vec3 lacquer=dye*vec3(.262,.327,.373)+dye.r*vec3(.028,.005,.013);
    lacquer+=dye.r*(.12*sweep+rim*(.4+.29*sweep))*vec3(1.,.169,.036);
    totalEmissiveRadiance=mix(lumen,lacquer,ribbon);
    diffuseColor.rgb*=1.-core*(.145+.36*frame);
   `).replace('#include <opaque_fragment>',`
    // Thicker folded silk at the upper and lower seams transmits less
    // light than the wide panels either side of the spine.
    float waist=1.-smoothstep(.25,1.73,abs(y+.21));
    vec3 throughSilk=mix(vec3(-.092,-.121,-.156),vec3(.055,.047,.035),waist);
    outgoingLight*=1.+throughSilk*core*(.67+.33*silkThin);
    // Compress only the brightest spot where a point lamp grazes the belly.
    outgoingLight/=1.+.28*max(0.,outgoingLight.r-1.48);
    #include <opaque_fragment>
   `)
 }
}

export function festival(parent,actors){
 const shafts=supports(parent)
 const parade={x:-2.09,z:1.98,dir:-1,people:carriers.map(([index])=>({index}))}
 const time={value:new V(0,1,1)}
 let clock=0,near=false,view=false
 function dress(o){
  o.scale.set(.72,.635,1.19)
  o.traverse(m=>{if(m.isMesh)silk(m,time)})
 }
 function update(s,fish){
  s.parade=parade
  const close=s.pos.lengthSq()<145**2
  const newView=s.view?.index===3
  if(close&&!near||newView&&!view)clock=0
  near=close;view=newView
  const t=s.t
  const pulse=s.settings?.lowFlash?1:.98+.029*sin(4.7*t)+.017*sin(6.2*t)
  time.value.set(1.73*t+.16*sin(.69*t),.91+.14*Math.min(s.wind??.34,1.25),pulse)
  const phase=clock*.185
  const dir=cos(phase)>0?-1:1
  const wait=abs(s.pos.x+2.71)<.83&&abs(s.pos.y-deck(s.pos.z))<1.94&&
   parade.people.some(q=>abs(q.z-s.pos.z)<1.17&&(s.pos.z-q.z)*dir>0)
  if(!wait&&close)clock+=s.dt
  const z=parade.z=1.86-5.42*sin(phase)
  parade.dir=dir
  parade.x=-2.13+.062*sin(t*1.32)
  const heave=.093*sin(t*2.22)+.049*sin(clock*4.9)
  // The supporting frame pitches with the road, with enough clearance for
  // a tall hat even at the point where the arch curves back under the tail.
  const y=parade.y=11.57+heave-.012*(z-2)**2
  if(fish){
   fish.position.set(parade.x,y,z)
   fish.rotation.set(.024*(z-2)+.008*sin(t*1.4),.014*cos(t),.041*sin(t*.76))
  }
  for(let i=0;i<4;i++){
   const p=parade.people[i]
   p.x=-2.71+.078*sin(t*.56+i*1.85)
   p.z=z+carriers[i][1]
   p.y=deck(p.z);p.dir=dir
  }
 }
 return {update,dress,after:fish=>shafts(fish,actors)}
}

// The old lamp is shaped around a flame. A turned foot, twisted ribs,
// scalloped gold foil and two moving silk ribbons all turn in 3D.
function pearLamp(){
 const group=new T.Group()
 group.name='逆行的灯 · 梨花半印'
 const profile=[[-.104,.024],[-.096,.045],[-.079,.066],[-.057,.077],[-.033,.08],[-.006,.076],[.021,.066],[.049,.049],[.077,.032],[.102,.023],[.119,.02]]
 const lathe=new T.LatheGeometry(profile.map(([y,x])=>new T.Vector2(x,y)),48)
 lathe.computeVertexNormals()
 const silk=new T.MeshBasicMaterial({color:0xffdfac,side:T.DoubleSide})
 silk.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 silkPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n silkPos=position;')
  shader.fragmentShader='varying vec3 silkPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float h=silkPos.y+.043;
    float a=atan(silkPos.z,silkPos.x);
    float light=exp(-194.*h*h);
    float foil=abs(abs(h-.023)-.043-.007*cos(10.*a));
    float tint=1.-.51*(1.-smoothstep(.001,.0026,foil));
    // A pear-blossom seal split at the central seam, echoed on the reverse.
    vec2 seal=vec2(.079*sin(a-.35),silkPos.y+.008);
    float theta=atan(seal.y,seal.x);
    float radius=length(seal);
    float petal=.024+.007*cos(5.*theta);
    float outline=1.-smoothstep(.00055,.0016,abs(radius-petal));
    float stamens=1.-smoothstep(.0006,.0017,abs(radius-.007-.002*cos(5.*theta)));
    float mark=max(outline,stamens)*smoothstep(-.006,.002,seal.x);
    float core=exp(-h*h*1050.-24.*pow(abs(sin(5.*a+.2)),2.));
    diffuseColor.rgb*=tint*(vec3(.57,.327,.246)+vec3(1.63,.674,.244)*light+core*vec3(1.28,.61,.114));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.694,.41,.173),mark);
   `)
 }
 group.add(new T.Mesh(lathe,silk))
 const gold=[]
 for(let i=0;i<10;i++){
  const a=i*PI/5
  gold.push(new T.TubeGeometry(new T.CatmullRomCurve3(profile.map(([y,r])=>new V(sin(a+y*1.2)*r,y,cos(a+y*1.2)*r))),18,.00105,5,false))
 }
 for(const h of [.112,-.099]){
  const radius=h>0?.026:.036
  gold.push(new T.CylinderGeometry(radius,radius*.93,.013,30).translate(0,h,0))
  gold.push(new T.TorusGeometry(radius,.0036,7,30).rotateX(PI/2).translate(0,h,0))
 }
 gold.push(new T.TorusGeometry(.018,.0027,7,24).translate(0,.136,0))
 gold.push(new T.SphereGeometry(.008,10,8).scale(1,1.58,1).translate(0,-.115,0))
 const hardware=new T.Mesh(mergeGeometries(gold),new T.MeshStandardMaterial({color:0xca843c,metalness:.67,roughness:.29}))
 group.add(hardware)
 const ribbon=new T.PlaneGeometry(.13,.012,24,1)
 const threads=new T.MeshStandardMaterial({color:0x885a2c,side:T.DoubleSide,roughness:.53})
 const strands=[0,1].map(()=>{const m=new T.Mesh(ribbon.clone(),threads);m.frustumCulled=false;group.add(m);return m.geometry.attributes.position})
 ribbon.dispose()
 group.userData.flutter=t=>{
  for(let j=0;j<2;j++){
   const p=strands[j]
   for(let i=0;i<p.count;i++){
    const q=i%25/24,sign=i<25?1:-1,theta=t*3-7*q+j
    p.setXYZ(i,q*(.022+.034*cos(theta))+.003*sign,.12+q*(-.043-.04*j+.037*sin(theta))+.006*sign,q*(.21-.062*j)+.003*sign*sin(theta))
   }
   p.needsUpdate=true
  }
 }
 return group
}

export function receiving(parent,actors,eye){
 const lamp=pearLamp(),aim=new V(),offset=new V(),cameraPos=new V(),target=new V(),yAxis=new V(0,1,0)
 parent.add(lamp);lamp.visible=false
 function local(out,p,x,y,z){
  return out.set(x,y,z).applyAxisAngle(yAxis,p.yaw-PI).add(p.pos)
 }
 return s=>{
  const beat=s.receiveLamp
  lamp.visible=false
  if(!beat||s.encounter)return
  const p=beat.progress
  const grip=actors.player.userData.lampGrip
  if(!grip||s.pose!=='idle'||s.pos.distanceToSquared(beat.at)>.11||s.mount||s.flying||s.storyPage||s.auto){s.receiveLamp=null;return}
  lamp.visible=true
  const arrival=smoothstep(p,.08,.57),rise=smoothstep(p,.81,1)
  local(aim,s,.22,1.762,.826)
  offset.copy(grip);offset.y+=.163+.014*sin(s.t*2.03)
  aim.lerp(offset,arrival)
  aim.y+=.045*sin(PI*arrival)+.19*rise
  lamp.position.copy(aim)
  lamp.scale.setScalar(1-rise*.993)
  lamp.rotation.set(.072*sin(s.t*2.2),s.yaw-PI+.21*sin(p*PI),.083*cos(s.t*1.66))
  lamp.userData.flutter(s.t)
  eye.position.copy(aim);eye.position.y-=.03
  eye.intensity=(.296+.017*sin(s.t*10)+arrival*.17)*(1-rise)
  const cam=s.camera
  local(cameraPos,s,1.91-.23*p,1.341+.045*p,.407+.146*p)
  local(target,s,.016,1.569-.029*arrival,.362)
  const ease=smoothstep(p,.835,1)
  const fov=32+Math.max(0,1.48-cam.aspect)*23
  if(ease>0){
   const focus=offset.set(0,0,-1).applyQuaternion(cam.quaternion).multiplyScalar(cam.position.distanceTo(target)).add(cam.position)
   target.lerp(focus,ease);cameraPos.lerp(cam.position,ease)
  }
  cam.position.copy(cameraPos);cam.lookAt(target)
  cam.fov=T.MathUtils.lerp(fov,cam.fov,ease)
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
}
