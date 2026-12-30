import * as T from 'three'

// Cabinet projection in the normalized C04 bind space. Index just the front
// of the throat once. Use the actual triangles, including split UV seams.
const k=.42/900*1.8/1.881,top=.9+.75*1.8/1.881+450*k
function sampler(mesh){
 const g=mesh.geometry,p=g.attributes.position,idx=g.index?.array
 const bones=g.attributes.skinIndex,ws=g.attributes.skinWeight
 const head=mesh.skeleton.bones.findIndex(b=>b.name==='head')
 const grid=new Map(),cell=x=>Math.floor(x/5)
 function pt(i){
  let h=0
  for(let j=0;j<4;j++)if(bones.array[i*4+j]===head)h=ws.array[i*4+j]
  return [p.getX(i)/k,(top-p.getY(i))/k,p.getZ(i),h]
 }
 for(let i=0;i<(idx?.length??p.count);i+=3){
  const j=idx?idx[i]:i
  if(p.getZ(j)>-.04||Math.abs(p.getX(j))>.049||p.getY(j)>1.532||p.getY(j)<1.415)continue
  const [x,y,z,h]=pt(j),[u,v,d,f]=pt(idx?idx[i+1]:i+1),[a,b,c,e]=pt(idx?idx[i+2]:i+2)
  const det=(u-x)*(b-y)-(v-y)*(a-x)
  if(Math.abs(det)<1e-7)continue
  const tri=[x,y,z,h,(b-y)/det,(x-a)/det,(y-v)/det,(u-x)/det,d-z,c-z,f-h,e-h]
  for(let l=cell(Math.min(x,u,a));l<=cell(Math.max(x,u,a));l++)
   for(let r=cell(Math.min(y,v,b));r<=cell(Math.max(y,v,b));r++){
    const key=l+100*r
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(tri)
   }
 }
 return (x,y)=>{
  let z=0,w=0
  for(const q of grid.get(cell(x)+100*cell(y))||[]){
   const u=x-q[0],v=y-q[1],a=u*q[4]+v*q[5],b=u*q[6]+v*q[7]
   if(a< -1e-5||b< -1e-5||a+b>1.00001)continue
   const d=q[2]+a*q[8]+b*q[9]
   if(d<z){z=d;w=q[3]+a*q[10]+b*q[11]}
  }
  return [z,Math.max(0,Math.min(1,w))]
 }
}
export function addSuhengNeck(actor,skin,pins){
 const hit=sampler(skin),joints=skin.skeleton.bones
 const head=joints.findIndex(b=>b.name==='head'),spine=joints.findIndex(b=>b.name==='spine')
 if(head<0||spine<0)return
 const pos=[],rgb=[],ids=[],weights=[],faces=[]
 const honey=new T.Color(0xffc868),gold=new T.Color(0xffdc93),pearl=new T.Color(0xfff6dd)
 const jade=new T.Color(0x2baaa0),brocade=new T.Color(0xd1a879)
 let gap=false
 function vertex(x,y,h,color){
  const [z,w]=hit(x,y)
  if(z>-.03)gap=true
  pos.push(k*x,top-k*y,z-h*k)
  rgb.push(color.r,color.g,color.b)
  ids.push(spine,head,0,0);weights.push(1-w,w,0,0)
 }
 function patch(cols,rows,point){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const a=pos.length/3
   point(i/cols,j/rows)
   if(i&&j)faces.push(a-cols-2,a-cols-1,a,a-cols-2,a,a-1)
  }
 }
 // Shallow V with a pearl silk field and raised twin gold selvedges.
 const neckline=x=>736-.69*Math.hypot(5,x),edge=x=>805-.76*Math.hypot(7,x)
 patch(68,13,(u,v)=>{
  const x=162*u-81
  vertex(x,neckline(x)*(1-v)+edge(x)*v,2.5,brocade)
 })
 for(const [curve,shift,r] of [[neckline,0,2.4],[neckline,7,1],[edge,-7,1],[edge,0,2.4]]){
  patch(72,6,(u,v)=>{
   const x=162*u-81,a=(v-.5)*Math.PI
   vertex(x,curve(x)+shift+r*Math.sin(a),3.1+r*Math.cos(a),shift?honey:gold)
  })
 }
 function gem(x,y,rx,ry,angle,color,depth=4,lift=4,n=10){
  const c=Math.cos(angle),s=Math.sin(angle)
  patch(n,4,(u,v)=>{
   const a=u*Math.PI*2,b=v*Math.PI*.58,dx=rx*Math.cos(a)*Math.sin(b),dy=ry*Math.sin(a)*Math.sin(b)
   vertex(x+c*dx-s*dy,y+c*dy+s*dx,depth+lift*Math.cos(b),color)
  })
 }
 for(const sign of [-1,1]){
  for(let i=0;i<3;i++){
   const x=sign*(30+22*i),y=(neckline(x)+edge(x))*.5
   for(const a of [-1,1])gem(x+sign*a*3.2,y+a*9,4.1,9.2,-sign*.39,a<0?pearl:gold)
   gem(x,y,4.6,4.6,0,honey,5,5)
  }
  for(let i=0;i<7;i++){
   const x=sign*(10+i*11)
   gem(x,neckline(x)+3.3,2.2,2.2,0,pearl,5,2.2,6)
  }
 }
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3
  gem(-15*Math.sin(a),770+15*Math.cos(a),5.9,12,a,i%3?pearl:gold,4,5)
 }
 for(let i=0;i<5;i++)gem(0,801+6*i,3.1,3.6,0,i%2?gold:pearl,4,3,8)
 for(const [y,r] of [[770,9.6],[838,7.8]]){
  gem(0,y,r,r*1.4,0,gold,6.4,5.2,16)
  gem(0,y,r*.76,r*1.12,0,jade,10.3,5.8,16)
 }
 gem(0,854,3.3,5.6,0,pearl)
 if(gap)return
 const g=new T.BufferGeometry()
 g.setIndex(faces)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.33,side:T.DoubleSide})
 const m=new T.SkinnedMesh(g,mat)
 m.name='素衡 · 衔玉';m.receiveShadow=true
 m.bind(skin.skeleton,skin.bindMatrix)
 m.boundingSphere=new T.Sphere(new T.Vector3(0,1.46,-.095),.32)
 let enabled=true
 Object.defineProperty(m,'visible',{get:()=>enabled&&pins.visible,set:on=>{enabled=on},configurable:true})
 actor.group.add(m)
 const dispose=actor.dispose
 actor.dispose=()=>{m.removeFromParent();g.dispose();mat.dispose();dispose()}
 return m
}
