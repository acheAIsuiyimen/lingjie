// Runtime collision surfaces, independent of renderer LOD and GPU state.
// Keep the actual walls, roof profiles, hard tree branches, rock faces and
// sculpted GLBs. Alpha leaves, water, glow and small decorative inlays are soft.
import {Matrix4, Vector3} from 'three'
const {abs,min,max,cos,sin,sqrt}=Math
const sections=[
 [[0,0,.345,0,1.83]],
 [[0,0,.7,0,4.45],[0,-2.02,.98,1.9,4.27],[0,2.05,.92,1.65,3.83],[-2.13,0,1.37,1.38,4.7],[2.13,0,1.37,1.38,4.7]],
 [[0,0,.94,0,2.48],[-1.24,0,.78,0,1.42],[1.24,0,.78,0,1.42],[0,1.76,.77,.03,1.39],[0,-1,.66,.06,1.34]],
 [[0,0,.5,0,2.59],[0,-.89,.5,.07,1.92],[0,1.02,.48,.16,1.64]],
 [[0,0,.61,0,3.07],[0,-.92,.92,.04,2.98],[0,.97,.55,.08,1.99]],
 [[0,0,.81,0,3.91],[0,-1.58,.92,.14,3.93],[0,-3.32,1.35,.11,4.04],[0,-4.71,.78,.23,3.49],[0,1.52,.86,.1,3.57],[0,3.21,1.02,.06,3.47],[0,5.18,1.1,.02,3.3],[0,6.74,.65,.08,2.98]]
]
// Clip the face against both cylinder caps, then test the remaining convex
// polygon in XZ. Includes edge-only contact and large triangles spanning a cap.
const X=new Float64Array(8),Z=new Float64Array(8)
function intersects(t,i,x,lo,z,hi,r){
 const a=t[i],b=t[i+1],c=t[i+2],d=t[i+3],e=t[i+4],f=t[i+5],g=t[i+6],h=t[i+7],j=t[i+8]
 if(min(b,e,h)>=hi||max(b,e,h)<=lo||min(a,d,g)>=x+r||max(a,d,g)<=x-r||min(c,f,j)>=z+r||max(c,f,j)<=z-r)return false
 let count=0
 for(let q=0;q<9;q+=3){
  const m=i+q,n=q===6?i:m+3,ay=t[m+1],by=t[n+1]
  if(ay<lo&&by<lo||ay>hi&&by>hi)continue
  const ax=t[m]-x,az=t[m+2]-z
  if(ay>=lo&&ay<=hi){X[count]=ax;Z[count++]=az}
  else{
   const u=((ay<lo?lo:hi)-ay)/(by-ay)
   X[count]=ax+u*(t[n]-t[m]);Z[count++]=az+u*(t[n+2]-t[m+2])
  }
  if(by<lo||by>hi){
   const u=((by<lo?lo:hi)-ay)/(by-ay)
   X[count]=ax+u*(t[n]-t[m]);Z[count++]=az+u*(t[n+2]-t[m+2])
  }
 }
 let plus=false,minus=false
 for(let m=0,n=count-1;m<count;n=m++){
  const ax=X[n],az=Z[n],dx=X[m]-ax,dz=Z[m]-az
  const v=dx*dx+dz*dz
  if(v<1e-16)continue
  const u=max(0,min(1,-(ax*dx+az*dz)/v))
  if((ax+u*dx)**2+(az+u*dz)**2<r*r)return true
  const side=ax*dz-az*dx
  if(side>1e-12)plus=true
  if(side< -1e-12)minus=true
 }
 return plus!==minus
}

