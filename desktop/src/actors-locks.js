import * as T from 'three'

// Measured on the 1.881 m study shared by filigree and the moving rig.
// Guides are in mm from the midpoint of the eyes, +Z towards the ears.
// Only the embedded start of a guide passes through the sculpted locks.
// Each path records strand count and maximum radius before its controls.
const tang=[
 [3,.55,[32,70,-15],[36,57,-22],[43,39,-19],[51,19,-14],[62,3,-4],[68,-13,16],[71,-22,31]],
 [2,.34,[34,73,-15],[32,53,-23],[35,40,-20],[39,30,-16],[47,16,-12]],
 [2,.51,[57,55,-3],[64,39,-7],[72,20,5],[79,3,20],[85,-16,36],[83,-33,58],[78,-39,64]],
 [1,.38,[68,66,17],[78,50,10],[91,33,16],[98,13,36],[97,-3,48],[92,-16,63]],
 [3,.49,[-32,70,-14],[-37,52,-23],[-43,32,-19],[-52,17,-14],[-62,3,-1],[-63,-12,9],[-60,-20,15]],
 [2,.34,[-31,72,-16],[-31,55,-22],[-35,38,-17],[-38,26,-13],[-44,16,-9]],
 [2,.57,[-52,58,-6],[-56,42,-14],[-67,21,1],[-76,4,18],[-79,-9,32],[-76,-21,41],[-70,-26,45]],
 [1,.35,[-68,55,13],[-82,45,14],[-93,30,21],[-99,12,35],[-96,-6,53],[-85,-15,68]]
]
const wen=[
 [3,.51,[35,73,-28],[39,57,-40],[35,42,-34],[24,30,-26],[11,25,-22],[1,28,-19],[-5,35,-18]],
 [2,.42,[47,69,-31],[46,48,-40],[39,31,-34],[27,22,-25],[14,19,-18],[6,22,-15]],
 [2,.42,[55,56,-18],[61,42,-26],[66,26,-17],[65,4,-5],[60,-7,3],[51,-13,4]],
 [3,.58,[64,35,-13],[71,28,-18],[78,11,0],[76,-5,15],[67,-16,19],[54,-24,6],[49,-34,1],[51,-43,10],[60,-45,20],[68,-39,36]],
 [1,.36,[81,44,27],[89,34,8],[99,21,22],[106,12,32],[111,7,47],[119,9,64]],
 [2,.47,[-40,55,-32],[-37,50,-39],[-34,36,-31],[-25,24,-24],[-15,22,-17]],
 [2,.38,[-45,63,-31],[-41,56,-40],[-45,35,-36],[-54,20,-24],[-65,12,-11],[-73,11,-8]],
 [3,.54,[-64,37,-14],[-65,31,-23],[-67,15,-13],[-72,3,2],[-73,-9,14],[-66,-18,19],[-57,-26,13],[-55,-34,11],[-62,-42,23],[-74,-44,41]],
 [2,.39,[-73,40,21],[-83,26,6],[-91,14,20],[-97,5,35],[-100,-5,44],[-108,-12,57],[-120,-12,71]]
]
const su=[
 [2,.38,[5,68,-29],[5,51,-41],[7,33,-39],[10,21,-35],[13,13,-29]],
 [2,.38,[19,70,-26],[20,51,-40],[22,34,-39],[26,25,-32],[30,15,-26]],
 [2,.44,[38,66,-16],[39,46,-29],[42,30,-24],[45,19,-17],[51,12,-11]],
 [3,.56,[54,61,-4],[58,44,-15],[58,24,-9],[61,4,1],[65,-22,14],[61,-41,22],[54,-54,19],[43,-65,12],[31,-69,2]],
 [2,.45,[66,59,19],[68,42,-2],[77,14,8],[81,-8,14],[82,-38,23],[77,-67,33],[65,-96,41],[59,-107,45]],
 [1,.34,[73,58,39],[87,29,27],[93,2,40],[91,-26,49],[83,-45,61]],
 [2,.37,[-12,64,-31],[-10,47,-41],[-11,32,-38],[-15,21,-32],[-20,16,-24]],
 [2,.34,[-32,69,-20],[-32,51,-31],[-31,35,-29],[-30,24,-22],[-33,15,-16]],
 [2,.48,[-44,63,-12],[-47,43,-23],[-49,24,-19],[-55,10,-7],[-60,4,-2]],
 [3,.55,[-57,53,-2],[-61,36,-8],[-63,15,-2],[-63,-5,6],[-60,-26,11],[-54,-41,15],[-48,-55,12],[-40,-66,10]],
 [2,.43,[-68,49,24],[-72,30,11],[-79,4,21],[-80,-29,32],[-77,-60,43],[-70,-83,40],[-64,-96,34]]
]
const styles=[null,[711.733,-129,tang],[710.333,-124,wen],[749.533,-166,su]]

