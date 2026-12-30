import * as T from 'three'

// Study coordinates in millimetres, relative to C01's measured eye plane.
// The two halves of the original pin are curved differently. Each sleeve
// follows its own axis, disappearing into the tied hair behind the crown.
const rails=[
 [[20,92,158],[28,88,160.3],[36,84.8,162],[43,81.2,163.6],[50,78.05,164.5],[57,75.56,165.6],[65,73.8,167.7],[72,72.97,170.1],[78,72.52,173.3],[84,72.69,178.03],[90,72.88,183.37],[94.55,72.79,188.47],[96,72.79,190.5]],
 [[20,92,158],[28,88,160.3],[36,85.6,161.9],[43,81.8,163.2],[50,78.8,164.31],[57,76.18,165.1],[65,74.08,167.11],[72,73.1,169],[78,72.73,172],[84,72.51,176.33],[90,72.81,181.28],[96.21,72.78,188.52],[98,72.79,190.6]]
]
const V=T.Vector3,{cos,sin,PI}=Math
const silver=0xb6bec2,light=0xe5e6de,deep=0x626e7b,ink=0x474f60,moon=0xb5d6cf
const xyz=(x,y,z)=>new V(x,y,z)
const sky=new V(0,1,0)
const both=[1,-1]

// Use a single indexed draw for all the metal, and one for the jade.
function batch(name,material){
 const p=[],rgb=[],faces=[],parts=[]
 function point(v,col){
  p.push(v.x*.001,.7808+v.y*.001,-.092+v.z*.001)
  rgb.push(col.r,col.g,col.b)
 }
 function add(geometry,pigment){
  const offset=p.length/3,pos=geometry.attributes.position,v=new V(),c=new T.Color(pigment)
  for(let i=0;i<pos.count;i++)point(v.fromBufferAttribute(pos,i),c)
  for(const id of geometry.index.array)faces.push(offset+id)
  geometry.dispose()
 }
 function line(points,r,c,n=9){
  const spline=new T.CatmullRomCurve3(points.map(t=>new V(...t)))
  add(new T.TubeGeometry(spline,n,r,6,false),c)
 }
 function cabochon(x,y,z,a,b,h,c,n=10){
  add(new T.SphereGeometry(1,n,Math.ceil(n*.7)).scale(a,b,h).rotateX(-.308).translate(x,y,z),c)
 }
 function rings(rows,segments,station,reverse=false){
  const offset=p.length/3
  for(let j=0;j<rows;j++){
   const place=station(j)
   for(let k=0;k<segments;k++){
    const theta=k*2*PI/segments
    const [v,c]=place(theta)
    point(v,c)
    if(!j)continue
    const a=offset+(j-1)*segments+k,b=offset+(j-1)*segments+(k+1)%segments
    if(reverse)faces.push(a,a+segments,b,b,a+segments,b+segments)
    else faces.push(a,b,a+segments,b,b+segments,a+segments)
   }
  }
  parts.push({offset,rows,segments})
 }
 function finish(out){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(faces);g.computeVertexNormals()
  g.userData.profiles=parts
  const m=new T.Mesh(g,material)
  m.name=name;m.userData.orig=material;m.receiveShadow=true
  out.add(m)
 }
 return {rings,line,cabochon,finish}
}

