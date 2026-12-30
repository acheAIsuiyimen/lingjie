import * as T from 'three'
// Portrait stage. The backdrops work in display space; the three real lights
// turn with their preset but stay fixed in the room when the user orbits.
export const sittings=[
 // yaw, tilt, roll, zoom, key position, exposure, palette
 [-.77,-.051,-.038,4.19,3.83,1.101,0],
 [-.488,.032,-.211,3.68,-4.12, 1.057,1],
 [-.766,.076,.044,3.65, 3.26, 1.04,2],
 [-.49,.24,-.184,3.65,4.16, 1.016,3],
 [.42,-.042,-.04,4.05,-3.49, 1.13,4],
 [-.28,.022,-.067,4.18, 3.87, 1.11,5]
]
const colours=[
  [0x1f1819,0x65412f,0xffc281],
  [0x605448,0xa4b6b4,0xffeed6],
  [0x041320,0x113035,0xec8558],
  [0x222f37,0x657c85,0xffe3c4],
  [0x22283b,0x455976,0xffb476],
  [0x19322c,0x597161,0xfbe3a5]
]
export function lanternBackdrop(){
 const uniforms={
  shore:{value:new T.Color()},horizon:{value:new T.Color()},sunlight:{value:new T.Color()},
  sunSide:{value:1},phase:{value:0},aspectLJ:{value:1}
 }
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
 vertexShader:'varying vec2 plateP; void main(){plateP=uv;gl_Position=vec4(position.xy,1.,1.);}',
 fragmentShader:`
  varying vec2 plateP;
  uniform vec3 shore,horizon,sunlight;
  uniform float sunSide,phase,aspectLJ;
  float eden(vec2 p,float w){return exp(-w*dot(p,p));}
  vec2 randomPair(float id){return fract(sin(vec2(2.751,8.71)*(id+3.3+phase*3.28))*6971.77);}
  void main(){
    vec2 q=(plateP-vec2(.558,.54))*vec2(aspectLJ,1.);
    q.x*=sunSide;
    float day=1.-smoothstep(.01,.41,abs(phase-1.));
    float wash=smoothstep(-.19,.27,q.y+.32*q.x);
    float cloud=.063*sin(q.x*12.+phase+sin(q.y*7.))+.09*sin(q.x*6.3+q.y*8.2);
    vec3 air=mix(shore,horizon,clamp(wash*.92+cloud,.0,1.));
    float haze=eden((q-vec2(.197,.176))*vec2(.8,1.),11.);
    air+=sunlight*haze*(.104+.78*day);
    float glint=eden(q-vec2(.192,.213),102.);
    air+=sunlight*glint*(.36+.30*day);
    air+=vec3(.038,.125,.164)*eden(q+vec2(.181,.34),14.);
    // Distant canopy and a few out-of-focus reflections, kept behind the mesh.
    for(int j=0;j<27;j++){
      float id=float(j);
      vec2 r=randomPair(id);
      vec2 centre=vec2(.095+.407*r.x,r.y*1.04-.53);
      if(mod(id,3.)<.5)centre.x*=-1.;
      float radius=.005+.049*pow(randomPair(id+26.).y,2.);
      float distanceLJ=length(q-centre)/radius;
      float disk=1.-smoothstep(.68,1.28,distanceLJ);
      float glow=exp(-.82*distanceLJ*distanceLJ);
      air+=mix(sunlight,vec3(.58,.78,1.),step(0.,-centre.x))*(.29*disk+.21*glow)*(.41+r.x);
    }
    if(phase<.5){
      vec2 b=vec2((plateP.x-.5)*aspectLJ,plateP.y-.5);
      float gap=1.-smoothstep(-.23,-.143,b.x-.011*b.y);
      float sun=eden((b+vec2(.31,-.136))*vec2(1.,.56),16.);
      float bars=smoothstep(.74,.996,abs(sin(34.*b.x+.24*b.y)));
      float pane=gap*(.84-.72*bars)*(.45+.55*smoothstep(-.24,.18,b.y));
      float pillar=eden((b-vec2(.28,.1))*vec2(1.,.039),272.);
      air=vec3(.014,.007,.005)+air*.145+vec3(.093,.033,.012)*pillar;
      air+=vec3(1.,.61,.32)*pane*sun*2.8+sun*vec3(.27,.116,.033);
      air+=vec3(.062,.026,.014)*eden(b-vec2(-.085,.31),9.);
    }
    air*=1.-.44*smoothstep(.19,1.,length(q));
    if(phase>.5)air*=.58+.42*smoothstep(.08,.49,plateP.x);
    gl_FragColor=vec4(pow(air/(.887+.73*air),vec3(.47)),1.);
  }`}))
 plane.frustumCulled=false;plane.renderOrder=-6;plane.visible=false
 return {plane,apply(k,ratio){
  const [a,b,c]=colours[k]
  uniforms.shore.value.setHex(a);uniforms.horizon.value.setHex(b)
  uniforms.sunlight.value.setHex(c);uniforms.phase.value=k
  uniforms.sunSide.value=Math.sign(sittings[k][4]);uniforms.aspectLJ.value=ratio
 }}
}

// Small camera-space diffraction at actual bezel and pin positions. Depth
// testing keeps the far side dark. Draw only for the dedicated portrait view.
export function pinLight(anchors,scale){
 const xyz=[],phase=[]
 const add=(x,y,z,q)=>{xyz.push(x*scale,.75+y*scale,z);phase.push(q)}
 for(const {x,y,r,h,z} of anchors){
  if(!Number.isFinite(z))continue
  if(r){
   add(720-x,450-y,z-scale*(21+r*.26),.91)
   add(720-x+.69*r,450-y+.41*r,z-scale*14.5,.28)
   add(720-x-.27*r,450-y-.78*r,z-scale*15.5,.43)
  }else{
   add(720-x,450-y-h-9,z-scale*22,.71)
   add(720-x,450-y-.42*h,z-scale*19,.33)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('rate',new T.Float32BufferAttribute(phase,1))
 const mat=new T.ShaderMaterial({
   depthWrite:false,transparent:true,blending:T.AdditiveBlending,
   vertexShader:`
    attribute float rate;
    varying float f;
    void main(){
     vec4 v=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*v;
     float shine=.5+.5*cos(21.*v.x+9.*v.y);
     f=rate*(.62+.38*shine);
     gl_PointSize=clamp((16.+64.*f)*projectionMatrix[1][1]/max(.05,-v.z)*.32,6.,112.);
    }`,
   fragmentShader:`
    varying float f;
    void main(){
     vec2 p=(gl_PointCoord-.5)*2.;
     p=mat2(.992,-.126,.126,.992)*p;
     float r=dot(p,p);
     float ray=exp(-72.*abs(p.x*p.y)-3.*r);
     float amp=exp(-r*105.)+.416*exp(-r*11.)+.54*ray;
     gl_FragColor=vec4(vec3(.99,.815,.59),amp*f*f*(1.-smoothstep(.5,1.,r)));
    }`
 })
 const stars=new T.Points(geo,mat)
 stars.renderOrder=3;stars.visible=false
 return stars
}
