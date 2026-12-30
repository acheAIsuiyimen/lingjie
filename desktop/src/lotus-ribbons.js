import * as T from 'three'
// Two silk ties share the top ring. Transport each strip's frame in world
// space, so spinning the lamp doesn't twist the wind with it.
export function knot(root,power){
 const g=new T.BufferGeometry(),n=42,cols=5
 const pos=new T.BufferAttribute(new Float32Array(2*(n+1)*cols*3),3).setUsage(T.DynamicDrawUsage)
 const uv=[],index=[]
 for(let k=0;k<2;k++)for(let i=0;i<=n;i++)for(let j=0;j<cols;j++){
   const a=uv.length/2
   uv.push(i/n,j/(cols-1))
   if(i&&j)index.push(a-cols-1,a-1,a,a-cols-1,a,a-cols)
 }
 g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
 g.boundingSphere=new T.Sphere(new T.Vector3(0,.095,0),.248)
 const strip=new T.Mesh(g,new T.ShaderMaterial({
  uniforms:{power},side:T.DoubleSide,
  vertexShader:`varying vec2 st;varying vec3 P;
  void main(){
   st=uv;
   P=mat3(modelMatrix)*position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 st;varying vec3 P;uniform float power;
  void main(){
   vec3 n=normalize(cross(dFdx(P),dFdy(P)));
   float facing=abs(dot(n,vec3(.82,.53,-.215)));
   float hem=1.-smoothstep(.04,.085,min(st.y,1.-st.y));
   float light=power*(1.-.68*st.x);
   vec3 cloth=mix(vec3(.26,.152,.105),vec3(.89,.635,.435),facing);
   cloth+=vec3(.75,.29,.065)*light;
   vec3 edge=vec3(.91,.45,.13)*(.52+light+facing*facing);
   gl_FragColor=vec4(mix(cloth,edge,hem),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 strip.name='结绶 · 流苏';root.add(strip)
 const v=new T.Vector3(),inv=new T.Quaternion()
 const {sin,cos}=Math
 return time=>{
  inv.copy(root.quaternion).invert()
  let id=0
  for(let k=0;k<2;k++)for(let i=0;i<=n;i++){
   const u=i/n,phase=2.12*time-8.3*u+1.1*k
   const side=(.012+.027*u)*sin(u*4.87+1.53*time+k*2)*u+.048*k*u
   const run=(k?.137:.193)*u+.005*u*sin(phase)
   const fall=(k?.043:.079)*u+(.022+.005*k)*sin(Math.PI*u)*(.36+sin(phase))+.013*u*sin(phase*1.6)
   const twist=.42+1.47*sin(phase*.83)+.54*k
   for(let j=0;j<cols;j++){
     const a=j/(cols-1)-.5,l=(k?.0078:.0126)*a*(1-.46*u**9)
     const along=run+.013*a*u**10
     const cross=side+l*sin(twist)
     v.set(.64*along-.768*cross,-fall+l*cos(twist),.768*along+.64*cross).applyQuaternion(inv)
     pos.setXYZ(id++,v.x,v.y+.1197,v.z)
   }
  }
  pos.needsUpdate=true
 }
}
