// Lightweight runtime skeletons: all bind coordinates are in metres in the
// unposed asset's frame. Skinning runs in both the lit and shadow vertex passes.
import * as T from 'three'
import {setPortraitSkin} from './portrait-skin.js'
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
export const smooth=(x,a,b)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
export const vec=(x,y,z)=>new T.Vector3(x,y,z)
export const TAU=2*Math.PI, both=[-1,1]
export const palette={gold:0xe7bd7e,dark:0x392931,ivory:0xece4d4,silver:0xcbd4d9,bronze:0x9e6442}
export const mix=(a,b,w)=>w<=0?a:w>=1?b:[a,1-w,b,w]
export class Rig{
  constructor(name){
    this.group=new T.Group();this.group.name=name
    this.joints=[];this.start=[];this.meshes=[]
    this.bone('base',0,0,0)
  }
  bone(name,x,y,z,parent){
    const b=new T.Bone(),p=vec(x,y,z),i=this.joints.length
    this.joints.push(b);this.start.push(p);b.name=name
    b.position.copy(p)
    if(parent!=null){this.joints[parent].add(b);b.position.sub(this.start[parent])}
    else this.group.add(b)
    return i
  }
  // Geometry is unique, textures remain owned by the loader.
  mesh(g,material,bind){
    const p=g.getAttribute('position'),n=p.count
    if(!g.userData.prebound){
    const ids=new Uint16Array(n*4),ws=new Float32Array(n*4)
    for(let i=0;i<n;i++){
      const w=typeof bind==='function'?bind(p.getX(i),p.getY(i),p.getZ(i),i):bind[i]
      if(typeof w==='number'){ids[i*4]=w;ws[i*4]=1}
      else for(let j=0;j<w.length;j+=2){ids[i*4+j/2]=w[j];ws[i*4+j/2]=w[j+1]}
    }
    g.setAttribute('skinIndex',new T.BufferAttribute(ids,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(ws,4))
    }
    g.computeBoundingSphere()
    const m=new T.SkinnedMesh(g,material)
    m.boundingSphere=g.boundingSphere.clone();m.boundingSphere.radius*=1.65
    m.castShadow=m.receiveShadow=true
    this.meshes.push(m);this.group.add(m);return m
  }
  skinPrograms(m){
    // Keep all four slots live for animated weights. Skip only zero-weight
    // texture reads, including in the separate directional shadow program.
    // The reader may already have this pass installed (idempotent).
    const materials=[m.material].flat()
    for(const mat of materials)if(mat.isMeshStandardMaterial)setPortraitSkin(mat)
    // Preserve the renderer's private depth variants for clipping, alpha
    // and displacement. Plain opaque meshes can share one depth per rig.
    if(materials.every(v=>!v.alphaTest&&!v.alphaMap&&!v.alphaToCoverage&&!v.displacementMap&&!v.clipShadows)){
      if(!this.depth){
        this.depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
        setPortraitSkin(this.depth)
      }
      m.customDepthMaterial=this.depth
    }
  }
  finish(){
    this.group.updateMatrixWorld(true)
    this.skeleton=new T.Skeleton(this.joints)
    for(const m of this.meshes){
      m.bind(this.skeleton,new T.Matrix4())
      this.skinPrograms(m)
    }
    return this
  }
  dispose(){
    this.skeleton.dispose()
    this.depth?.dispose()
    for(const m of this.meshes){m.geometry.dispose();for(const v of [m.material].flat())v.dispose()}
    this.group.removeFromParent()
  }
}
// Normalize incoming GLB transforms for envelope weighting without touching
// shared loader geometry or textures. Each material can retain its own UV set.
export function fromAsset(model){
  if(!model)return null
  const src=model.scene?.isObject3D?model.scene:model
  src.updateWorldMatrix(true,true)
  const box=new T.Box3(),parts=[]
  src.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    g.computeBoundingBox();box.union(g.boundingBox)
    if(!g.getAttribute('normal'))g.computeVertexNormals()
    const silk=m=>{const mat=m.clone();if(mat.roughness!=null)mat.roughness=Math.max(.42,mat.roughness);return mat}
    parts.push([g,Array.isArray(o.material)?o.material.map(silk):silk(o.material)])
  })
  if(!parts.length||box.isEmpty())return null
  const c=box.getCenter(vec()),sz=box.getSize(vec())
  for(const [g] of parts)g.translate(-c.x,-box.min.y,-c.z)
  return {parts,w:sz.x,h:sz.y,d:sz.z}
}
// A single indexed, vertex-tinted surface per actor for embroidered hems,
// tapered locks, stitched garment shells, props and simpler crowd bodies.
export class Form{
  constructor(){
    this.x=[];this.c=[];this.w=[];this.i=[];this.tmp=new T.Color();this.regions=[]
  }
  // CPU pose validation can sample real geometry by anatomical region.
  region(part){
    this.regions.push({part,vertex:this.w.length,index:this.i.length})
  }
  point(color,x,y,z,w,gain=1){
    const col=this.tmp.set(color)
    this.x.push(x,y,z);this.c.push(col.r*gain,col.g*gain,col.b*gain);this.w.push(w)
  }
  grid(n,m,fn,wrap=true,flip=false){
    const base=this.w.length,k=wrap?n:n+1
    for(let j=0;j<=m;j++){
      for(let i=0;i<k;i++){
        fn(i/n,j/m,i,j)
        if(i<n&&j<m){
          const a=base+j*k+i,b=a-i+((i+1)%k),c=a+k,d=b+k
          if(flip)this.i.push(a,c,b,b,c,d)
          else this.i.push(a,b,c,b,d,c)
        }
      }
    }
  }
  // Rows [y, radiusX, radiusZ, centerX?, centerZ?, colour?, weight?].
  lathe(color,w,rows,n=12,pleats=0,ripple=0){
    this.grid(n,rows.length-1,(u,v,i,j)=>{
      const [y,rx,rz,cx=0,cz=0,col=color,b=w]=rows[j],t=u*TAU
      const f=pleats?1+ripple*Math.cos(pleats*t+v*.4)*(1-v*.55):1
      this.point(col,cx+rx*Math.sin(t)*f,y,cz+rz*Math.cos(t)*f,b,.84+.16*v)
    })
  }
  oval(col,w,x,y,z,rx,ry=rx,rz=rx,n=10,m=6){
    this.grid(n,m,(u,v)=>{
      const t=u*TAU,p=(v-.5)*Math.PI,c=Math.cos(p)
      this.point(col,x+rx*Math.sin(t)*c,y+ry*Math.sin(p),z+rz*Math.cos(t)*c,w,.78+.22*v)
    })
  }
  // Smooth tapered tube through a path; frame parallel-transport avoids twisting.
  path(col,w,path,n=6,res=0,flat=1){
    const pts=path.map(p=>vec(...p)), curve=new T.CatmullRomCurve3(pts)
    const steps=res||path.length-1
    let x=vec(1,0,0),y=vec(),p=vec(),t=vec(),r,b,hue
    this.grid(n,steps,(u,v,i,j)=>{
      if(i===0){
        if(res){curve.getPoint(v,p);curve.getTangent(v,t)}
        else{p.copy(pts[j]);t.subVectors(pts[Math.min(j+1,steps)],pts[Math.max(0,j-1)]).normalize()}
        if(Math.abs(t.dot(x))>.999)x.set(0,0,1)
        y.crossVectors(t,x).normalize();x.crossVectors(y,t).normalize()
        const f=v*(path.length-1),a=Math.floor(f),l=path[a],q=path[Math.min(a+1,path.length-1)]
        r=l[3]+(q[3]-l[3])*(f-a)
        hue=l[5]??col;b=typeof w==='function'?w(v,p):l[4]??w
      }
      const c=r*Math.cos(TAU*u),s=r*flat*Math.sin(TAU*u)
      this.point(hue,p.x+c*x.x+s*y.x,p.y+c*x.y+s*y.y,p.z+c*x.z+s*y.z,b)
    })
  }
  bake(rig,params={}){
    if(!this.i.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.x,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i);g.computeVertexNormals()
    if(this.regions.length)g.userData.regions=this.regions
    return rig.mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.71,side:T.DoubleSide,...params}),this.w)
  }
}
export function chainWeights(ids,t){
  const u=clamp(t)*(ids.length-1),a=Math.floor(u)
  return a>=ids.length-1?ids[a]:mix(ids[a],ids[a+1],u-a)
}

