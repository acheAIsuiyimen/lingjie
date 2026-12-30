import * as T from 'three'
// Wind wakes run through the rider's recent positions. A single camera-facing
// ribbon on each side softens toward the tip without a spray of particles.
export function flightWake(scene){
 const tail=27,n=tail*4,g=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 const uv=[],idx=[]
 for(let j=0;j<2;j++)for(let i=0;i<tail;i++){
  uv.push(0,i/(tail-1),1,i/(tail-1))
  const a=(j*tail+i)*2
  if(i)idx.push(a-2,a-1,a,a,a-1,a+1)
 }
 g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
 const glow={value:0},tone={value:new T.Color(0xffdea6)}
 const mat=new T.ShaderMaterial({uniforms:{glow,tone},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform vec3 tone;uniform float glow;
  void main(){float w=abs(v.x-.5)*2.;
   float alpha=(1.-smoothstep(.0,1.,w))*(1.-v.y)*(1.-v.y)*smoothstep(.038,.23,v.y);
   gl_FragColor=vec4(tone*(1.+.55*glow),glow*alpha*.29);}`})
 const mesh=new T.Mesh(g,mat);mesh.name='两袖风痕';mesh.frustumCulled=false;scene.add(mesh)
 const iris=new T.Group();iris.name='召骑月轮'
 const line=new T.MeshBasicMaterial({color:new T.Color(0xffdea3).multiplyScalar(1.67),transparent:true,opacity:0,depthWrite:false})
 for(const r of [1,.936]){
  const q=new T.Mesh(new T.TorusGeometry(r,.007,5,88),line);q.rotation.x=Math.PI*.5;iris.add(q)
 }
 scene.add(iris)
 const history=Array.from({length:2},()=>Array.from({length:tail},()=>new T.Vector3()))
 const prev=[new T.Vector3(),new T.Vector3()]
 const step=1/60
 let until=step
 const axis=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),eye=new T.Vector3()
 let last=-1,jump=true,mount=-1
 function update(s){
  const k=s.mount,speed=Math.hypot(s.speed,s.vy)
  iris.visible=!!(s.summon>.01&&k&&s.settings.lowFlash!==true&&!s.photo)
  if(iris.visible){
   const u=1-s.summon
   iris.position.copy(s.pos);iris.position.y+=.08+.51*u
   iris.scale.setScalar((k===1||k===5?2.37:1.48)*(.47+u*.77))
   line.opacity=.64*Math.sin(Math.PI*u)**1.5
  }
  const strength=s.flying&&!s.boat&&!s.hidePlayer?T.MathUtils.smoothstep(speed,16,48)*(s.settings.lowFlash?.36:1):0
  glow.value=T.MathUtils.damp(glow.value,strength,6,s.dt)
  if(!s.started||glow.value<.026){mesh.visible=false;jump=true;return}
  mesh.visible=true
  // The previous decimation advanced two thick strips at ~30 Hz,
  // even if the player was moving at 60 Hz. Rebuild every visible frame.
  if(last===s.t&&!jump&&k===mount)return
  const delta=s.t-last
  jump=jump||delta>.13||delta<0||k!==mount;last=s.t;mount=k
  // Resample the two edges on the same simulation clock. Keep the head
  // attached during fractional steps, including 90 and 120 Hz displays.
  const ticks=jump?0:Math.max(0,Math.floor((delta-until+1e-9)/step)+1)
  const phase=jump?0:(step-until+delta-ticks*step)/step
  if(!jump&&prev[0].distanceToSquared(s.pos)>144)jump=true
  tone.value.set(k===2||k===5?0x8febe8:k===4||k===3?0xffda98:0xe2eeff)
  const width=[.5,2.77,1.61,.47,.54,.77][k],height=[.97,2.9,.97,1.11,1.64,1.85][k]
  for(let j=0;j<2;j++){
   const side=j?1:-1,h=history[j],x=width*side,yaw=s.yaw
   a.set(s.pos.x+Math.cos(yaw)*x,s.pos.y+height+x*Math.sin(s.bank),s.pos.z-Math.sin(yaw)*x)
   if(jump)for(const p of h)p.copy(a)
   else for(let n=0;n<ticks;n++){
     const sample=h.pop().lerpVectors(prev[j],a,Math.min(1,(until+n*step)/delta))
     h.splice(1,0,sample)
   }
   h[0].copy(a);prev[j].copy(a)
   for(let i=0;i<tail;i++){
    const p=h[i],t=i===0?0:(i-1+phase)/(tail-1),at=(j*tail+i)*2
    const dir=a.copy(h[Math.min(i+1,tail-1)]).sub(h[Math.max(0,i-1)])
    axis.crossVectors(dir,eye.copy(s.camera.position).sub(p)).normalize().multiplyScalar((.022+.059*t)*(k?1.28:1))
    b.copy(p)
    const fan=x*t*.73,swing=.24*t*Math.sin(5.52*t+s.t*2.36+side*.77)
    // Spread away from the tangent at that point in the wake. Turning
    // the mount should not rotate a wake already left behind.
    const normal=1/Math.max(.0001,Math.hypot(dir.x,dir.z))
    b.y+=swing-.18*t;b.x+=fan*dir.z*normal;b.z-=fan*dir.x*normal
    pos.setXYZ(at,b.x+axis.x,b.y+axis.y,b.z+axis.z)
    pos.setXYZ(at+1,b.x-axis.x,b.y-axis.y,b.z-axis.z)
   }
  }
  until=jump?step:Math.max(1e-9,until+ticks*step-delta)
  pos.needsUpdate=true;jump=false
 }
 // The title can issue a first draw without advancing the live trail.
 return {update,mesh,iris}
}
