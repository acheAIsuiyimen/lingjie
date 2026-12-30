import * as T from 'three'
import {addComb} from './reader-comb.js'

// C01 only.  The origin of this detail study is midway between the eyes
// (Y 780.8, Z -92 mm in the cabinet). Guided on the actual 4K and game
// meshes. The comb parts off-centre and the two sides curl differently.
// Fibres, base radius, freedom in wind, followed by the 3D sweep in mm.
const guides=[
 // Short, translucent growth breaking up the straight edge at the part.
 [3,.36,.02,[1,58,-3],[3,52,-9],[8,50,-11],[13,51,-12],[16,55,-12]],
 [2,.32,.03,[-1,58,-3],[-4,53,-8],[-8,51,-10],[-13,52,-12],[-16,55,-14]],
 [2,.38,.07,[9,57,-3],[11,51,-8],[15,46,-12],[16,38,-14],[14,31,-14]],
 [3,.40,.05,[-9,57,-3],[-11,53,-9],[-16,48,-13],[-19,40,-15],[-19,30,-15]],
 // Near the inner brow the longest thread continues into the space
 // above the nose. Leave both lash lines and the irises uncovered.
 [3,.54,.12,[19,60,-20],[18,50,-25],[17,36,-23],[13,19,-18],[9,5,-15],[11,-9,-12],[18,-16,-10]],
 [2,.36,.12,[22,45,-20],[21,36,-23],[19,29,-23],[14,22,-19],[11,13,-16]],
 [2,.44,.1,[-27,74,-13],[-19,63,-18],[-16,48,-18],[-18,34,-17],[-23,23,-15],[-24,14,-12]],
 [2,.35,.09,[-24,32,-10],[-26,25,-13],[-25,18,-13],[-20,12,-10],[-14,11,-10]],
 // Curls over the left cheek, a loose trace at the other temple.
 [3,.57,.42,[43,48,-25],[48,30,-31],[54,9,-23],[52,-7,-14],[42,-19,-8],[36,-29,-5],[38,-40,0],[43,-48,4]],
 [2,.40,.28,[33,66,-28],[39,48,-35],[49,26,-31],[57,8,-21],[62,-9,-11],[59,-26,-2],[52,-38,3]],
 [2,.53,.27,[-47,42,-9],[-51,29,-15],[-56,15,-11],[-55,-1,0],[-48,-16,4],[-40,-23,0],[-33,-24,-5]],
 [3,.46,.38,[-50,36,-6],[-56,21,-9],[-60,8,0],[-64,-9,6],[-63,-25,13],[-57,-39,22],[-55,-52,26]],
 // Diagonal locks sweeping over the ear, turning up behind the lobe.
 [3,.51,.18,[56,29,-11],[66,10,-16],[75,-3,-6],[79,-13,16],[81,-13,36],[83,-11,60],[85,-8,80],[86,-5,95]],
 [2,.43,.47,[-56,19,1],[-65,6,1],[-74,-6,12],[-79,-10,29],[-81,-12,52],[-84,-11,71],[-87,-2,93]],
 [2,.47,.61,[60,25,-11],[69,15,-11],[81,5,0],[87,-9,12],[86,-29,20],[79,-43,28],[70,-56,30]],
 [2,.37,.75,[-53,32,-5],[-66,17,0],[-81,5,13],[-88,-10,27],[-89,-24,48],[-83,-37,64],[-77,-42,78]],
 // Silhouette. Detached tips drift away from the long tied hair.
 [2,.44,.94,[75,36,59],[91,22,34],[94,2,45],[97,-23,59],[96,-49,74],[99,-75,88],[109,-91,104]],
 [2,.46,.92,[-75,41,49],[-87,20,44],[-93,3,52],[-93,-14,66],[-91,-40,85],[-95,-67,108],[-103,-79,126]],
 [2,.41,.19,[25,76,-24],[34,77,-32],[45,69,-32],[55,55,-28],[59,39,-25],[65,25,-21],[73,15,-14]],
 [1,.44,.18,[-27,74,-11],[-34,75,-21],[-43,67,-24],[-53,58,-20],[-60,44,-12],[-71,30,1],[-80,24,16]],
 [2,.40,.05,[39,63,-24],[41,78,-24],[35,89,-20],[25,93,-16],[15,93,-16],[6,87,-21],[2,79,-27]],
 [2,.35,.19,[-38,60,-16],[-43,72,-18],[-42,82,-15],[-34,88,-12],[-23,87,-15],[-14,83,-15]],
 [2,.43,.48,[64,11,-3],[72,23,-4],[77,40,14],[76,57,22],[72,71,26],[67,83,23],[57,92,18]],
 [2,.39,.47,[-74,39,48],[-80,45,18],[-81,56,16],[-75,71,14],[-65,80,12],[-52,91,8]]
]
const {sin,cos,PI,exp,min,max,atan2}=Math
const clamp=(x,l=0,h=1)=>min(h,max(l,x))
const tones=[0x261d1c,0x392927,0x2b2224,0x51403a,0x302523]
const V=T.Vector3,ring=5