function arm(metal,jade,side){
 const points=rails[+(side<0)].map(([x,y,z])=>xyz(x*side,y,z))
 const path=new T.CatmullRomCurve3(points)
 const frame=t=>{
  const p=path.getPointAt(t),w=path.getTangentAt(t),u=new V().crossVectors(sky,w).normalize()
  const v=new V().crossVectors(w,u).normalize()
  return {p,w,u,v}
 }
 // A soft oval cross section covers the flattened black terminal.
 // The double collars are turned into the sleeve, not floating hoops.
 const profile=[
  [0,4.25,4.23,deep],[.11,4.22,4.23,silver],[.22,4.22,4.2,silver],[.31,4.19,4.16,silver],
  [.39,4.17,4.16,silver],[.47,4.18,4.14,silver],[.54,4.16,4.14,silver],
  [.55,4.18,4.14,deep],[.557,4.54,4.52,light],[.567,4.55,4.53,silver],[.573,4.2,4.16,deep],
  [.58,4.2,4.16,ink],[.588,4.47,4.44,light],[.597,4.42,4.41,silver],[.606,4.19,4.13,deep],
  [.65,4.25,4.14,silver],[.704,4.43,4.14,silver],[.748,4.64,4.12,silver],
  [.797,4.91,4.12,silver],[.825,5.02,4.13,deep],[.837,5.31,4.43,light],
  [.846,5.32,4.45,silver],[.854,5.05,4.13,ink],[.862,5.05,4.13,deep],
  [.922,5.03,4.09,silver],[.948,4.99,4.03,ink],[.958,5.23,4.31,light],
  [.967,5.22,4.31,silver],[.978,4.94,4.04,deep],[.99,4.89,4.03,light],
  [1,4.68,3.93,silver],[1,3.57,2.94,deep],[1,.01,.01,ink]
 ]
 metal.rings(profile.length,16,j=>{
  const [t,a,b,shade]=profile[j],{p,u,v}=frame(t)
  const c=new T.Color(shade)
  return phi=>[p.clone().addScaledVector(u,a*cos(phi)).addScaledVector(v,b*sin(phi)),c]
 })
 const {p,w,u,v}=frame(1),stone=new T.Color(moon)
 const cap=[[-.44,3.45,2.93],[.26,3.66,2.92],[1.08,3.31,2.53],[1.77,2.45,1.83],[2.13,1.36,1.04],[2.29,.01,.01]]
 jade.rings(cap.length,14,j=>{
  const [d,a,b]=cap[j]
  return phi=>[p.clone().addScaledVector(w,d).addScaledVector(u,a*cos(phi)).addScaledVector(v,b*sin(phi)),stone]
 })
 // A cool inlaid band, protected by the two silver collars.
 jade.rings(4,16,j=>{
  const {p,u,v}=frame([.865,.873,.924,.933][j])
  const rim=j===0||j===3
  return phi=>[p.clone().addScaledVector(u,(rim?4.92:5.19)*cos(phi)).addScaledVector(v,(rim?4:4.24)*sin(phi)),stone]
 })
}

export function addReaderPin(obj,out){
 const metal=batch('执卷人 · 雕银簪套',new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.337,envMapIntensity:.96,emissive:0x969287,emissiveIntensity:.115}))
 const jade=batch('执卷人 · 青白玉',new T.MeshStandardMaterial({vertexColors:true,metalness:.049,roughness:.254,envMapIntensity:.81,emissive:0x91abaf,emissiveIntensity:.118}))
 for(const side of both)arm(metal,jade,side)
 // The old crown is a slightly raked oval plaque. Refit the face and its
 // edge, retaining the original base and the silhouette of the tied bun.
 const profile=[[8.3,8.4,4.3,deep],[9.92,9.87,3.05,silver],[10.02,9.82,.51,silver],
  [9.86,9.8,-.44,light],[9,8.83,-1.16,silver],[8.56,8.54,-1.24,deep],
  [8.11,8.02,-1.19,ink],[7.55,7.52,-1.59,light],[6.6,6.6,-1.7,silver],[5.97,6,-1.72,deep],[.01,.01,-1.68,ink]]
 metal.rings(profile.length,24,j=>{
  const [a,b,z,c]=profile[j],col=new T.Color(c)
  return phi=>[xyz(a*cos(phi),145.12+b*sin(phi),81.02+z-.31*b*sin(phi)),col]
 },true)
 jade.cabochon(0,145.3,79.4,6.33,6.13,3.18,moon,18)
 metal.cabochon(0,155.38,77.93,1.53,2.61,1.74,light)
 metal.cabochon(0,135.54,81.9,1.92,2.14,1.69,silver)
 for(const a of both){
  const wire=(arr,r,c,n)=>metal.line(arr.map(([x,y,z])=>[a*x,y,z]),r,c,n)
  // Twin leaves rising above the narrow curved base of the comb.
  wire([[1,134,83],[7,135,82],[13,138,82],[16,142,83],[15,146,83],[12,144,82],[10,141,82],[8,140,82]],.88,silver,16)
  wire([[4,134,83],[12,134.7,83],[19,136,84],[24,135,87],[26,132,94],[30,131,106],[34,129,120],[35,128,137]],1.37,silver,18)
  wire([[1,132,84],[9,132,84],[18,133,85],[21,133.6,86],[25,131,95],[30,129,108],[33,128,120],[35,128,137]],.59,light,16)
  for(const [x,y,z,r] of [[6,138,81.2,1.13],[8.8,145.2,79,.94],[6.1,151.7,76.81,1.06],[19,135.55,83.31,.99]]){
   metal.cabochon(x*a,y,z,r,r,r,light,8)
  }
 }
 metal.finish(out);jade.finish(out)
}