// Parallel-transport the small elliptical sections so the reverse curves
// stay soft from the side too. Deterministic spread, no per-frame rebuild.
export function addWisps(obj,index,out){
 if(!styles[index])return
 const [y,z,paths]=styles[index]
 const silver=index===3
 const tones=silver?[0xa19599,0xc2b8b4,0x736973,0x9a8b8c]:[0x291c20,0x45302b,0x1d161c,0x352625]
 const p=[],normals=[],tints=[],faces=[]
 const dir=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3()
 const {sin,cos,PI}=Math
 for(const [i,[count,r,...knots]] of paths.entries()){
  for(let j=0;j<count;j++){
   const seed=(i+1)*5.91+1.78*j
   const spread=j===0?0:j===1?-1:1
   const path=knots.map(([x,a,b],l)=>{
    const t=l/(knots.length-1),fan=spread*sin(t*2.25)
    return new T.Vector3(x+fan*(1.73+1.1*sin(t*6+seed)),
     y+a+fan*(1.6+1.34*cos(t*4.5+seed)),z+b+fan*(.65+.39*cos(t*4.+seed)))
   })
   const curve=new T.CatmullRomCurve3(path)
   const steps=knots.length*3+2,base=p.length/3
   const color=new T.Color(tones[(i+2*j)%tones.length])
   u.set(1,0,0)
   for(let l=0;l<=steps;l++){
    const t=l/steps,phase=t*(j?.885+.074*sin(seed):1)
    const center=curve.getPoint(phase)
    curve.getTangent(phase,dir)
    u.addScaledVector(dir,-u.dot(dir)).normalize()
    v.crossVectors(dir,u).normalize()
    const width=r*(j?.61:1)*(.98+.07*sin(seed+7*t))*(1-.955*t**2.2)
    const alpha=(j?.55:.84)*(1-T.MathUtils.smoothstep(t,.62,1))
    for(let k=0;k<5;k++){
     const theta=k*2*PI/5
     n.copy(u).multiplyScalar(cos(theta)).addScaledVector(v,sin(theta))
     p.push((center.x+width*n.x)*.001,(center.y+width*n.y)*.001,(center.z+width*n.z*.81)*.001)
     normals.push(n.x,n.y,n.z)
     tints.push(color.r,color.g,color.b,alpha)
     if(l){
      const a=base+(l-1)*5+k,b=base+(l-1)*5+(k+1)%5
      faces.push(a,b,a+5,b,b+5,a+5)
     }
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tints,4))
 g.setIndex(faces)
 const material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.58,metalness:0})
 const hair=new T.Mesh(g,material)
 hair.name='鬓丝 · '+['','唐梨','闻绮','素衡'][index]
 hair.userData.orig=material
 hair.receiveShadow=true
 const centre=new T.Vector3()
 hair.onBeforeRender=(_,scene,camera)=>{
   centre.set(0,y*.001,z*.001).applyMatrix4(hair.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
   const size=camera.projectionMatrix.elements[5]/(camera.isPerspectiveCamera?Math.max(.01,-centre.z):1)
   material.opacity=T.MathUtils.smoothstep(size,.62,1.91)
 }
 out.add(hair)
 return hair
}
