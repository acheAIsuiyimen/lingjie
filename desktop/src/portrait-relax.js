import {Vector3} from 'three'

// Reconstruct the broad normals from a continuous 8 mm field. Use the
// same head-space coordinates on both sides of a duplicated UV border.
// No changes to the silhouette, rest pose, normals of the lids or fingers.
const offsets=[0,1,36,37,1296,1297,1332,1333]
const fade=(lo,hi,x)=>{
 const f=Math.min(1,Math.max(0,(x-lo)/(hi-lo)))
 return f*f*(3-2*f)
}
export function relaxHead(g,plate,nM,iM,level,lip,z0){
 const {position:a,normal:n}=g.attributes
 if(!n)return
 const field=new Float32Array(36**3*3),weight=new Float32Array(8)
 const v=new Vector3(),h=new Vector3(),f=new Vector3()
 let affected=0
 for(let pass=0;pass<2;pass++){
  for(let j=0;j<a.count;j++){
   v.fromBufferAttribute(a,j).applyMatrix4(plate).multiplyScalar(1000)
   const x=Math.abs(v.x),y=level-v.y,z=v.z-z0
   if(y< -126||y>139||x>116||z< -49||z>199)continue
   const u=v.x*.125+17,w=y*.125+16,t=z*.125+7
   const X=u|0,Y=w|0,Z=t|0,pos=X+36*Y+1296*Z
   const ix=u-X,iy=w-Y,iz=t-Z
   h.fromBufferAttribute(n,j).applyMatrix3(nM).normalize()
   for(let k=0;k<8;k++)weight[k]=(k&1?ix:1-ix)*(k&2?iy:1-iy)*(k&4?iz:1-iz)
   if(!pass){
     for(let k=0;k<8;k++){
       const o=3*(pos+offsets[k]),b=weight[k]
       field[o]+=h.x*b;field[o+1]+=h.y*b;field[o+2]+=h.z*b
     }
     continue
   }
   const head=fade(-125,-96,y)*fade(138,111,y)*fade(115,93,x)*fade(196,155,z)
   const face=fade(75,48,z)*fade(68,43,x)*fade(-52,-16,y)
   const eye=fade(21,10,Math.abs(y+3))*fade(6,16,x)*fade(57,43,x)
   const lipLine=fade(17,7,Math.abs(y-lip))*fade(34,18,x)
   const nose=fade(19,7,x)*fade(29,14,Math.abs(y-24))
   const hair=fade(64,94,z)+fade(37,60,x)
   const amount=head*(.65+.098*Math.min(1,hair))*(1-face*Math.max(eye,lipLine,.72*nose))
   if(amount<.006)continue
   f.set(0,0,0)
   for(let k=0;k<8;k++){
     const o=3*(pos+offsets[k]),b=weight[k]
     f.x+=field[o]*b;f.y+=field[o+1]*b;f.z+=field[o+2]*b
   }
   f.normalize()
   // The swept hairline makes a shallow convex cap. Let its broad
   // normals cross the triangulation's ridges. Fade out before the
   // eyes, the parting and the outer metal combs. Retain true creases.
   const cap=fade(14,34,x)*fade(8,-32,y-.24*x)*fade(-108,-74,y)*
     fade(97,74,x)*fade(97,43,z)*fade(-32,-12,z)
   const agree=h.dot(f)
   const ordinary=amount*fade(.48,.87,agree)
   const blend=ordinary+cap*(.956*fade(.21,.75,agree)-ordinary)
   if(blend<.005)continue
   h.lerp(f,blend).applyMatrix3(iM).normalize()
   n.setXYZ(j,h.x,h.y,h.z)
   affected++
  }
 }
 return affected
}
