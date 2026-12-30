import {trimStatic} from './frustum-ranges.js'
import {valleyVertex,valleyFragment,crownsVertex,crownsFragment} from './valley-light.js'
import * as T from 'three'
import {rng} from './sky.js'
// The river is the origin of the cross sections. Its bank vertices are
// shared with the meadow so the shore remains continuous around each bend.
const {sin,cos,abs,pow,max,min,exp,floor}=Math, smooth=T.MathUtils.smoothstep
const random=(x,y)=>{let h=(Math.imul(x,1731239131)^Math.imul(y,1413314127))|0; h=Math.imul(h^(h>>>15),82437491);return ((h^(h>>>12))>>>0)/4294967296}
function n(x,y){
 const a=floor(x),b=floor(y),u=smooth(x-a,0,1),v=smooth(y-b,0,1)
 return (random(a,b)*(1-u)+random(a+1,b)*u)*(1-v)+(random(a,b+1)*(1-u)+random(a+1,b+1)*u)*v
}
const centre=z=>-559+sin(.007*z+.2)*73+sin(.015*z)*29+sin(.002*z+2)*77
const width=z=>18+7*sin(z*.016)+7*n(z*.007,12)
const sheet=z=>68+49*smooth(z,300,900)+8*smooth(z,900,2100)
const field=(x,z)=>smooth(z,89,282)*(1-smooth(abs(x+552),804,1450))
function height(x,z){
 const u=x-centre(z),d=abs(u),w=width(z)
 const bend=n(.004*x,.004*z)*119
 const at=d-bend
 const ground=sheet(z)
 let h=ground+smooth(d,w,w+8)*1.75+smooth(d,30,200)*(5+11*n(.019*x,.01*z))
 const knoll=n(.0046*x,.0041*z)
 const ridge=.52*knoll+.23*n(.011*x,.009*z)+.145*n(.027*x,.024*z)+.068*n(.065*x,.057*z)+.028*n(.12*x,.14*z)
 const hill=98+173*n(.0022*x-11,.003*z)+120*smooth(z,1830,3940)
 h+=smooth(at,66,335)*pow(max(0,ridge-.12),1.28)*hill*1.66
 h+=smooth(at,143,241)*10*abs(sin(ridge*14))
 // Broken buttresses under the outward-curving feet of the inhabited arch.
 const r=abs(x+580)
 const base=exp(-(((z-309)/106)**2))*smooth(r,208,344)*(1-smooth(r,593,748))
 h=max(h,(224+58*n(x*.017,z*.013)+18*n(x*.053,z*.03)+9*n(x*.14,z*.085)+82*exp(-(((r-323)/54)**2)))*base)
 return h
}
export function valley(scene,noise,ground){
 const R=rng(34289),v=[],rgb=[],index=[],uv=[],section=[]
 const point=(x,y,z,c,k=1,tag=0)=>{v.push(x,y,z);rgb.push(c.r*k,c.g*k,c.b*k);uv.push(tag,k);section.push(0,0,0);return v.length/3-1}
 const C=x=>new T.Color(x)
 const quad=(a,b,c,d)=>index.push(a,b,c,a,c,d)
 const deep=C(0x315048),fern=C(0x64824c),fieldCol=C(0x9b9b5c),cap=C(0x898777)
 const xs=[]
 for(let i=-119;i<=119;i++)xs.push(i)
 const rows=[],hz=(x,z)=>{let w=field(x,z);return w===1?height(x,z):height(x,z)*w+(ground(x,z)-6)*(1-w)}
 function pos(z,t){
  let a=abs(t),d=a<=2?width(z)*a/2:width(z)+(a-2)*5.32+(a-2)**2*.054
  return centre(z)+(t<0?-d:d)
 }
 for(let z=88;z<4270;z+=z<1230?6:z<2490?12:21){
   const row=[]
   for(const t of xs){
    let x=pos(z,t),y=hz(x,z),h=y-sheet(z)
    let color=deep.clone().lerp(fern,n(x*.032,z*.024)*.76).lerp(fieldCol,(1.-smooth(h,3,36))*(.62+.28*n(x*.016,z*.023)))
    color.lerp(cap,smooth(h,73,143)*smooth(n(x*.022,z*.02),.44,.77))
    const terrace=.73+.27*n(x*.093,z*.074)+.23*n(x*.019,z*.035)
    row.push(point(x,y,z,color,terrace,0))
    section[section.length-3]=x-centre(z)
    section[section.length-2]=width(z)
    section[section.length-1]=h
    const a=row.at(-1)
    if(t>-119&&rows.length)quad(a-240,a-1,a,a-239)
   }
   rows.push(row)
 }
 // A local contact map grounds thousands of crowns, eaves and bridge
 // abutments without extending the player's shadow map over kilometres.
 const atlas=new Uint8Array(1024*2048*4)
 function stamp(x,z,r,channel,power){
   const a=(x+1328)/1.5-.5,b=(z-90)/1.5-.5,w=r/1.5,s=1/(w*w)
   const x0=max(1,Math.ceil(a-w)),x1=min(1022,floor(a+w))
   for(let j=max(1,Math.ceil(b-w));j<=min(2046,b+w);j++){
     const v0=1.-(b-j)*(b-j)*s
     for(let i=x0;i<=x1;i++){
       const k=4*(i+j*1024)+channel
       const v=v0-(i-a)*(i-a)*s
       if(v>0.)atlas[k]=max(atlas[k],min(255,v*power*255))
     }
   }
 }
 const undergrowth=new T.DataTexture(atlas,1024,2048)
 undergrowth.generateMipmaps=true;undergrowth.minFilter=T.LinearMipmapLinearFilter;undergrowth.magFilter=T.LinearFilter;undergrowth.needsUpdate=true
 // All the populated banks lie beyond the playable boundary z = 835.
 // House foundations sit uphill from the towpath. Each building is drawn
 // in the same reach batch as the terrain and has a backed, swept tile roof.
 const village=rng(92577)
 const P=(x,y,z,c,face=5,light=1)=>point(x,y,z,c,light,face)
 const wood=C(0x70372a), tile=C(0x31414b), edge=C(0xbba581),stone=C(0xb0a58e),pane=C(0xd4a055)
 function cottage(x,z,scale,turn,tall=false){
  const y=hz(x,z)-.32,dx=(3.05+village()*1.58)*scale,dz=dx*.71
  const sn=sin(turn),cs=cos(turn)
  const plaster=C(village()<.26?0xcd956d:0xe4d3aa),roof=village()<.17?C(0x7d4b38):tile
  const corner=(u,v,w,c,tag,k)=>P(x+cs*dx*u+dz*sn*w,y+v*scale,z-sn*dx*u+cs*dz*w,c,tag,k)
  const ring=(w,h,d,c,tag,k)=>[corner(-w,h,d,c,tag,k),corner(w,h,d,c,tag,k),corner(w,h,-d,c,tag,k),corner(-w,h,-d,c,tag,k)]
  const walls=(a,b)=>{for(let j=0;j<4;j++)quad(a[j],a[(j+1)%4],b[(j+1)%4],b[j])}
  const height=(tall?6.4:3.4)+village()*1.47
  walls(ring(1,-3,1,plaster,2,.39),ring(1,height,1,plaster,2,.96))
  const light=village()<.68
  if(light){
    for(const j of [-1,1]){
      quad(corner(-.63,.86,j*1.02,pane,4,.84),corner(.54,.86,j*1.02,pane,4,.84),
           corner(.54,2.12,j*1.02,pane,4,.84),corner(-.63,2.12,j*1.02,pane,4,.84))
    }
    stamp(x,z,14,1,.76)
  }
  stamp(x,z,dx*2.02,0,1.08);stamp(x,z,dx*2.63,2,.49)
  const roofAt=(e,w)=>{
    walls(ring(1.27*w,e-.39,1.32*w,wood,2,.68),ring(1.27*w,e,1.32*w,wood,2,.95))
    const lip=ring(1.27*w,e,1.32*w,roof,3,.93),mid=ring(1.01*w,e+.46,1.01*w,roof,3,.87)
    walls(lip,mid)
    const a=corner(-.76*w,e+2.81*w,0,roof,3,1.39),b=corner(.76*w,e+2.81*w,0,roof,3,1.39)
    quad(mid[0],mid[1],b,a);quad(a,b,mid[2],mid[3]);index.push(mid[0],a,mid[3],b,mid[1],mid[2])
    quad(corner(-1.02*w,e+3.*w,.094,edge,3,1.),corner(1.02*w,e+3.*w,.094,edge,3,1.),
      corner(1.02*w,e+3.*w,-.094,edge,3,.84),corner(-1.02*w,e+3.*w,-.094,edge,3,.84))
  }
  roofAt(height,1.)
  if(tall)roofAt(height*.52,1.17)
 }
 // Stagger the lanes, align courtyards to the bends, and leave gaps for trees.
 for(const [z0,side,N] of [[940,-1,43],[1155,1,72],[1398,-1,37],[2004,1,25],[2720,-1,23],[912,1,26]]){
   for(let j=0;j<N;j++){
     let row=floor(j/11),z=z0+(j%11-5)*13.1+village()*3+4*sin(row*1.2)
     let x=centre(z)+side*(width(z)+26+row*17+village()*4+3*sin(z*.076))
     if(village()<.16)continue
     const a=.47*Math.atan((centre(z+5)-centre(z-5))*.1)+.16*(village()-.5)
     cottage(x,z,.91+village()*.41,a,village()<.175)
   }
 }
 // Single-span bridges outside the flight limits, with stone vaults,
 // red balustrades and a roofed gate at one end.
 for(const z of [941,1196,2056]){
   const x=centre(z),r=width(z)+14,y=sheet(z),span=32,railing=C(0x953921)
   let last
   for(let i=0;i<=span;i++){
     const t=2*i/span-1,xx=x+t*r,h=y+3.23+5.6*(1.-t*t)
     const vault=y-1.+7.6*Math.sqrt(max(0,1.-t*t*1.66))
     const next=[]
     for(const dir of [-1,1]){
       const side=z+dir*2.3
       next.push(P(xx,vault,side,stone,5,.53),P(xx,h,side,stone),P(xx,h+1.12,side,railing,5,1.23))
     }
     if(last){
       for(const j of [0,3]){quad(last[j],next[j],next[j+1],last[j+1]);quad(last[j+1],next[j+1],next[j+2],last[j+2])}
       quad(last[1],next[1],next[4],last[4])
     }
     stamp(xx,z,4.,0,.711);last=next
   }
   cottage(x+r+6.,z,1.36,.0,true)
 }
 const treeTints=[0x425732,0x283f31,0x364d36,0x47572b,0x5e703b,0x33422f].map(C)
 // Cluster small crowns along contour lines. Normals describe the curved
 // canopy rather than the billboards used to sample its silhouette.
 const flora=[],shades=[],sizes=[]
 for(let j=0;j<35800;j++){
   let z=216+R()**1.51*1970,x=centre(z)+(R()-.5)*1394
   if(abs(x-centre(z))<width(z)+18||field(x,z)<.7)continue
   let y=hz(x,z)
   if(y-sheet(z)<16&&n(.025*x,.022*z)<.83)continue
   const c=treeTints[floor(R()*6)],r=1.72+R()*2.49
   const high=smooth(y,88,242),lum=(1.04+.40*n(x*.03,z*.03)+R()*.19)*(.94+.16*high)
   const slope=(y-hz(x+17,z-10))*.05
   stamp(x,z,r*1.71,0,.97)
   for(let k=0;k<2;k++){
    let px=x+k*(R()-.5)*r*2,pz=z+k*(R()-.5)*r*2,py=hz(px,pz)
    flora.push(px,py+.42*r,pz);sizes.push(r*(1.3+.31*k),R(),slope)
    shades.push(c.r*lum,c.g*lum,c.b*lum)
   }
 }
 // The tree-line bends around the hamlets. Nearer than the last playable
 // bank these are low willow and reed clusters with no solid trunks.
 const fringe=rng(198914)
 for(let i=0;i<4550;i++){
   const z=265+fringe()*1620,side=fringe()<.5?-1:1
   const w=width(z),bank=fringe()<.56?3.+fringe()**1.5*7.5:fringe()*173+17
   const x=centre(z)+side*(w+bank)
   const j=4*(Math.floor((x+1328)/1.5)+1024*Math.floor((z-90)/1.5))
   if(atlas[j+2]>42||n(.021*x+12,.028*z)<(bank>14?.696:.47)||atlas[j]>200)continue
   const py=hz(x,z)
   if(py-sheet(z)>23)continue
   const size=bank<10?(1+fringe()**2*2.83):2.62+fringe()*2.16
   const c=treeTints[floor(fringe()*6)]
   stamp(x,z,size*1.93,0,.93)
   for(let j=0;j<3;j++){
     let px=x+(fringe()-.5)*size*1.5,pz=z+(fringe()-.5)*size*2.
     const r=size*(.57+.53*fringe())
     flora.push(px,hz(px,pz)+r*.54,pz);sizes.push(r,fringe(),.2+fringe()*.46)
     const lum=1.04+.75*fringe()
     shades.push(c.r*lum,c.g*lum,c.b*lum)
   }
 }
 const g=new T.BufferGeometry()
 for(const [k,a,size] of [['position',v,3],['color',rgb,3],['uv',uv,2],['section',section,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,size))
 g.setIndex(index);g.computeVertexNormals()
 const u={northSpan:{value:new T.Vector2(1,-1)},uDusk:{value:0},uFrost:{value:0},uStorm:{value:0},undergrowth:{value:undergrowth},uDay:{value:1},uPhase:{value:0},uKey:{value:new T.Vector3()},uInk:{value:new T.Color()},noiseTex:{value:noise}}
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexColors:true,
  vertexShader:valleyVertex,fragmentShader:valleyFragment})
 const crown=new T.InstancedBufferGeometry()
 const square=new T.PlaneGeometry(2,2)
 crown.setAttribute('position',square.attributes.position);crown.setIndex(square.index)
 for(const [label,out] of [['centre',flora],['tint',shades],['dimensions',sizes]])crown.setAttribute(label,new T.InstancedBufferAttribute(new Float32Array(out),3))
 crown.instanceCount=flora.length/3
 const brush=new T.ShaderMaterial({uniforms:u,vertexShader:crownsVertex,fragmentShader:crownsFragment})
 const canopies=new T.Mesh(crown,brush);canopies.name='回天廊 · 远岚树冠';canopies.frustumCulled=false;scene.add(canopies)
 // One shared vertex buffer. Divide only indices by river reach so the
 // main, portrait and reflected cameras cull independently. Normals and
 // the triangles along the banks stay identical across every boundary.
 const obj=new T.Group();scene.add(obj);obj.name='回天廊 · 曲水和稻田'
 const cells=new Map()
 for(let i=0;i<index.length;i+=3){
   const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
   const x=(v[a]+v[b]+v[c])/3,z=(v[a+2]+v[b+2]+v[c+2])/3
   const id=(x< -930?0:x< -240?1:2)+3*(z<570?0:z<1130?1:z<1950?2:3)
   if(!cells.has(id))cells.set(id,[])
   cells.get(id).push(index[i],index[i+1],index[i+2])
 }
 const corner=new T.Vector3()
 for(const part of cells.values()){
   const piece=new T.BufferGeometry(),bounds=new T.Box3()
   for(const [k,a] of Object.entries(g.attributes))piece.setAttribute(k,a)
   for(const ix of part)bounds.expandByPoint(corner.fromBufferAttribute(g.attributes.position,ix))
   piece.setIndex(part)
   piece.boundingBox=bounds;piece.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
   const m=new T.Mesh(piece,mat);m.matrixAutoUpdate=false;trimStatic(m);obj.add(m)
 }
 return {height(x,z){
  if(z<=88||z>4010||abs(x+552)>1420)return -1
  const i=floor((z-88)/6),a=rows[i],t=z-(88+6*i)
  if(i>=189)return hz(x,z)
  let lo=0,hi=238
  while(hi-lo>1){const mid=(lo+hi)>>1;let k=mid*3
    if(T.MathUtils.lerp(v[a[mid]*3],v[rows[i+1][mid]*3],t/6)<x)lo=mid;else hi=mid}
  const p=a[lo]*3,q=rows[i+1][lo]*3,top=t/6
  const dx=x-v[p]-(v[q]-v[p])*top,s=dx/Math.max(.001,v[p+3]-v[p])
  if(s<0||s>1.04)return hz(x,z)
  return s>top?v[p+1]*(1-s)+v[p+4]*(s-top)+v[q+4]*top:v[p+1]*(1-top)+v[q+1]*(top-s)+v[q+4]*s
 },update(s){
  obj.visible=s.pos.x<420&&s.pos.z> -650;canopies.visible=obj.visible&&(s.pos.x< -193||s.pos.z>150)
  u.uDusk.value=s.gold||0;u.uStorm.value=s.overcast||0;u.uFrost.value=s.snow||0
  u.uDay.value=.075+.925*(1-s.night)*(1-.68*s.overcast)
  if(s.horizon)u.uInk.value.copy(s.horizon);if(s.lightDir)u.uKey.value.copy(s.lightDir);u.uPhase.value=s.t
 }}
}
