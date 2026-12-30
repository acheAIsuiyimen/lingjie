import * as T from 'three'

// The narrow forelock on the reader's +X side overlaps the pupil in
// three-quarter view. Comb it towards the outer canthus in bind space.
// The neighbouring lock travels with it, gradually less towards the ear.
// Every point, including both copies of any UV seam, follows the same
// smooth, monotonic field. No split vertices or changes to skin weights.
const ease=T.MathUtils.smoothstep
const plate=new T.Matrix4().makeScale(1.045,1.045,1.045).setPosition(0,-.9405,0)
function sweep(x,y,z){
 // A tilted depth boundary fits in the space behind the forelock but
 // ahead of the eyelids, temple and cheek. Units are study millimetres.
 const depth=.42-.455*y+.38*(x-35)-z
 return 10.3*ease(x,25,32)*(1-ease(x,31,71))*ease(y,-32,-2)
   *(1-ease(y,1,40))*ease(depth,0,12.8)
}
export function partReader(g,matrix){
 const m=matrix||plate,inv=m.clone().invert()
 const nm=new T.Matrix3().getNormalMatrix(m),back=nm.clone().invert()
 const {position:p,normal:n}=g.attributes
 const v=new T.Vector3(),u=new T.Vector3()
 let changed=0
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m)
   if(v.y<.7488||v.y>.8208||v.x<.024||v.x>.071||v.z>-.061)continue
   const x=v.x*1000,y=v.y*1000-780.8,z=v.z*1000+92
   const delta=sweep(x,y,z)
   if(delta<.00001)continue
   if(n){
     // Inverse transpose of the local shear, preserving the artist's
     // existing shading normals. Only evaluated for affected vertices.
     const h=.01
     const dx=(sweep(x+h,y,z)-sweep(x-h,y,z))/(2*h)
     const dy=(sweep(x,y+h,z)-sweep(x,y-h,z))/(2*h)
     const dz=(sweep(x,y,z+h)-sweep(x,y,z-h))/(2*h)
     u.fromBufferAttribute(n,i).applyMatrix3(nm)
     const k=(u.x+.18*u.z)/(1+dx+.18*dz)
     u.x-=k*dx;u.y-=k*dy;u.z-=k*dz
     u.applyMatrix3(back).normalize()
     n.setXYZ(i,u.x,u.y,u.z)
   }
   v.x+=delta*.001
   v.z+=delta*.00018
   v.applyMatrix4(inv)
   p.setXYZ(i,v.x,v.y,v.z);changed++
 }
 if(changed){
   p.needsUpdate=true
   if(n)n.needsUpdate=true
 }
 return changed
}
