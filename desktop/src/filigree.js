import {addReaderPin} from './reader-pin.js'
import {addReaderLocks} from './reader-locks.js'
import {pinLight} from './cabinet-light.js'
import {addWisps} from './actors-locks.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Positions in the frontal 420 mm orthographic study. Each pin is sunk into the
// actual mesh, so its profile remains attached as the cabinet turns.
const pins=[
 null,
 [[524,181,41],[915,181,41],[461,282,33],[977,286,33],[470,368,24],[960,370,24],[521,581,0,120],[916,581,0,120]],
 [[720,169,47],[475,377,34],[964,377,34],[502,298,21],[937,296,21],[405,442,0,114],[1033,442,0,114]],
 [[719,116,52],[569,153,30],[843,146,30],[476,315,31],[960,287,31],[486,443,0,133],[957,435,0,133]]
]
const V=(...a)=>new T.Vector3(...a),k=.42/900
// A front depth field in the 420 mm study, used on both Tang Li heads.
// The collar belongs to the torso so it only appears on the static master.
function fitting(index){
 const low=index===1?260:632,high=index===1?506:890
 const depths=new Float32Array((high-low+1)*241).fill(Infinity)
 return {
  sample(p){
   const x=Math.round(p.x/k)+120,y=450-Math.round((p.y-.75)/k)
   if(x<0||x>240||y<low||y>high||p.z>=0)return
   const i=(y-low)*241+x
   depths[i]=Math.min(depths[i],p.z/k)
  },
  surface(x,y){
   let z=Infinity,score=Infinity
   for(const r of [5,12,26]){
    for(let j=Math.max(low,Math.round(y)-r);j<=Math.min(high,Math.round(y)+r);j++){
     for(let i=Math.max(-120,Math.round(x)-r);i<=Math.min(120,Math.round(x)+r);i++){
      const d=depths[(j-low)*241+i+120]
      const loss=d+.184*((x-i)**2+(y-j)**2)
      if(loss<score){score=loss;z=d}
     }
    }
    if(isFinite(z))break
   }
   return z
  }
 }
}
export function filigree(obj,index){
 const out=new T.Group()
 out.name='步摇 · 花钿'
 if(index===0){addReaderLocks(obj,out);addReaderPin(obj,out)}
 if(!pins[index])return out
 const anchors=pins[index].map(([x,y,r,h])=>({x,y,r,h,z:Infinity,best:Infinity}))
 const v=V()
 const fit=index===1||(!obj.isMesh&&index===3)?fitting(index):null
 obj.traverse(m=>{
  if(!m.isMesh)return
  const p=m.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
   if(fit&&Math.abs(v.x)<.057)fit.sample(v)
   if(v.y<.65)continue
   for(const a of anchors){
    const dx=(720-a.x)-v.x/k,dy=(450-a.y)-(v.y-.75)/k,d=dx*dx+dy*dy
    if(d>196)continue
    const loss=v.z+k*.09*d
    if(loss<a.best)Object.assign(a,{best:loss,z:v.z,dx,dy})
   }
  }
 })
 const gold=index===3?0xe9b360:0xf0c67f
 const pearl=0xfff5dc,jade=index===2?0xa31321:0x359d96
 const bloom=[0,0xffefd3,0xb21d27,0xe9b250][index]
 const bins=new Map()
 let matrix
 function add(g,c){
  if(g.index)g=g.toNonIndexed()
  g.deleteAttribute('uv')
  g.applyMatrix4(matrix)
  if(!bins.has(c))bins.set(c,[])
  bins.get(c).push(g)
 }
 function bead(x,y,z,r,c,h=r){
  add(new T.SphereGeometry(1,12,8).scale(r,h,r).translate(x,y,z),c)
 }
 function thread(points,r){
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(6,points.length),r,5,false),gold)
 }
 function petal(angle,l,w,z,col){
  const c=Math.cos(angle),s=Math.sin(angle),verts=[],idx=[],edge=[]
  function at(t,u){
   const x=l*t,y=u*w*Math.sin(t*Math.PI)**.77
   return V(x*c-y*s,x*s+y*c,z-l*(.21*t*t+.13*u*u*Math.sin(t*Math.PI)))
  }
  for(let i=0;i<=10;i++){
   edge.push(at(i/10,-1))
   for(let j=0;j<=4;j++){
    const n=i*5+j
    verts.push(...at(i/10,j/2-1).toArray())
    if(i&&j)idx.push(n-6,n-1,n,n-6,n,n-5)
   }
  }
  for(let i=9;i>=0;i--)edge.push(at(i/10,1))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setIndex(idx);g.computeVertexNormals()
  add(g,col)
  thread(edge,.83)
  thread([at(.08,0),at(.32,0),at(.68,0)],.65)
 }
 for(const {x,y,z,dx,dy,r,h} of anchors){
  if(!isFinite(z))continue
  const side=x<720?1:-1
  matrix=new T.Matrix4().makeRotationY(r?(x-720)*.00135:0).scale(V(k,k,k))
  matrix.setPosition((720-x)*k,.75+(450-y)*k,z)
  thread([V(-dx,-dy,4),V(0,0,-3),V(0,0,-12)],2.7)
  if(r){
   const a=Math.abs(720-x)<30?Math.PI/2:side>0?.46:2.68
   if(r>26)petal(a+.58*side,r*1.25,r*.19,-4,jade)
   for(let i=0;i<6;i++)petal(a+i*Math.PI/3,r,r*.31,-8,bloom)
   if(r>30)for(let i=0;i<5;i++)petal(a+.5+i*Math.PI*.4,r*.63,r*.205,-14,bloom)
   for(let i=0;i<7;i++)bead(.27*r*Math.cos(i*.898),.27*r*Math.sin(i*.898),-19,r*.068,gold)
   bead(0,0,-20,r*.225,index===2?jade:pearl)
  }else{
   for(let j=0;j<2;j++){
    const l=j?h*.61:h,X=j?side*16:0
    thread([V(0,0,-10),V(X,-l*.39,-14),V(X,-l,-15)],j?.69:.94)
    for(let n=2;n<=5;n++)bead(X,-l*n/5,-15,n===5?4:2.35,n%2?gold:pearl)
    bead(X,-l-9,-15,j?4:6,j?pearl:index===1?pearl:jade,j?6:10)
   }
   bead(0,0,-12,6,pearl)
  }
 }
 if(fit){
  matrix=new T.Matrix4().makeScale(k,k,k)
  matrix.setPosition(0,.75,0)
  const tg=Math.PI*2,lacquer=index===1?0xa32e28:0x256d6c
  const honey=0xd89747
  // Smooth over the tiny embossing left in the source while retaining the
  // shape of the neck and the changing slope of the forehead.
  function at(x,y,h=2){
   const z=fit.surface(x,y)
   const patch=[fit.surface(x-2,y),fit.surface(x+2,y),fit.surface(x,y-2),fit.surface(x,y+2)]
   return V(x,450-y,Math.min(z,(patch.reduce((a,b)=>a+b,0)+4*z)/8)-h)
  }
  function dot(x,y,r,c,h=r*.61,t=r){
   const p=at(x,y,h)
   bead(p.x,p.y,p.z,r,c,t)
  }
  function line(a,b,y,r,h=1.7,steps=39){
   thread(Array.from({length:steps},(_,i)=>{
    const x=a+(b-a)*i/(steps-1)
    return at(x,y(x),h)
   }),r)
  }
  function bezel(x,y,r,dy,c,lift=1.3){
   const base=at(x,y,lift)
   // Ellipsoidal backing, inset nacre and a continuous round gold rim.
   add(new T.SphereGeometry(1,20,12).scale(r+1,dy+1,3.1).translate(base.x,base.y,base.z),honey)
   add(new T.SphereGeometry(1,24,16).scale(r*.89,dy*.89,3.65).translate(base.x,base.y,base.z-2),c)
   const ring=Array.from({length:41},(_,i)=>V(x+r*.96*Math.cos(i*tg/40),450-y+dy*.96*Math.sin(i*tg/40),base.z-2.1))
   thread(ring,1.04)
   for(let j=0;j<4;j++)bead(x+r*.82*Math.cos(j*tg/4),450-y+dy*.82*Math.sin(j*tg/4),base.z-3.3,1.37,gold)
  }
  function leaf(x,y,a,l,w,colour){
   const p=at(x,y,3.7)
   const g=new T.SphereGeometry(1,16,10).scale(w,l,1.9).rotateZ(-a)
   add(g.translate(p.x,p.y,p.z),colour)
   const outline=[]
   for(let j=0;j<=24;j++){
    const t=j*tg/24,u=Math.cos(t)*w,v=Math.sin(t)*l
    outline.push(V(x+u*Math.cos(a)+v*Math.sin(a),450-y-u*Math.sin(a)+v*Math.cos(a),p.z-.6))
   }
   thread(outline,.83)
  }
  if(index===1){
   // Tang Li's head chain follows the existing crescent at the hair part.
   const stem=Array.from({length:36},(_,i)=>at(-2.6,288+5*i,1.41))
   thread(stem,1.43)
   for(let j=0;j<11;j++)dot(-2.6,291+j*8.25,j%2===0?3.22:2.25,j%2===0?pearl:gold)
   for(const side of [-1,1]){
    leaf(side*21-1.8,345,side*1.53,14,4.98,pearl)
    dot(side*29-1.8,345,2.8,gold,5.15)
    const x=side*15-2.3
    leaf(x,401,side*.92,14,6.23,pearl)
    leaf(side*7.4-2.3,392,side*.34,12,4.48,pearl)
    dot(side*26.2-2.3,407,3.09,gold)
    dot(x,417,2.34,pearl)
   }
   bezel(-2.3,406,7.16,9.72,lacquer)
   for(let j=0;j<4;j++)dot(-2,421+5.1*j,j%2?2.32:3.31,j%2?pearl:gold)
   bezel(-2,441,5.64,7.78,pearl)
   dot(-2,453,2.88,gold)
   bezel(-2,464,6.36,9.62,pearl)
  }else{
   // Su Heng's upward collar and lower V are traced separately. Short
   // soldered stems link each opposing pair of husks to its backing.
   const neck=x=>738-.70*Math.sqrt(x*x+17)
   const edge=x=>803-.78*Math.sqrt(x*x+49)
   for(const [fn,r,h] of [[neck,1.56,1.6],[x=>neck(x)+6,1.04,1.45],[edge,1.59,1.72],[x=>edge(x)-5.2,.91,1.61]]){
    line(-88,88,fn,r,h,65)
   }
   for(const a of [-1,1]){
    for(let i=0;i<10;i++){
     const x=(6.3+8.79*i)*a
     dot(x,neck(x)+2.65,2.12,i%2?gold:pearl,2.41)
     dot(x,edge(x)-2.4,1.89,i%2?pearl:gold,2.42)
    }
    // Fold the running edges back under the original collar. Offset the
    // outermost points toward the temple so the end stud sits on the side.
    for(const [fn,sign] of [[neck,1],[edge,-1]]){
     const x=a*87,y=fn(x)+2.8*sign
     const top=at(x-1*a,y-3,2),bottom=at(x-1*a,y+3,2)
     const end=at(x+a*2,y,1.3),back=at(x+a*2,y,-2.5)
     thread([top,end,bottom],1.53)
     thread([end,at(x+a*2,y,-.4),back],1.8)
     dot(x,y,3.11,honey,2.1)
     dot(x,y,1.86,pearl,4.2)
    }
    for(let i=0;i<3;i++){
     const x=(29+24*i)*a,y=(edge(x)+neck(x))*.5
     line(x-11,x+11,t=>y-a*(t-x)*.68,1.31,2.5,13)
     leaf(x-3*a,y-7.35,.37*a,8.3,3.83,pearl)
     leaf(x+3*a,y+7.35,.37*a,8.3,3.83,honey)
     dot(x,y,3.63,gold,3.14)
    }
    const b=Array.from({length:21},(_,i)=>at(a*(6+Math.sin(Math.PI*i/20)*13),785+i*1.91,2.5))
    thread(b,1.09)
    dot(a*12,806,2.41,pearl)
   }
   for(let j=0;j<6;j++){
    const a=j*tg/6
    leaf(13*Math.sin(a),771-14*Math.cos(a),a,9.6,4.91,j%3?pearl:honey)
   }
   dot(0,771,8.3,honey,2.17)
   bezel(0,771,8.09,10.75,lacquer,6.92)
   dot(0,798,4.64,pearl,3.4)
   thread(Array.from({length:16},(_,i)=>at(0,797+3*i,2.23)),1.24)
   for(let i=0;i<4;i++)dot(0,805+5.75*i,2.73,i%2?pearl:gold,2.58)
   bezel(0,837,6.41,10.36,lacquer)
   dot(0,852,3.7,pearl,2.16,5.69)
  }
 }
 for(const [c,list] of bins){
  const g=mergeGeometries(list)
  if(!g.attributes.position.array.every(Number.isFinite))continue
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness:c===gold?.73:.16,roughness:c===pearl?.21:.32,side:T.DoubleSide}))
  m.userData.orig=m.material;m.receiveShadow=true
  out.add(m)
 }
 if(!obj.isMesh){const glints=pinLight(anchors,k);glints.name='金线流光';out.add(glints)}
 addWisps(obj,index,out)
 return out
}
