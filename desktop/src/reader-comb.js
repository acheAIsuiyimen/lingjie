import * as T from 'three'

// C01 in the same 1.881 m study as reader-locks. Coordinates in mm from
// the bridge of the nose. Fit a curved comb to each GLB at load time.
// Keep the tied knot, hairpin, ears, long windward strands and face clear.
const {abs,cos,sin,min,max,floor,PI}=Math
const {smoothstep:ease,lerp}=T.MathUtils
const V=T.Vector3,centre=new V(0,780.8,-92)
const treated=new WeakSet()
const width=75,height=33
function fit(m){
 const p=m.geometry.attributes.position,n=m.geometry.attributes.normal
 const field=new Float32Array(width*height),rows=[]
 const v=new V(),r=new V()
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
   if(v.y<.786||v.y>.92)continue
   v.multiplyScalar(1000).sub(centre)
   const {x,y,z}=v
   if(z<0||z>159||z>146&&y>67||y>131||abs(x)>100||z>74&&abs(x)<28)continue
   const a=Math.atan2(x,y-12),d=Math.sqrt(x*x+(y-12)**2)
   if(abs(a)>1.68||d<57||d>122)continue
   const j=Math.round(a*21)+37+width*Math.round(z*.2)
   field[j]=max(field[j],d)
   rows.push(i)
 }
 // Gaussian reconstruction suppresses the deep longitudinal scan ridges
 // without flattening the shape or projecting ribbons across silverwork.
 const shell=new Float32Array(field.length)
 for(let l=0;l<height;l++)for(let k=0;k<width;k++){
   let sum=0,w=0
   for(let b=max(l-2,0);b<=min(height-1,l+2);b++)for(let a=max(0,k-2);a<=min(width-1,k+2);a++){
     const d=field[b*width+a]
     if(!d)continue
     const f=(3-abs(l-b))*(3-abs(k-a))
     sum+=f*d;w+=f
   }
   shell[l*width+k]=sum/max(1,w)
 }
 function radius(a,z){
   const x=a*21+37,y=z*.2,i=floor(x),j=floor(y),k=j*width+i
   return lerp(lerp(shell[k],shell[k+1],x-i),lerp(shell[k+width],shell[k+width+1],x-i),y-j)
 }
 function normal(a,z,o){
   const q=(radius(a+.06,z)-radius(a-.06,z))*.083
   return o.set(sin(a)-q*cos(a),cos(a)+q*sin(a),(radius(a,z-6)-radius(a,z+6))/12).normalize()
 }
 if(n&&!treated.has(n)){
   treated.add(n)
   const inv=new T.Matrix3().setFromMatrix4(m.matrixWorld).transpose()
   const target=new V()
   for(const i of rows){
     v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).multiplyScalar(1000).sub(centre)
     const {x,y,z}=v,a=Math.atan2(x,y-12)
     if(z<9||z>147||abs(a)>1.53||y<12)continue
     const mask=ease(z,9,38)*(1-ease(z,133,147))*ease(y,12,34)
       *(1-ease(abs(a),1.36,1.53))*(1-ease(z,54,77)*(1-ease(abs(x),30,45)))
       *(1-ease(abs(radius(a,z)-Math.hypot(x,y-12)),3,10))
     if(mask<=0)continue
     normal(a,z,target).applyMatrix3(inv).normalize()
     r.fromBufferAttribute(n,i)
     const t=.68*mask*ease(r.dot(target),-.18,.38)
     if(t<=0)continue
     r.lerp(target,t).normalize();n.setXYZ(i,r.x,r.y,r.z)
   }
   n.needsUpdate=true
 }
 return {normal,radius}
}

export function addComb(obj,out){
 let mesh
 obj.traverse(m=>{if(m.isMesh&&(!mesh||m.geometry.attributes.position.count>mesh.geometry.attributes.position.count))mesh=m})
 if(!mesh)return
 const {radius,normal}=fit(mesh)
 const pos=[],rgb=[],idx=[],norm=[],strokes=[]
 const p=new V(),n=new V()
 function sweep(steps,dye,weight,reverse,point){
   const base=pos.length/3,col=new T.Color(dye)
   strokes.push({base,steps})
   for(let i=0;i<=steps;i++)for(let j=0;j<5;j++){
     const t=i/steps,h=j*.5-1,fade=sin(PI*t)
     point(t,h,fade)
     p.add(centre).multiplyScalar(.001).toArray(pos,pos.length)
     n.toArray(norm,norm.length)
     const k=1+.22*h-.1*h*h
     rgb.push(col.r*k,col.g*k,col.b*k,weight*(1-h*h)*ease(fade,0,.42))
     if(i&&j){
       const q=base+i*5+j
       if(reverse)idx.push(q-6,q-1,q-5,q-1,q,q-5)
       else idx.push(q-6,q-5,q-1,q-1,q-5,q)
     }
   }
 }
 // Thin overlapping groups sweep out of the part and tuck behind the
 // temple. Narrow edge strokes share the wider lock's wave and colour.
 const shades=[0x231f23,0x18171c,0x2e2929,0x1d1b20]
 for(const side of [-1,1])for(let i=0;i<12;i++){
   const u=i/11,seed=2.73*i+side*.86
   const start=10+14*u+5*sin(seed),end=78+64*ease(u,0,.41)+4*cos(seed)
   for(let k=0;k<2;k++){
    const width=k?.009:.047+.016*cos(1.7*seed)
    sweep(24,shades[(i+k+2+side)%4],k?.43:.57,side>0,(t,h,w)=>{
      const z=lerp(start,end,t)
      const a=side*(.075+1.1*u+.18*t+(.084+.083*u)*w+.027*sin(seed+4*t)
         +k*(.045+.017*cos(seed+5*t))+h*width*(.07+.93*w**.63))
      // Maxima bias the envelope high on the steep front of the crown.
      const crest=(1-ease(z,26,55))*(1-ease(abs(a),.29,.54))
      const d=radius(a,z)-.18-1.29*crest+.94*w*(1-h*h)+.33*k-4*(1-ease(w,0,.36))
      p.set(d*sin(a),12+d*cos(a),z)
      normal(a,z,n)
    })
   }
 }
 // Broken, tapered baby hair across the little widow's peak. The
 // short ends follow the slope of the forehead, clear of the brows.
 for(const side of [-1,1])for(let i=0;i<12;i++){
   const u=i/11,seed=side+i*1.75
   sweep(9,shades[(i+1)%4],.39+.09*sin(seed),side<0,(t,h,w)=>{
     const y=lerp(57.8+2*cos(seed),44.8+3.6*u+1.16*sin(seed),t)
     const x=side*(.24+11.7*u+2.24*w+1.17*t+.9*h*(1.16-.96*t))
     const z=-8.75+.225*(y-50)+.004*x*x-.7*w+2.7*(1-ease(t,0,.29))
     p.set(x,y,z);n.set(.008*x,.22,-1).normalize()
   })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,4))
 g.setIndex(idx);g.userData.strokes=strokes
 const m=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,
   roughness:.82,metalness:0,envMapIntensity:.29})
 const layer=new T.Mesh(g,m)
 layer.name='执卷人 · 拢发';layer.userData.orig=m;layer.receiveShadow=true
 layer.onBeforeRender=(_,scene,camera)=>{
   p.set(0,.84,0).applyMatrix4(layer.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
   const size=camera.projectionMatrix.elements[5]/(camera.isPerspectiveCamera?max(.01,-p.z):1)
   m.opacity=ease(size,.77,1.94)
   g.setDrawRange(0,m.opacity?g.index.count:0)
 }
 out.add(layer)
}