function comb(){
 const pos=[],normal=[],colour=[],tri=[],frames=[[],[],[],[]],roots=[]
 const tangent=new V(),u=new V(),v=new V(),n=new V()
 for(const [i,[amount,r,freedom,...points]] of guides.entries()){
  for(let j=0;j<amount;j++){
   const seed=i*2.07+j*1.19,side=Math.sign(points[0][0]),fan=[0,-1,1][j]
   const path=new T.CatmullRomCurve3(points.map(([x,y,z],l)=>{
    const t=l/(points.length-1),f=fan*sin(t*2.34)*(.74+1.5*freedom+.31*cos(t*7+seed))
    return new V(x+f*(1.16+.54*sin(t*4+seed)),780.8+y+f*(.91+.68*cos(t*3.8-seed)),z-92+f*.47)
   }))
   const base=pos.length/3,steps=points.length*3+2
   const pigment=new T.Color(tones[(i*2+j)%tones.length])
   roots.push({base,steps,guide:i})
   u.set(0,0,1)
   for(let l=0;l<=steps;l++){
    const t=l/steps,s=t*(j?.874+.081*sin(seed):1)
    const centre=path.getPoint(s)
    path.getTangent(s,tangent)
    u.addScaledVector(tangent,-u.dot(tangent)).normalize()
    v.crossVectors(tangent,u).normalize()
    const width=r*(j?.61:1)*(.96+.095*sin(7*t+seed))*(1-.963*t**2.4)
    const alpha=.81*(j?.52:.84)*(1-T.MathUtils.smoothstep(t,.59,1))
    // Four static displacement fields, shared by all the strands in
    // one draw. Crests arrive at the outer tips after the middle bend.
    const free=freedom*T.MathUtils.smoothstep(s,.27,1)*s*.001
    const phase=i*.628+j*.091-2.36*s
    for(let h=0;h<ring;h++){
     const angle=2*PI*h/ring
     n.copy(u).multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
     pos.push((centre.x+width*n.x)*.001,(centre.y+width*n.y)*.001,(centre.z+width*n.z)*.001)
     normal.push(n.x,n.y,n.z)
     colour.push(pigment.r,pigment.g,pigment.b,alpha)
     frames[0].push(free*8*side,free*6.5,free*8.7)
     frames[1].push(free*9.8,free*side*1.7,-free*side*1.9)
     frames[2].push(free*4.6*cos(phase),free*2.3*sin(phase),free*2.9*cos(phase+.5))
     frames[3].push(-free*4.6*sin(phase),free*2.3*cos(phase),-free*2.9*sin(phase+.5))
     if(l){
      const a=base+(l-1)*ring+h,b=base+(l-1)*ring+(h+1)%ring
      tri.push(a,b,a+ring,b,b+ring,a+ring)
     }
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,4))
 g.setIndex(tri)
 g.morphTargetsRelative=true
 g.morphAttributes.position=frames.map(values=>new T.Float32BufferAttribute(values,3))
 g.userData.roots=roots
 return g
}

// The opening camera looks toward local +Z from the right of the part.
// Separate a few fine hairs to windward (+X). Each guide starts under an
// existing lock, in the same study space as the permanent short hairs.
// The longer trails reach the air in front of the shoulder, well below
// the eye line. Leave free play, the cabinet and the other shots alone.
function crosswind(out){
 const paths=[
  [3,.42,[43,48,-25],[48,30,-31],[59,14,-33],[73,1,-28],[97,-5,-31],[123,-7,-39],[147,-11,-51],[165,-24,-63],[171,-37,-68]],
  [2,.35,[43,48,-25],[49,29,-31],[57,8,-28],[65,-14,-19],[81,-25,-20],[99,-30,-28],[114,-39,-34]],
  [5,.45,[60,25,-11],[69,15,-11],[81,5,0],[87,-12,10],[91,-33,11],[102,-54,6],[124,-67,-5],[158,-66,-18],[191,-59,-29],[218,-59,-40],[236,-70,-51],[244,-85,-57]],
  [5,.46,[75,36,59],[91,22,34],[94,2,45],[96,-28,50],[98,-67,37],[111,-101,17],[145,-129,-2],[181,-137,-24],[221,-131,-45],[256,-125,-58],[287,-134,-73],[308,-153,-87],[318,-173,-96]]
 ]
 const pos=[],normal=[],colour=[],tri=[],rows=[],roots=[],frames=[[],[],[],[]]
 const tangent=new V(),u=new V(),v=new V(),n=new V()
 for(const [i,[count,r,...points]] of paths.entries()){
  for(let j=0;j<count;j++){
   const seed=.83*i+1.73*j,fan=[0,.52,-.72,1.35,-.82][j]
   const path=new T.CatmullRomCurve3(points.map(([x,y,z],l)=>{
    const f=fan*T.MathUtils.smoothstep(l,2,points.length-1)
    // A narrow, darker underlayer separates at the bend and gathers
    // again near the ends of the two longer locks.
    const curl=j<3?0:fan*2.8*sin(PI*clamp((l-2)/(points.length-3)))
    return new V(x+f*3,780.8+y+curl+f*(1.5+5.5*sin(.86*l+seed)),z-92+f*2.8+.68*curl)
   }))
   const base=pos.length/3,steps=points.length*3
   roots.push({guide:i,base,steps})
   u.set(0,0,1)
   for(let l=0;l<=steps;l++){
    const t=l/steps,s=t*[1,.94,.81,.89,.982][j],centre=path.getPoint(s)
    path.getTangent(s,tangent)
    u.addScaledVector(tangent,-u.dot(tangent)).normalize()
    v.crossVectors(tangent,u).normalize()
    const width=r*(j<2?1.06:.84)*(1-.82*t**3)
    const alpha=(j===0?.78:j===1?.76:j>=3?.63:.43)*(1-T.MathUtils.smoothstep(t,.71,1))
    const free=.001*T.MathUtils.smoothstep(s,.25,.92)*s
    const phase=.81*i+.11*j-4.9*s,lag=.72*i-.14*j-6.2*s
    const heat=[.21,.516,.113,.062,.017][j]*(i===1?.15:i===0?.47:1)*T.MathUtils.smoothstep(s,.16,.37)
    const bronze=i<2?0:[.04,.026,.012,.059,.003][j]*T.MathUtils.smoothstep(s,.1,.38)
    rows.push({offset:colour.length,tangent:tangent.clone(),heat,bronze,phase:[.31,4.9,3.06,1.26][i]+.31*j-8.14*s})
    for(let h=0;h<ring;h++){
     const a=2*PI*h/ring
     n.copy(u).multiplyScalar(cos(a)).addScaledVector(v,sin(a))
     pos.push(.001*(centre.x+width*n.x),.001*(centre.y+width*n.y),.001*(centre.z+width*n.z))
     normal.push(n.x,n.y,n.z)
     colour.push(.012,.009,.013,alpha)
     // Travelling bends. Vertical motion leads the small change in depth.
     frames[0].push(free*6.1*sin(phase),free*17*cos(phase),free*6*sin(phase+.66))
     frames[1].push(free*6.1*cos(phase),-free*17*sin(phase),free*6*cos(phase+.66))
     frames[2].push(free*2.5*sin(lag),free*6*cos(lag),-free*3.6*cos(lag))
     frames[3].push(free*2.5*cos(lag),-free*6*sin(lag),free*3.6*sin(lag))
     if(l){
      const a=base+(l-1)*ring+h,b=base+(l-1)*ring+(h+1)%ring
      tri.push(a,b,a+ring,b,b+ring,a+ring)
     }
    }
   }
  }
 }
 const g=new T.BufferGeometry(),dye=new T.Float32BufferAttribute(colour,4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 g.setAttribute('color',dye)
 g.setIndex(tri)
 g.morphTargetsRelative=true
 g.morphAttributes.position=frames.map(values=>new T.Float32BufferAttribute(values,3))
 g.userData.roots=roots
 // The portrait lens gathers distant texels by depth. Preserve the
 // hairline's own distance so a bright opening cannot blur it away.
 // Light the thin, transmitting edges as a continuous arc below.
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:true,alphaTest:.035})
 const mesh=new T.Mesh(g,mat),weights=mesh.morphTargetInfluences
 mesh.name='执卷人 · 廊风'
 mesh.userData.orig=mat;mesh.visible=false
 out.add(mesh)
 const half=new V(),up=new V(0,1,0)
 return function update(s,heading){
  const reading=!!s.lampStudy
  const show=reading||s.previewWalk&&!s.previewArc&&s.walkScene===0
  mesh.visible=!!show
  if(!show)return
  const t=(s.rideTime??s.t??0)%24,wind=clamp(s.wind??.3)
  const ph=t*2.54+.25*sin(t*1.1),lift=.69+.27*wind
  weights[0]=lift*cos(ph);weights[1]=lift*sin(ph)
  weights[2]=cos(t*3.84);weights[3]=sin(t*3.84)
  mat.opacity=reading?.75:1-T.MathUtils.smoothstep(t,4.72,4.94)
  // Only a small run of fibres catches the grazing sun at once.
  // Use the strand tangent and actual camera/sun half vector.
  const sun=s.lightDir
  if(!sun||!s.camera||!s.pos)return
  half.subVectors(s.camera.position,s.pos);half.y-=reading?1.015:1.64
  half.normalize().add(sun).normalize().applyAxisAngle(up,-heading)
  const sunlit=(1-(s.night||0))*(1-(s.overcast||0))*clamp(1.23-1.24*sun.y)
  const rgb=dye.array
  for(const row of rows){
   const a=half.dot(row.tangent),c=.5+.5*cos(row.phase+1.27*t)
   const hit=sunlit*(row.bronze+row.heat*exp(-.87*a*a)*(.019+.981*c*c*c*c))
   for(let k=row.offset;k<row.offset+ring*4;k+=4){
    rgb[k]=.016+1.84*hit;rgb[k+1]=.011+.91*hit;rgb[k+2]=.013+.319*hit
   }
  }
  dye.needsUpdate=true
 }
}

export function addReaderLocks(obj,out){
 addComb(obj,out)
 const material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,
   roughness:.59,envMapIntensity:.43,metalness:0})
 const hair=new T.Mesh(comb(),material)
 hair.name='执卷人 · 额发与鬓丝'
 hair.userData.orig=material
 hair.receiveShadow=true
 const centre=new V()
 hair.onBeforeRender=(_,scene,camera)=>{
   centre.set(0,.7808,-.092).applyMatrix4(hair.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
   const size=camera.projectionMatrix.elements[5]/(camera.isPerspectiveCamera?max(.01,-centre.z):1)
   material.opacity=T.MathUtils.smoothstep(size,.52,1.82)
 }
 const weights=hair.morphTargetInfluences
 const sideWind=obj.isMesh?crosswind(out):null
 let former=0,last=-1,drag=0,yaw=0,sway=0,phase=0
 function update(s){
   const dt=clamp(s.dt||0,0,.083),t=s.t||0
   const heading=(s.yaw||0)+(out.parent?.isBone?out.parent.rotation.y:0)
   sideWind?.(s,heading)
   const speed=clamp((s.speed||0)/(s.flying?38:8.2))
   const pressure=clamp(speed*.78+.21*(s.wind||0))
   if(last<0||t<last||t-last>.26){
     former=heading;drag=pressure;yaw=sway=0;phase=2.56*t
   }
   const turn=dt?atan2(sin(heading-former),cos(heading-former))/dt:0
   last=t;former=heading
   drag+=(pressure-drag)*(1-exp(-5.8*dt))
   yaw+=(clamp(turn*.19,-1,1)-yaw)*(1-exp(-9*dt))
   sway+=(yaw-sway)*(1-exp(-7*dt))
   phase+=dt*(2.56+drag*2.18)
   const wave=.27+.54*drag+.19*clamp(s.wind||0)
   weights[0]=drag;weights[1]=sway
   weights[2]=wave*cos(phase);weights[3]=wave*sin(phase)
 }
 out.userData.updateLocks=hair.userData.updateLocks=update
 out.add(hair)
 return hair
}