// One compact BVH per immutable batch. Triangles are partitioned in place
// along the longest axis. Tiny surface ornament does not affect traversal.
function hierarchy(t,from,to,depth=0){
 let x0=Infinity,y0=x0,z0=x0,x1=-x0,y1=x1,z1=x1
 for(let i=from;i<to;i+=3){
  const x=t[i],y=t[i+1],z=t[i+2]
  x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);z0=min(z0,z);z1=max(z1,z)
 }
 const node={x0,x1,y0,y1,z0,z1,from,to,left:null,right:null}
 if(to-from<=108||depth>30)return node
 const dx=x1-x0,dy=y1-y0,dz=z1-z0
 const axis=dx>=dy&&dx>=dz?0:dy>=dz?1:2
 const mid=(axis===0?x0+x1:axis===1?y0+y1:z0+z1)*1.5
 let cut=from
 for(let i=from;i<to;i+=9){
  const k=i+axis
  if(t[k]+t[k+3]+t[k+6]<mid){
   if(i!==cut)for(let j=0;j<9;j++){const a=t[cut+j];t[cut+j]=t[i+j];t[i+j]=a}
   cut+=9
  }
 }
 if(cut===from||cut===to)cut=from+Math.floor((to-from)/18)*9
 node.left=hierarchy(t,from,cut,depth+1);node.right=hierarchy(t,cut,to,depth+1)
 return node
}
function touches(b,t,x,y,z,r,hi){
 if(x+r<=b.x0||x-r>=b.x1||z+r<=b.z0||z-r>=b.z1||hi<=b.y0||y>=b.y1)return false
 if(b.left)return touches(b.left,t,x,y,z,r,hi)||touches(b.right,t,x,y,z,r,hi)
 for(let i=b.from;i<b.to;i+=9)if(intersects(t,i,x,y,z,hi,r))return true
 return false
}
function build(mesh,name,moving=false){
 const g=mesh.geometry,idx=g.index?.array,src=g.attributes.position
 const n=idx?.length||src.count,N=mesh.isInstancedMesh?mesh.count:1
 const flat=new Float32Array(n*3*N),m=new Matrix4(),instance=new Matrix4(),v=new Vector3()
 const fine=moving||name==='庐堂'||name.includes('浮花水台')||name.includes('画舫')||name.includes('丹楹')
 let cursor=0
 for(let k=0;k<N;k++){
  if(!moving)m.copy(mesh.matrixWorld)
  if(mesh.isInstancedMesh){mesh.getMatrixAt(k,instance);m.multiply(instance)}
  for(let i=0;i<n;i+=3){
   for(let q=0;q<3;q++){
    v.fromBufferAttribute(src,idx?idx[i+q]:i+q)
    if(!moving)v.applyMatrix4(m)
    v.toArray(flat,cursor+q*3)
   }
   const u=cursor
   const span=max(abs(flat[u]-flat[u+3]),abs(flat[u]-flat[u+6]),abs(flat[u+1]-flat[u+4]),abs(flat[u+1]-flat[u+7]),abs(flat[u+2]-flat[u+5]),abs(flat[u+2]-flat[u+8]))
   if(span<(fine?.075:.225)&&!moving&&name!=='抱月门 / 琉瓦')continue
   cursor+=9
  }
 }
 if(!cursor)return null
 const t=cursor<flat.length*.8?flat.slice(0,cursor):flat
 return {name,t,b:hierarchy(t,0,cursor),triangles:cursor/9,mesh:moving?mesh:null,inv:new Matrix4(),u:1,tilt:0}
}
function updateTransform(item){
 const m=item.mesh;m.updateWorldMatrix(true,false)
 const e=item.inv.copy(m.matrixWorld).invert().elements
 item.u=max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]))
 item.tilt=Math.hypot(e[4],e[6])
}
function localHit(item,x,y,z,r,hi){
 const e=item.inv.elements,h=(hi-y)*.5,mid=y+h
 const X=e[0]*x+e[4]*mid+e[8]*z+e[12],Y=e[1]*x+e[5]*mid+e[9]*z+e[13],Z=e[2]*x+e[6]*mid+e[10]*z+e[14]
 const H=h*item.u+r*item.tilt
 return touches(item.b,item.t,X,Y-H,Z,r*item.u+h*item.tilt,Y+H)
}
// Each physics step and camera sweep tests many cylinders with almost
// coincident centres. Project their neighbourhood into the same space as
// localHit. A world AABB of the mesh alone would miss the extra clearance
// of the local cylinder on tilted or non-uniformly scaled moving props.
const radius=24
function mayReach(item,x,y,z){
 const e=item.inv.elements,b=item.b
 // Horizontal radius <= 2, half-height <= 3, tilt <= u. The local
 // cylinder is enclosed in a cube of half-width 5*u (plus rounding slack).
 const pad=5.001*item.u+1e-7
 for(let i=0;i<3;i++){
  const c=e[i]*x+e[4+i]*y+e[8+i]*z+e[12+i]
  const d=radius*(abs(e[i])+abs(e[4+i])+abs(e[8+i]))+pad
  const lo=i===0?b.x0:i===1?b.y0:b.z0,hi=i===0?b.x1:i===1?b.y1:b.z1
  if(c+d<lo||c-d>hi)return false
 }
 return true
}
const geometryNames=/青虬|盘根廊|古林 · 枝| · 枝$|春树 \/ 枝|石径|汀岸与青砾|群峰|天堑|溪谷|山麓与汀岸|回天廊 \/ 玉阙/
const soft=/ \/ 灯$|流水|长虹|光晕|花瓣|旗|梨花$|长明|透叶|汀灯|山窗|纹样/
const clamp=(v,a,b)=>min(b,max(a,v))
const bridge=z=>9-7*(z/18)**2
export function createCollision(s,actors,arch,cabin,art){
 const scene=arch.group?.parent
 const batches=[],moving=[],seen=new Set(),stats={triangles:0,batches:0,queries:0}
 const candidates=[]
 let cx=Infinity,cy=Infinity,cz=Infinity
 const fixed=new WeakSet()
 let local=[],walls=[],lastX=Infinity,lastY=Infinity,lastZ=Infinity,gateModel=null
 const blocks=[...(arch.blocks||[]),...(cabin.blocks||[])].filter(b=>!(b.x1===-4&&b.x2===4&&abs(b.z1)<=18&&abs(b.z2)<=18))
 function add(mesh,name,animate=false){
  if(!animate&&fixed.has(mesh))return
  const item=build(mesh,name,animate)
  if(item){
   if(!animate){fixed.add(mesh);item.gateProxy=mesh.userData?.gateProxy}
   stats.triangles+=item.triangles;stats.batches++
   if(animate){moving.push(item);updateTransform(item)}else batches.push(item)
  }
 }
 function loadFixed(o){
  if(!o?.isMesh||!o.geometry?.attributes?.position||soft.test(o.name))return
  if(o.userData.windy){add(o,o.name,true);return}
  if(o.parent===arch.group||o.parent===cabin.group||geometryNames.test(o.name))add(o,o.name)
 }
 if(scene){scene.updateMatrixWorld(true);scene.traverse(loadFixed)}
 else for(const group of [arch.group,cabin.group])if(group){group.updateMatrixWorld(true);group.traverse(loadFixed)}
 function update(){
  if(arch.gateModel&&arch.gateModel!==gateModel){
   gateModel=arch.gateModel
   // The streamed roof replaces the procedural outline. Retire the
   // outline's triangles as well, or the old eaves become invisible walls.
   for(let i=batches.length-1;i>=0;i--)if(batches[i].gateProxy){
    stats.triangles-=batches[i].triangles;stats.batches--;batches.splice(i,1)
   }
   gateModel.updateWorldMatrix(true,true)
   gateModel.traverse(m=>{if(m.isMesh)add(m,'抱月门 / 琉瓦')})
   lastX=Infinity
  }
  if(art)for(const id in art.art){
   const group=art.art[id]
   if(!group||seen.has(id))continue
   group.traverse(m=>{if(m.isMesh)add(m,id,true)})
   seen.add(id)
  }
  for(const item of moving)updateTransform(item)
  cx=Infinity // Transforms can change even when the player is still.
 }
 update()
 let hit=''
 const point=new Vector3()
 // Rebuild the coarse shortlist only after crossing the 18 m margin.
 function shortlist(x,y,z){
  if(abs(x-lastX)>18||abs(y-lastY)>18||abs(z-lastZ)>18){
   lastX=x;lastY=y;lastZ=z;local.length=0;walls.length=0
   for(const b of blocks)if(x+28>b.x1&&x-28<b.x2&&z+28>b.z1&&z-28<b.z2&&y+28>b.y1&&y-28<b.y2)walls.push(b)
   for(const item of batches){
    const b=item.b
    if(x+28>b.x0&&x-28<b.x1&&z+28>b.z0&&z-28<b.z1&&y+28>b.y0&&y-28<b.y1)local.push(item)
   }
  }
 }
 function staticHit(x,y,z,r,hi,step=0){
  for(const item of local){
   const low=step&&(item.name==='照夜石径'||item.name==='山麓与汀岸')?y+step:y
   if(touches(item.b,item.t,x,low,z,r,hi))return item.name
  }
  if(!moving.length)return ''
  let list=moving
  const half=(hi-y)*.5,mid=y+half
  if(r>=0&&r<=2&&half>=0&&half<=3&&Number.isFinite(x+mid+z)){
   if(abs(x-cx)>radius||abs(mid-cy)>radius||abs(z-cz)>radius){
    cx=x;cy=mid;cz=z;candidates.length=0
    for(const item of moving)if(mayReach(item,x,mid,z))candidates.push(item)
   }
   list=candidates
  }
  for(const item of list)if(localHit(item,x,y,z,r,hi))return item.name
  return ''
 }
 function solid(x,y,z,r,hi,step=0){
  shortlist(x,y,z)
  if(x< -218&&arch.solidInterior?.(x,y,z,r,hi))return '天阙 / 一线开'
  for(const b of walls){
   if(x+r<=b.x1||x-r>=b.x2||z+r<=b.z1||z-r>=b.z2||hi<=b.y1||y>=b.y2)continue
   if((x-clamp(x,b.x1,b.x2))**2+(z-clamp(z,b.z1,b.z2))**2<r*r)return '墙体'
  }
  if(abs(x)<4.13+r&&abs(z)<18+r){
   const zmax=min(18,abs(z)+r)
   const deck=bridge(z)
   const under=8.35*sqrt(max(0,1-(zmax/18)**2))-1.045
   if(y<deck-.01&&hi>under)return '桥拱'
   if(abs(x)+r>3.735&&abs(x)-r<4.13&&hi>deck-.22&&y<deck+.853)return '红桥栏杆'
   const post=Math.round(z/3)*3
   if(abs(post)<=18&&(abs(x)-3.92)**2+(z-post)**2<(r+.2)**2&&
      hi>bridge(post)-.06&&y<bridge(post)+(post===0?.92:post%9?1.23:2.275))return '红桥灯柱'
  }
  if(!seen.has('A15')&&y<23.7&&hi>13.92&&abs(x)<3.4+r&&abs(z)<8.1+r){
   if((x/(3.4+r))**2+(z/(8.1+r))**2+(max(0,18.8-hi,y-18.8)/5.08)**2<1)return '巨鱼灯'
  }
  return staticHit(x,y,z,r,hi,step)
 }
 function person(other,x,y,z,r,hi,ignore){
  if(!other?.visible||other===ignore)return false
  const v=other.position,scale=other.scale?.y||1
  const reach=r+.392*scale
  return abs(v.x-x)<reach&&abs(v.z-z)<reach&&v.y<hi&&v.y+1.83*scale>y&&(v.x-x)**2+(v.z-z)**2<reach*reach
 }
 function occupied(x,y,z,r,hi,ignore=null){
  if(actors.people)for(const id in actors.people){
   if(person(actors.people[id],x,y,z,r,hi,ignore))return id
  }
  if(actors.crowd)for(const entry of actors.crowd){
   if(person(entry.root,x,y,z,r,hi,ignore))return entry.id||'行人'
  }
  return ''
 }
 function nearBody(other,px,py,pz,k,yaw=s.yaw,margin=0){
  if(!other?.visible)return false
  const u=cos(yaw),v=sin(yaw)
  for(const [l,t,r,b,h] of sections[k]){
   if(person(other,px+u*l+v*t,py+b,pz-v*l+u*t,r+margin,py+h))return true
  }
  return false
 }
 function bodyHit(x,y,z,k=s.mount||0,yaw=s.yaw,foot=.038,skipPeople=false){
  const u=cos(yaw),v=sin(yaw)
  // Only the stair faces on the marked path may meet a raised foot.
  // The handrail, trunks and stage props retain full vertical clearance.
  const stair=x>1221&&x<1254.5&&abs(z+32)<6&&!k&&foot>.03?.66-foot:0
  hit='';stats.queries++
  for(const [l,t,r,b,h] of sections[k]){
   const px=x+u*l+v*t,pz=z-v*l+u*t
   if(!skipPeople&&(hit=occupied(px,y+b,pz,r,y+h)))return true
   if((hit=solid(px,y+b+foot,pz,r,y+h,stair)))return true
  }
  return false
 }
 function insideActor(eye){
  const p=s.pos,u=cos(s.yaw),v=sin(s.yaw),dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z
  const lateral=u*dx-v*dz,longitudinal=v*dx+u*dz
  for(const [l,t,r,b,h] of sections[s.mount||0]){
   if(dy>b-.15&&dy<h+.15&&(lateral-l)**2+(longitudinal-t)**2<(r+.155)**2)return true
  }
  return false
 }
 function camera(x,y,z,r=.205,people=true){
  const bottom=y-r,top=y+r
  hit=solid(x,bottom,z,r,top)||(people&&occupied(x,bottom,z,r,top))
  return !!hit
 }
 function canStand(x,y,z,scale=1,ignore=null){
  const pos=s.pos
  const dummy={visible:true,position:point.set(x,y,z),scale:{y:scale}}
  return !nearBody(dummy,pos.x,pos.y,pos.z,s.mount||0,s.yaw)&&
     !occupied(x,y,z,.392*scale,y+1.83*scale,ignore)&&!solid(x,y+.165,z,.335*scale,y+1.83*scale)
 }
 return {update,bodyHit,nearBody,canStand,solid,occupied,camera,insideActor,stats,get last(){return hit}}
}
