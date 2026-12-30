import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The open sash is in alcove space. Pin the silk at its upper rail and
// at the loop, leaving the lower hem free to follow the breeze.
export function silkWindow(study){
 const t={value:0}
 const curtain=new T.Mesh(new T.PlaneGeometry(1,1,76,44),new T.ShaderMaterial({
  uniforms:{t},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
  varying vec2 st;
  varying vec2 fold;
  uniform float t;
  void main(){
   st=uv;
   float u=uv.x,v=uv.y,h=v-.408;
   float wind=sin(t*1.34+3.*v)+.34*sin(t*2.31-4.*v+.5*u);
   float w=.162+.58*pow(abs(h)*1.7,1.27);
   float a=6.28318*(5.2*u+.08*sin(u*11.+3.*h)+.17*h*wind);
   float billow=h*h*(1.-v)*5.;
   float x=2.218-u*w-billow*(.15+.113*wind)*(.27+u);
   float y=.455+1.334*v+(1.-v)*abs(h)*(.083*sin(a)+.14*u*u+.042*wind);
   float z=.944-.052*sin(a)*(.26+w)-.041*cos(2.13*a)*w-billow*(.21+.071*wind);
   fold=vec2(.5+.5*cos(a),.5+.5*sin(2.13*a));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,z,1.);
  }`,
  fragmentShader:`
  varying vec2 st;
  varying vec2 fold;
  void main(){
   float u=1.-st.x,v=st.y;
   float border=1.-smoothstep(.005,.009,min(abs(u-.015),min(abs(u-.051),abs(v-.027))));
   float silk=.43*fold.x+.41*fold.x*fold.x+.16*fold.y;
   vec3 c=mix(vec3(.245,.088,.039),vec3(1.27,.765,.356),silk);
   c*=.72+.28*smoothstep(.03,.36,abs(v-.408));
   c=mix(c,vec3(1.54,.73,.224),border*.85);
   gl_FragColor=vec4(c,mix(.66-.35*silk,.89,border));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 curtain.frustumCulled=false
 curtain.name='西窗 · 金线缣纱'
 study.add(curtain)
 const cords=[]
 function cord(curve,r){
  cords.push(new T.TubeGeometry(new T.CatmullRomCurve3(curve.map(p=>new T.Vector3(...p))),18,r,8,false))
 }
 for(let k=0;k<3;k++)cord([[2.256,1.057+.011*k,1.097],[2.239,1.01+.009*k,.883],[2.081,.978+.009*k,.859],[2.025,.994+.008*k,.939],[2.13,1.05,1.064]],.005)
 cord([[2.114,1,.865],[2.07,.942,.843],[2.059,.846,.844]],.003)
 for(const [y,r] of [[.952,.014],[.882,.009],[.854,.02],[.834,.007]])cords.push(new T.SphereGeometry(r,12,10).translate(2.059+(y-.85)*.17,y,.843))
 cords.push(new T.CylinderGeometry(.009,.023,.105,20).translate(2.059,.776,.844))
 const loop=new T.Mesh(mergeGeometries(cords),new T.MeshStandardMaterial({color:0xe5a05a,metalness:.38,roughness:.46}))
 study.add(loop)
 // Two translucent plumes live above the cup. Each one broadens and
 // dissolves with height. No camera-facing particles or screen filter.
 const steam=new T.Mesh(new T.PlaneGeometry(1,1,1,30),new T.ShaderMaterial({
  uniforms:{t},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
   varying vec2 st;
   uniform float t;
   void main(){
    st=uv;
    float v=uv.y;
    float q=1.99*t-7.4*v;
    float x=(uv.x-.5)*(.079+.075*v)+.013*sin(q)*v+.036*v*v*(1.+.41*sin(.95*t));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(x+.749,.533+.202*v,-.571-.011*v*cos(q),1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   uniform float t;
   void main(){
    float v=st.y,x=st.x-.5,q=2.41*t-8.5*v;
    float a=(x-.08*cos(q)-.06*sin(1.56*q))/.115;
    float b=(x+.155*sin(q+.38)-.11)/.164;
    float f=.13*exp(-a*a)+.081*exp(-b*b);
    gl_FragColor=vec4(1.23,.994,.724,f*(1.-smoothstep(.12,1.,v))*smoothstep(.0,.14,v));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 steam.name='茶烟';steam.frustumCulled=false
 study.add(steam)
 return time=>{t.value=time}
}
