import {knot} from './lotus-ribbons.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One quarter of the silk, including two fine ribs. Smooth coverage in the
// source lets the small gilt strokes fade down through the mip levels.
function cloudSilk(){
 const w=256,h=384,data=new Uint8Array(w*h)
 function dot(x,y,r,value){
  const j0=Math.max(0,Math.floor(y-r-1)),j1=Math.min(h-1,Math.ceil(y+r+1))
  const i0=Math.max(0,Math.floor(x-r-1)),i1=Math.min(w-1,Math.ceil(x+r+1))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const coverage=Math.max(0,Math.min(1,r+.5-Math.hypot(i-x,j-y)))
   data[j*w+i]=Math.max(data[j*w+i],Math.round(value*coverage))
  }
 }
 function stroke(path,width,strength=240){
  const p=new T.Path()
  p.moveTo(path[0],path[1])
  for(let i=2;i<path.length;i+=6)p.bezierCurveTo(...path.slice(i,i+6))
  const pts=p.getSpacedPoints(Math.ceil(p.getLength()*2))
  for(let i=0;i<pts.length;i++){
   const t=i/(pts.length-1),r=width*(.29+.71*Math.sin(Math.PI*t))
   dot(pts[i].x,pts[i].y,r,strength)
  }
 }
 // Draw from the foot upwards, alternating a broad ruyi head with a
 // trailing wisp. Leave the belly open so the wick can show through.
 stroke([30,88,26,126,46,175,91,164,111,159,104,134,88,140,83,143,86,151,93,150],3.55)
 stroke([24,99,31,132,13,165,49,179,62,217,100,195,92,176,83,159,57,171,69,183,72,186,80,182,77,178],3.1)
 stroke([33,130,42,149,57,156,69,150,45,145,41,130,48,116,58,94,80,106,76,117,72,126,60,119,66,114],2.05)
 stroke([45,182,67,239,125,187,109,157],1.47,216)
 stroke([58,210,52,239,103,243,92,269,81,288,47,261,68,252,78,249,80,261,71,261],3.4)
 stroke([35,220,47,250,70,231,82,228,107,223,115,246,110,261],2.2)
 stroke([38,256,31,274,58,296,85,282,100,275,112,293,102,315,104,294,92,291,78,297],2.64)
 stroke([154,120,177,91,223,117,210,139,198,157,179,138,193,130],2.6)
 stroke([151,140,154,164,181,171,210,154,235,139,230,191,203,202,183,209,163,194,175,184,184,176,196,191,185,189],3.45)
 stroke([150,178,162,243,214,187,229,219,209,197,187,246,156,213],2.5)
 stroke([164,227,181,246,215,211,213,255,210,276,173,272,179,253,182,242,198,250,196,257],2.6)
 for(const [x,y,r] of [[104,122,3],[108,129,1.5],[44,201,4],[48,211,1.8],[94,310,2.6],[33,241,2],[221,105,3.5],[168,164,2],[214,279,3.6]])dot(x,y,r,246)
 for(let y=0;y<h;y++)for(const i of [0,128]){
  for(let x=-4;x<=4;x++)data[y*w+(x+i+w)%w]=[213,76,18,65,19][Math.abs(x)]
 }
 const tex=new T.DataTexture(data,w,h,T.RedFormat)
 tex.wrapS=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
