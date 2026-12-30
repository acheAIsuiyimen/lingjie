import {placeFlight,westFlight} from './jade-flight.js'
import * as T from 'three'

// A small flight crosses the open air between the western terrace and
// the inhabited arch. All coordinates in local bird space are in metres.
// The outer primaries fold behind the wrist during each recovery stroke.
export function returningCranes(scene){
 const {cos,sin,PI}=Math
 const P=[],I=[],C=[],A=[]
 const white=[1.16,1.09,.99],ink=[.022,.028,.038],russet=[.72,.075,.025],bronze=[.21,.13,.042]
 function vertex(x,y,z,col,wing=0){
  P.push(x,y,z);C.push(...col);A.push(wing)
  return A.length-1
 }
 function profile(rings,c,n){
  let prev=-1
  for(const [x,y,r,h] of rings){
   const j=A.length
   for(let k=0;k<n;k++)vertex(x,y+h*cos(k*2*PI/n),r*sin(k*2*PI/n),c)
   if(prev>=0)for(let k=0;k<n;k++){
    const u=(k+1)%n
    I.push(prev+k,prev+u,j+k,j+k,prev+u,j+u)
   }
   prev=j
  }
 }
 profile([[-.68,.01,.009,.016],[-.31,.012,.132,.119],[.015,0,.171,.16],[.196,.02,.145,.136],[.35,.037,.086,.093],[.437,.033,.038,.04]],white,10)
 profile([[.265,0,.062,.065],[.44,.029,.051,.048],[.61,.043,.038,.042],[.917,.103,.041,.046],[1.015,.119,.061,.064],[1.1,.119,.036,.035]],ink,8)
 // The ivory occipital stripe and rust crown separate the dark neck
 // from the beak in profile. The head stays steady through each stroke.
 profile([[.63,.075,.006,.003],[.86,.113,.022,.018],[.977,.149,.035,.024],[1.062,.15,.018,.011]],white,6)
 profile([[.963,.168,.005,.003],[1.022,.178,.043,.015],[1.082,.16,.013,.01]],russet,7)
 profile([[1.05,.122,.037,.031],[1.297,.104,.002,.004]],bronze,6)
 for(const side of [-1,1]){
  const root=A.length
  for(const [x,y,z,r] of [[-.245,-.062,.047,.027],[-.8,-.078,.062,.016],[-1.164,-.083,.075,.009],[-1.208,-.088,.083,.003]]){
   const j=A.length
   for(let i=0;i<5;i++)vertex(x,y+r*sin(2*PI*i/5),side*z+r*cos(2*PI*i/5),ink)
   if(j>root)for(let i=0;i<5;i++){
     const u=(i+1)%5
     I.push(j+i,j+u,j-5+i,j+u,j-5+i,j-5+u)
   }
  }
  for(const [z,lead,trail,h] of [[.06,.18,-.31,0],[.31,.19,-.35,.022],[.58,.279,-.284,.036],[.83,.296,-.18,.023],[1.07,.209,-.077,0],[1.266,.07,.013,-.081]]){
   vertex(lead,h,side*z,white,side)
   vertex(.59*lead+.41*trail,h+.042,side*z,white,side)
   vertex(trail,h-.042,side*z,white,side)
   if(z>.06){
    const k=A.length-6
    for(let a=k;a<k+2;a++)I.push(a,a+1,a+3,a+3,a+1,a+4)
   }
  }
  for(let i=0;i<13;i++){
   const k=A.length,t=i/12,r=.22+.903*t
   const x=-.28+.282*t,z=r*side,tip=r+.093+.285*t
   const edge=i<8?ink:[.036,.039,.045]
   const fan=.04*sin(t*PI*1.3)
   vertex(x+.1,.01,z,ink,side)
   vertex(x-.11,-.019,z-.084*side,ink,side)
   vertex(x-.281+.133*t,-.063,(tip+fan)*side,edge,side)
   vertex(x-.16+.092*t,-.055,(tip+.027+fan)*side,edge,side)
   vertex(x-.234+.143*t,-.068,(tip+.047+fan-.066*t*t*t)*side,edge,side)
   I.push(k,k+1,k+2,k+2,k+3,k,k+2,k+3,k+4)
  }
 }
 const g=new T.InstancedBufferGeometry()
 for(const [k,v,n] of [['position',P,3],['color',C,3],['wing',A,1]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
 g.setIndex(I)
 const formation=[0,0,0,1, -8,-1,5,.96, -13,1.6,-10,.92, -20,-2,11,.88, -26,1.1,15,.96]
 const positions=new Float32Array(formation.length+16)
 positions.set(formation)
 const place=new T.InstancedBufferAttribute(positions,4).setUsage(T.DynamicDrawUsage)
 const flight=new T.InstancedBufferAttribute(new Float32Array(positions.length),4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('place',place);g.setAttribute('flight',flight)
 g.instanceCount=formation.length/4
 const u={crossing:{value:false},clock:{value:0},sun:{value:new T.Vector3()},air:{value:new T.Color()},day:{value:1}}
 const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:u,vertexShader:`
  attribute float wing;
  attribute vec4 place,flight;
  uniform bool crossing;
  uniform float clock;
  varying vec3 tone,world;
  void main(){
   float id=float(gl_InstanceID);
   bool upper=crossing||gl_InstanceID>=5;
   float a=(clock-14.)*.052+place.x*.00322;
   float theta=clock*(7.44+.051*id)+2.87*id;
   float coast=smoothstep(-.24,.68,sin(1.17*clock+.61*id));
   if(upper){
    theta=clock*(6.17+.13*id)+2.31*id;
    coast=smoothstep(-.48,.74,cos(clock*1.25+1.15*id));
   }
   float raised=.16+.674*sin(theta)*coast;
   float distal=raised+coast*(.46*sin(theta-1.55)-.18)-.07;
   vec3 b=position;
   if(wing!=0.){
    float span=abs(b.z),prox=min(.67,span),tip=span-prox;
    b.y+=prox*sin(raised)+tip*sin(distal);
    b.z=wing*(prox*cos(raised)+tip*cos(distal));
    b.x-=tip*coast*.24*max(0.,cos(theta));
    if(upper){
     // Primaries bend farther than coverts on recovery. Twist follows
     // the wingtip, while the root keeps its full chord.
     float feather=smoothstep(.7,1.42,span);
     b.y+=feather*(b.x-.08)*(.16+.44*coast*cos(theta-.65));
     b.x-=feather*feather*.069*coast*max(0.,cos(theta-.28));
    }
   }
   if(upper){
    float bank=flight.w,pitch=flight.z;
    b.yz=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*b.yz;
    b.xy=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*b.xy;
    b.xz=mat2(flight.x,flight.y,-flight.y,flight.x)*b.xz;
    b.y-=.054*sin(theta-.45)*coast;
    world=place.xyz+b*place.w;
    tone=color;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    return;
   }
   float bank=.09+.14*sin(2.*a)+.022*id;
   b.yz=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*b.yz;
   vec2 heading=normalize(vec2(312.*cos(a),118.*sin(a)));
   b.xz=mat2(heading.x,heading.y,-heading.y,heading.x)*b.xz;
   vec3 trail=vec3(-568.+312.*sin(a),394.+23.*sin(a*2.)+2.2*sin(.76*clock+id)+place.y,28.-118.*cos(a)+place.z);
   float avoid=1.-smoothstep(6.,42.,length(trail-cameraPosition));
   trail.y+=12.*avoid;
   world=trail+b*place.w*1.62;
   tone=color;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,fragmentShader:`
  varying vec3 tone,world;
  uniform vec3 sun,air;uniform float day;
  uniform bool crossing;
  void main(){
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   float key=max(.0,dot(n,sun));
   vec3 c=tone*day*(vec3(.52,.57,.61)+vec3(1.32,1.19,.88)*key);
   float d=distance(cameraPosition,world);
   if(crossing||world.y>700.){
    float graze=pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-world)))),2.);
    float back=max(0.,dot(-n,sun));
    vec3 warmth=vec3(1.,.73,.42);
    c=tone*day*(vec3(.385,.422,.504)+vec3(1.45,1.37,1.22)*key+warmth*back*.47);
    c+=day*warmth*graze*(.114+tone.r*.39);
    c=mix(c,air*.73,.22*smoothstep(30.,162.,d));
   }
   gl_FragColor=vec4(mix(c,air*.61,smoothstep(100.,1410.,d)*.68),1.);
  }`})
 const birds=new T.Mesh(g,mat)
 birds.name='照川归鹤';birds.frustumCulled=false;scene.add(birds)
 return s=>{
   birds.visible=s.camera.position.x<400&&s.camera.position.y<1170
   const count=placeFlight(s,place,flight)
   if(count){
     place.needsUpdate=flight.needsUpdate=true
   }else if(u.crossing.value){
     place.array.set(formation);place.needsUpdate=true
   }
   g.instanceCount=count||formation.length/4
   if(!count&&birds.visible&&s.started&&!s.previewRide&&!s.previewWing&&!s.previewZenith){
     g.instanceCount+=westFlight(s,place,flight,g.instanceCount)
     place.needsUpdate=flight.needsUpdate=true
   }
   u.crossing.value=count>0
   u.clock.value=count?s.rideTime%20:s.previewArc?s.rideTime%32:s.t
   u.sun.value.copy(s.lightDir);u.air.value.copy(s.horizon)
   u.day.value=(1.-.78*s.night)*(1.-.57*s.overcast)
 }
}
