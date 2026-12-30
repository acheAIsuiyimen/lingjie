import {relaxHead} from './portrait-relax.js'
import {partReader} from './reader-part.js'
import * as T from 'three'
// Coordinates in the same 1.881 m study as the portrait shader. Sculpt the
// loaded copy once. No offsets to the rig, the canthi or the corner of the lip.
// [eye height, lip height, eye plane, lower cheek, chin lift, nose tip] in mm
const landmarks=[
 [204,331,-92,1.94,.6,-2.24],
 [352,489,-129,3.35,5.9,1.68],
 [355,486,-124,1.64,3.05,2.37],
 [271,403,-166,2.61,4.25,1.36],
 [260,389,-81,.53,.15,1.29],
 [214,359,-82.5,1.18,.35,.75]
]
function fade(a,b,n){const u=Math.max(0,Math.min(1,(n-a)/(b-a)));return u*u*(3-2*u)}
function bell(x){return Math.exp(-x*x)}
export function refineForm(g,i,plate){
 if(i===0)partReader(g,plate)
 const attr=g.attributes.position,normal=g.attributes.normal
 const [eyes,lips,z0,cheek,lift,nose]=landmarks[i]
 const level=750-(eyes-270)*.42/.9,dist=(lips-eyes)*.42/.9
 const mat=plate||new T.Matrix4().makeScale(1.045,1.045,1.045).setPosition(0,-.9405,0)
 const inv=mat.clone().invert(),v=new T.Vector3()
 const nM=new T.Matrix3().getNormalMatrix(mat),iM=nM.clone().invert()
 const n=new T.Vector3(),src=new T.Vector3()
 let changed=0,maxDelta=0
 for(let j=0;j<attr.count;j++){
   v.fromBufferAttribute(attr,j).applyMatrix4(mat).multiplyScalar(1000)
   const x=Math.abs(v.x),y=level-v.y,z=v.z-z0
   if(i===0&&v.x>71&&v.x<91&&y>44&&y<98&&z>54&&z<72){
     // The far-side temple lock ends in a flat cut on the source mesh.
     const t=fade(44,95,y)*fade(71,74,x)*fade(91,88,x)*fade(54,58,z)*fade(72,67,z)
     if(t>0){
       const cx=77.7+.224*(y-60)
       v.x+=t*(.819*(cx-x)-3.5*t)
       v.z+=t*(.819*(62.3-z)-1.28*t)
       v.y-=t*3.81
       v.multiplyScalar(.001).applyMatrix4(inv)
       attr.setXYZ(j,v.x,v.y,v.z);continue
     }
   }
   if(i===0&&x>49&&x<68&&y>42&&y<115&&z>43&&z<65){
     // The scan has two branches on each side of the ear. Both short
     // ones end at 74 mm. Only the -X long branch terminates at 95 mm,
     // its opposite number runs right down into the collar.
     const left=v.x<0,drop=Math.max(0,y-68)
     const gap=left?63.32-.147*drop-.124*Math.max(0,drop-18):61.65-.066*drop-.004*drop*drop
     const w=fade(42,65,y)*(left?fade(101,96,y):fade(115,85,y))*fade(49,53,x)*fade(68,64,x)*
       fade(43,48,z)*fade(gap+.34,gap-.36,z)
     if(w>0){
       const short=fade(80,75,y)*fade(57.4,54.85,z+.31*(x-(left?58:56.1)))
       const tip=left?fade(67,96,y):0
       const part=fade(59,74,y)*short
       const arc=fade(96,66,y)
       const width=.51+.178*fade(58,69,y)+.102*tip+.081*part
       const cx=left?60.48:58+.078*(y-70)
       const cz=left?59.2-.142*drop:58.5-.0058*drop*drop
       const root=fade(67,58,y)
       const sx=cx-short*(.29*(1-root)+.6*(cx-(left?56:54.45))*root)
       const sz=cz-short*(.18*(1-root)+.38*(cz-53.85)*root)
       v.x+=Math.sign(v.x)*w*((sx-x)*width+1.18*arc-1.02*tip+.05*part)
       v.z+=w*((sz-z)*width-1.69-.11*part-1.24*tip)
       v.y-=w*(3.04*part+3.15*tip)
       v.multiplyScalar(.001).applyMatrix4(inv)
       attr.setXYZ(j,v.x,v.y,v.z);continue
     }
   }
   if(i===0&&v.x>38&&v.x<53&&y>32&&y<72&&z>3&&z<18){
     // The free end of the narrow lock in front of the left cheek. Narrow
     // the blunt tube continuously, with the root, seam twins and rig intact.
     const t=fade(32,67,y),end=fade(56,66,y)
     const spine=46.6-3.8*fade(44,65,y),depth=8.52+(y-32)*.137
     const w=fade(5.8,2.51,Math.hypot(x-spine,z-depth))*t
     if(w>0){
       v.x+=w*((spine-v.x)*.73+.74-2.04*end)
       v.z+=w*((depth-z)*.73-.64-.98*end)
       v.y-=w*end*1.91
       v.multiplyScalar(.001).applyMatrix4(inv)
       attr.setXYZ(j,v.x,v.y,v.z);continue
     }
   }
   if(x>=82||y<=(i===0?-14:4)||y>=135||z>(i===1?89:77)||z< -49)continue
   // Keep the cheek shaping continuous at the root of the ear locks.
   // Applying it to just one end leaves a 1.5 mm step in the first ring.
   const sideHair=i===0?fade(42,49,x)*fade(31,42,y)*fade(35,43,z):0
   const face=(1-sideHair)*(1-fade(48,77,z))*(1-fade(63,82,x))*fade(4,20,y)*fade(135,99,y)
   // Keep the mouth still while softening the point of the chin in profile.
   const atChin=face*fade(dist+8,dist+35,y)*fade(63,13,x)
   const side=face*fade(22,47,x)*bell((y-dist*.89)/33)
   const tip=face*bell(x/8.5)*bell((y-35)/9.2)*fade(4,-9,z)
   const round=atChin*bell((x-21)/14)
   let dx=Math.sign(v.x)*cheek*(side+.57*round)
   let dy=lift*atChin
   let dz=-nose*tip-.52*cheek*side+.32*lift*atChin
   if(i===1&&y>31&&y<71&&x>55&&x<77&&z>63&&z<89){
     // The lobes split into several loops near the tips. Collapse the
     // width rather than stretching individual polygons across the gaps.
     const q=fade(31,49,y)*fade(69,48,y)*fade(72.9,74.6,x+.28*y)*fade(77,74,x)*
       fade(66,71,z)*fade(89,85,z)
     dx+=Math.sign(v.x)*q*.56*(66.9-.35*(y-45)-x)
     dz+=q*.43*(75.1+.142*(y-45)-z)
   }
   if(i===1&&y>50&&y<99&&x>48&&x<67&&z>57&&z<82){
     // Follow the paired hanging curls, leaving the lobe and jaw intact.
     // The shorter return curl on -X has its own tip at 85 mm.
     const front=fade(72.3,70.8,z)
     const pick=fade(71.4,73.6,x+.31*y)*fade(57,62,z)*fade(82,78,z)
     const drop=y-60
     const f=pick*front*fade(51,95,y)
     const r=v.x<0?pick*(1-front)*fade(66,85,y):0
     const midX=59.1-.186*drop+(v.x>0?.87:0)
     const midZ=66.6+.078*drop
     dx+=Math.sign(v.x)*(f*(.79*(midX-x)-.84)+r*(.74*(63.3-.202*drop-x)+.4))
     dz+=f*(.79*(midZ-z)-1.57)+r*(.74*(77.1-.11*drop-z)-.91)
     dy-=2.21*f+2.67*r
   }
   // The reader's full-body scan has shallow sockets and a knife-edge bridge.
   // Offset paired lids, lip rolls and bridge in study space. Their analytic
   // first derivatives also rotate the normals on both copies of the tunic.
   let gx=0,gy=0
   if(i===0){
     const lobe=(cx,cy,w,h,depth,weight)=>{
       const a=(x-cx)/w,b=(y-cy)/h
       const q=depth*bell(a)*bell(b)*weight
       dz+=q;gx-=2*q*a*Math.sign(v.x)/w;gy+=2*q*b/h
     }
     const socket=fade(-14,-9,y)*fade(16,11,y)*fade(0,11,x)*fade(47,40,x)*fade(-8,-2,z)*fade(19,9,z)
     if(socket){
       lobe(29,-.4,10.2,6.1,-1.46,socket)
       lobe(29,-6.1,11,2.5,.4,socket)
     }
     if(face){
       lobe(0,23,9.4,14,1.17,face*fade(1,-9,z))
       const mouth=face*fade(6,-4,z)
       lobe(5.2,dist-3.3,8.8,2.85,-.63,mouth)
       lobe(0,dist+3.4,12.8,3.28,-1.09,mouth)
       lobe(0,dist+.14,14,1.94,.35,mouth)
       lobe(0,dist+9,13,3.55,.43,mouth)
     }
   }
   if(dx*dx+dy*dy+dz*dz<.00001)continue
   // Local inverse-transpose correction for the nose and chin slopes.
   if(normal){
    src.fromBufferAttribute(normal,j).applyMatrix3(nM).normalize()
    n.copy(src)
    const dtx=2*nose*tip*v.x/(8.5*8.5),dty=-2*nose*tip*(y-35)/(9.2*9.2)
    const t=Math.max(0,Math.min(1,(x-13)/50))
    const chinGradient=-Math.sign(v.x)*6*t*(1-t)/50*face*fade(dist+8,dist+35,y)
    n.x-=(dtx+gx)*src.z+chinGradient*lift*(src.y+.32*src.z)
    n.y-=(dty+gy)*src.z
    n.applyMatrix3(iM).normalize()
    normal.setXYZ(j,n.x,n.y,n.z)
   }
   maxDelta=Math.max(maxDelta,Math.hypot(dx,dy,dz));changed++
   v.x+=dx;v.y+=dy;v.z+=dz
   v.multiplyScalar(.001).applyMatrix4(inv)
   attr.setXYZ(j,v.x,v.y,v.z)
 }
 attr.needsUpdate=true
 if(normal)normal.needsUpdate=true
 g.userData.headForm={changed,maxDelta}
 g.userData.relaxed=relaxHead(g,mat,nM,iM,level,dist,z0)
}