const silkVertex=`
varying vec2 cloth,wick;
varying vec3 shellN;
void main(){
 vec3 origin=modelViewMatrix[3].xyz;
 vec3 eye=normalize(-origin);
 vec3 axis=normalize(modelViewMatrix[1].xyz);
 vec3 side=cross(axis,eye);
 if(dot(side,side)<.00001)side=modelViewMatrix[0].xyz;
 side=normalize(side);
 vec3 delta=mat3(modelViewMatrix)*position;
 vec3 up=cross(eye,side);
 wick=vec2(dot(delta,side),dot(delta,up))/length(modelViewMatrix[1].xyz);
 cloth=vec2(uv.x*4.+.25,(position.y+.061)/.160);
 shellN=normalMatrix*normal;
 gl_Position=projectionMatrix*vec4(origin+delta,1.);
}`
const silkFragment=`
uniform sampler2D clouds;
uniform float power,bend;
varying vec2 cloth,wick;
varying vec3 shellN;
void main(){
 vec3 n=normalize(shellN);
 float gold=texture2D(clouds,cloth).r;
 float rim=1.-max(0.,n.z);
 float key=clamp(.49+.53*dot(n,vec3(-.58,.72,.38)),0.,1.);
 // Pear-shaped diffusion through the bottom of the gauze and a small
 // curved flame at its centre. No alpha layers along the line of sight.
 vec2 q=wick*vec2(20.,16.);
 float pool=1./(1.+dot(q,q));
 float foot=1.-smoothstep(.13,1.,cloth.y);
 float t=clamp((wick.y+.018)/.045,0.,1.);
 float x=wick.x+bend*t*t-.002;
 float radius=.001+.0062*(1.-t)*smoothstep(-.021,-.011,wick.y);
 float aa=max(.00065,.61*fwidth(x));
 float flame=(1.-smoothstep(radius-aa,radius+aa,abs(x)))
   *smoothstep(-.021,-.012,wick.y)*(1.-smoothstep(.012,.027,wick.y));
 vec3 natural=vec3(.275,.157,.081)*(.38+.59*key);
 vec3 gauze=natural+power*(vec3(2.17,.795,.169)*pool*pool*sqrt(pool)+vec3(.166,.076,.034)*foot);
 gauze+=power*vec3(4.08,3.71,2.29)*flame;
 vec3 leaf=vec3(.474,.245,.063)*(.46+key)+power*(vec3(1.095,.635,.235)+vec3(.45,.33,.14)*pool);
 vec3 color=mix(gauze,leaf,gold*.964);
 float line=abs(fract(cloth.x*2.+.5)-.5);
 float seam=1.-smoothstep(.0,.025,line);
 color*=1.-.28*seam;
 color+=vec3(.48,.219,.081)*rim*rim*(.22+power);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
function brasswork(){
 const parts=[]
 function add(g,tint){
  const p=g.attributes.position,c=new T.Color(tint),rgb=new Float32Array(p.count*3)
  for(let j=0;j<p.count;j++)c.toArray(rgb,3*j)
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  parts.push(g)
 }
 const gilt=0xe8ad55,bronze=0x915125,amber=0xc67e35
 function spin(profile,tint,n=32){
  add(new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r*.001,y*.001)),n),tint)
 }
 function pearl(x,y,z,r,tint){
  add(new T.SphereGeometry(.001*r,8,5).translate(.001*x,.001*y,.001*z),tint)
 }
 // End caps slightly overlap the silk. Different steps on the rim catch
 // light independently while the pierced-looking beadwork stays in relief.
 spin([[-74,0],[-73,5],[-71,6],[-68,13],[-66,21],[-61,24],[-58,25],[-58,0]],bronze)
 spin([[-68,10],[-67,20],[-65,22],[-64,20]],gilt)
 spin([[-61,23],[-61,26],[-59,26],[-58,24]],gilt)
 spin([[95,0],[95,17],[99,16],[105,15],[106,12],[108,8],[108,0]],bronze)
 spin([[95,15],[95,19],[97,19],[98,14]],gilt)
 spin([[103,13],[104,17],[106,16],[106,12]],gilt)
 for(let j=0;j<16;j++){
  const a=Math.PI*j/8
  pearl(22*Math.cos(a),-63,22*Math.sin(a),2.45,j%2?amber:gilt)
  pearl(15.4*Math.cos(a),101,15.4*Math.sin(a),2,j%2?gilt:amber)
 }
 // A pair of short linked rings and a single silk knot below the cup.
 add(new T.TorusGeometry(.0071,.00155,6,22).rotateY(.68).translate(0,.1134,0),gilt)
 add(new T.TorusGeometry(.0046,.00124,6,18).rotateY(-.83).translate(0,-.076,0),gilt)
 pearl(0,-83,0,4.35,gilt)
 spin([[-115,0],[-113,5.1],[-111,6],[-99,4.5],[-90,3.2],[-86,4.1],[-85,0]],amber,18)
 spin([[-92,3],[-91,4.1],[-89,4.25],[-88,3.3]],gilt,18)
 pearl(0,-115,0,2.7,gilt)
 const mesh=mergeGeometries(parts)
 for(const g of parts)g.dispose()
 return mesh
}
export function makeLantern(){
 const root=new T.Group()
 root.name='灯影 · 绢灯'
 const power={value:0},bend={value:0},clouds=cloudSilk()
 // Small pressed ribs run from the cap into the fuller lower bowl.
 const curve=new T.SplineCurve([[.021,-.061],[.042,-.054],[.058,-.040],[.067,-.023],
  [.069,-.005],[.066,.015],[.057,.035],[.043,.054],[.027,.075],[.014,.099]].map(v=>new T.Vector2(...v)))
 const shell=new T.LatheGeometry(curve.getPoints(36),64)
 const p=shell.attributes.position
 for(let i=0;i<p.count;i++){
  const a=shell.attributes.uv.getX(i)*Math.PI*16
  const s=1.-.012*Math.cos(a)
  p.setXYZ(i,p.getX(i)*s,p.getY(i),p.getZ(i)*s)
 }
 shell.computeVertexNormals()
 // Coincident vertices at the cylindrical UV seam share a normal.
 const normals=shell.attributes.normal
 for(let i=0;i<37;i++){
  const j=normals.count-37+i
  const x=(normals.getX(i)+normals.getX(j))*.5,y=(normals.getY(i)+normals.getY(j))*.5,z=(normals.getZ(i)+normals.getZ(j))*.5
  normals.setXYZ(i,x,y,z);normals.setXYZ(j,x,y,z)
 }
 const silk=new T.Mesh(shell,new T.ShaderMaterial({uniforms:{power,bend,clouds:{value:clouds}},vertexShader:silkVertex,fragmentShader:silkFragment}))
 const trim=new T.Mesh(brasswork(),new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.58,emissive:0xed8c31}))
 const aura=new T.Mesh(new T.PlaneGeometry(.428,.428),new T.ShaderMaterial({
  uniforms:{power},transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,
  vertexShader:`
  varying vec2 q;
  void main(){
   q=uv*2.-1.;
   vec4 center=modelViewMatrix[3];
   center.xy+=position.xy*length(modelViewMatrix[1].xyz);
   gl_Position=projectionMatrix*center;
  }`,
  fragmentShader:`
  varying vec2 q;
  uniform float power;
  void main(){
   float d=dot(q,q);
   float falloff=max(0.,1.-d);
   float amount=falloff*falloff*falloff/(1.+13.*d);
   gl_FragColor=vec4(vec3(1.,.50,.175),.528*amount*power);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 silk.name='八瓣绢 · 如意纹';trim.name='鎏金扣 · 垂穗';aura.name='灯晕'
 root.add(silk,trim,aura)
 const ties=knot(root,power)
 function update(time,intensity){
  const f=T.MathUtils.clamp(intensity,0,1)
  power.value=f*(1.+.014*Math.sin(time*4.77)+.011*Math.sin(time*3.03+.23))
  bend.value=.0068+.0013*Math.sin(time*2.37)+.0006*Math.sin(time*5.87)
  trim.material.emissiveIntensity=.016+.138*power.value
  ties(time)
  aura.visible=f>.001
 }
 silk.material.addEventListener('dispose',()=>clouds.dispose())
 update(0,0)
 return {root,update}
}
