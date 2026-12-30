// Wrist landmarks in the 1.8 m bind space, measured separately on the six
// current costumed models. The seed lies inside a finger, never on the cuff.
// [left x, right x, cut y, z, hand scale, skin, cuff, seed x,y,z]
import * as T from 'three'
import {c04Fingers} from './hand-landmarks.js'
import {Form,both,smooth,mix,clamp} from './actors-rig.js'
const {sin,cos,abs,min,max}=Math
const fittings=[
 [.223,.223,.905,-.089,.93,0xe3bdb0,0xebe4db,.199,.813,-.095],
 [.241,.241,.882,-.092,.87,0xebbcae,0xe4c79e,.255,.773,-.116],
 [.277,.281,.943,-.126,.89,0xe0b6ac,0x75808a,.285,.813,-.149],
 [.267,.267,.917,-.139,.88,0xe4b9b2,0x43415a,.24,.815,-.123],
 [.268,.271,.913,-.024,1.008,0xbc8263,0x503c34,.232,.788,-.03],
 [.273,.276,.888,-.021,1.04,0xbc8568,0x46352b,.247,.734,-.061]
]
const standard=[.307,.307,.922,-.055,.91,0xe8b59c,0xc5a88a]
const origin=(f,a)=>[a*f[+(a>0)],f[2],f[3]]

// Flood a welded component only up to a wrist plane. The roll of cloth on
// either side is often in the same bounding box but topologically separate.
// Never touch the original shared asset; this is the private bind geometry.
export function releaseHands(g,k){
 const f=fittings[k],p=g.attributes.position,I=g.index?.array
 if(!f||!I)return
 const marker=new Int32Array(p.count),seeds=[-1,-1],d2=[.00043,.00043]
 const find=i=>{
  let a=i
  while(marker[a]!==a)a=marker[a]
  while(marker[i]!==i){const next=marker[i];marker[i]=a;i=next}
  return a
 }
 marker.fill(-1)
 const weld=new Map()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=abs(x)
  if(y>=f[2]||y<f[8]-.041||abs(u-f[0])>.095||abs(z-f[3])>.095)continue
  // C04's long cuff ornament touches the edge of the ring finger.
  if(k===3&&(y<.804||u<.202||u>.285||z>-.074||z<-.174))continue
  const key=Math.round(1e5*x)*1e10+Math.round(1e5*y)*1e5+Math.round(1e5*z)
  marker[i]=weld.get(key)??i
  weld.set(key,i)
  const side=+(x>0),err=(u-f[7])**2+(y-f[8])**2+(z-f[9])**2
  if(err<d2[side]){d2[side]=err;seeds[side]=i}
 }
 if(seeds.includes(-1))return
 for(let j=0;j<I.length;j+=3){
  const a=I[j],b=I[j+1],c=I[j+2]
  if(marker[a]<0||marker[b]<0||marker[c]<0)continue
  marker[find(b)]=marker[find(c)]=find(a)
 }
 const l=find(seeds[0]),r=find(seeds[1]),old=new Uint8Array(p.count),counts=[0,0]
 for(let i=0;i<p.count;i++)if(marker[i]>=0){
  const a=find(i)
  if(a===l||a===r){old[i]=1;counts[+(a===r)]++}
 }
 if(k===3&&p.count===166187){
  old.fill(0);counts.fill(0)
  for(let i=0;i<c04Fingers.length;i+=2)for(let j=c04Fingers[i];j<=c04Fingers[i+1];j++){
   old[j]=1;counts[+(p.getX(j)>0)]++
  }
 }
 if(counts.some(n=>n<350||n>3900))return
 const edge=new Set(),next=new I.constructor(I.length)
 let n=0
 for(let j=0;j<I.length;j+=3){
  const a=I[j],b=I[j+1],c=I[j+2]
  if(old[a]||old[b]||old[c]){
   if(!old[a])edge.add(a)
   if(!old[b])edge.add(b)
   if(!old[c])edge.add(c)
  }else{next[n++]=a;next[n++]=b;next[n++]=c}
 }
 g.setIndex(new T.BufferAttribute(next.subarray(0,n),1))
 g.userData.wristBind=both.map(a=>origin(f,a))
 g.userData.removedHands=counts
 // Set the clipped edge into the inner lining. The body does not borrow the
 // retargeted fingers' vertex indices when it changes to a riding costume.
 for(const i of edge){
  const y=p.getY(i)
  if(k===3){
   const a=p.getX(i)>0?1:-1
   p.setXYZ(i,.238*a+(p.getX(i)-.238*a)*.32,y,-.057+(p.getZ(i)+.057)*.27)
   continue
  }
  if(y<f[2]-.011)continue
  const a=p.getX(i)>0?1:-1,[x,,z]=origin(f,a)
  p.setXYZ(i,x+(p.getX(i)-x)*.982,y,z+(p.getZ(i)-z)*.982)
 }
 return f
}
export function linkCuffs(g,B,fit){
 if(!fit)return
 const {position:p,skinIndex:id,skinWeight:w}=g.attributes
 const openSleeve=fit===fittings[0]&&g.userData.removedHands
 g.userData.wristBind=both.map(a=>origin(fit,a))
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(y<fit[2]-(openSleeve?.31:.116)||y>fit[2]+.228)continue
  const a=x<0?-1:1,e=B.arms[a].elbow
  const dist=(abs(x)-fit[+(x>0)])**2+(z-fit[3])**2
  if(dist>(openSleeve?.034:.0121))continue
  const gain=smooth(dist,.0121,.0013)*smooth(abs(x),.136,.217)*smooth(y,fit[2]-.116,fit[2]-.01)*smooth(y,fit[2]+.209,fit[2]+.024)
  for(let j=0;j<4;j++)if(id.getComponent(i,j)===e){
   let f=gain*.14*w.getComponent(i,j)
   if(openSleeve){
    // C01's original wrist was fused to a broad hanging fold. At a bent
    // elbow the torso pulled that seam across the palm. Pin the cut edge
    // to the forearm, then blend back into the sleeve above and behind it.
    const strength=w.getComponent(i,j)
    const near=smooth(dist,.034,.007)
    f=max(f,near*smooth(y,.595,.899)*smooth(y,1.118,.947)*strength*(2-strength))
   }
   for(let q=0;q<4;q++)w.setComponent(i,q,w.getComponent(i,q)*(1-f)+(j===q?f:0))
   break
  }
 }
}

const lengths=[[.034,.022,.018],[.037,.025,.019],[.034,.024,.018],[.029,.017,.015]]
const knuckle=[[.001,.074,-.028],[.002,.078,-.008],[.001,.075,.011],[-.003,.067,.029]]
const spread=[.087,.016,-.05,-.136]
// Local angles fitted once to the four control points of the shared bronze
// saddle rail. Splay is limited to preserve the ordering of neighbouring digits.
const saddleGrip=[
 [.01108,.56345,1.00919,.62456],[.00357,.85024,1.28092,.62342],
 [-.008,.76729,1.35557,.66005],[-.02027,.6661,1.1499,.60631]
]
function handMesh(r,B,d,a,f,hero,asset,free){
 const XYZ=origin(f,a),[X,Y,Z]=XYZ,S=f[4],elbow=B.arms[a].elbow
 const wrist=r.bone('wrist.'+a,X,Y,Z,elbow),J=r.joints
 const root=J[wrist],skin=new T.Color(f[5]),flush=skin.clone().lerp(new T.Color(0xdb8076),.245)
 const nail=flush.clone().lerp(new T.Color(0xcf8580),.219)
 const tipIvory=skin.clone().lerp(new T.Color(0xffefdf),.73)
 const crease=skin.clone().lerp(new T.Color(0x93483b),.28)
 const xyz=(x,y,z)=>[X+S*x*a,Y-S*y,Z+S*z]
 const ink=new T.Color(f[6]).multiplyScalar(.57)
 const dig=[],points=[],n=hero?24:16
 if(asset){
  d.region('cuff.'+a)
  // Recess the facing and carry the inset fabric back under the original
  // silk. A shallow wrist binding, not a floating ring above the hand.
  const long=f===fittings[2]||f===fittings[3]
  d.lathe(f[6],elbow,[
   [-.004,.015,.017,ink],[-.004,.029,.032,ink],[-.003,.031,.035,0x956744],
   [-.002,.031,.036,0xe5bd87],[-.001,.031,.036,f[6]],[.005,.031,.035,f[6]],
   [.006,.031,.035,0xb3996a],[.007,.031,.035,f[6]],[.012,.030,.035,f[6]],
   [.033,.031,.035,f[6]],[.068,.034,.038,f[6]],[hero?.099:.112,.034,.039,f[6]],
   [hero?.141:long?.145:.119,.033,.039,f[6]],[hero?.177:long?.16:.128,.018,.025,ink],
   [hero?.186:long?.166:.134,0,0,ink]
  ].map(([h,rx,rz,col])=>[Y+h,rx,rz,X-(long?.15:.05)*a*max(h,0),Z+max(h,0)*(hero?.57:.39),col]),36)
  if(f===fittings[3]){
   // The pendant and silk lining are fused to C04's fingers in the sculpt.
   // Rebuild the lining beneath the tassel and preserve the outer gold edge.
   const hem=0xb9adac
   d.lathe(hem,elbow,[
    [.786,.01,.01,.226*a,-.048],[.799,.021,.017,.227*a,-.056],
    [.804,.023,.016,.232*a,-.065],[.811,.026,.02,.233*a,-.064],
    [.869,.026,.021,.232*a,-.065],[.933,.032,.032,.247*a,-.091],[.967,.04,.021,.244*a,-.064]
   ],40,5,.047)
  }
 }
 // Keep a packed copy only for the playable character. The cuffs are
 // identical in both poses. NPCs bake the open shape directly.
 if(free)for(let i=free.length;i<d.x.length;i++)free.push(d.x[i])
 function skinPoint(x,y,z,gx,gy,gz){
  if(!free)return xyz(x,y,z)
  free.push(X+S*x*a,Y-S*y,Z+S*z)
  return xyz(gx,gy,gz)
 }
 d.region('palm.'+a)
 // The web is one connected cross-section. At the four metacarpal heads
 // it divides into four rings, sharing the valleys between adjacent digits.
 const webY=[.068,.077,.078,.073,.063],webZ=[-.0375,-.018,.0015,.020,.0375]
 const seam=Array.from({length:4},()=>[])
 const rows=[
  [-.016,.012,.012,0],[-.009,.019,.022,0],[.001,.023,.028,.26],[.008,.0215,.028,.73],
  [.016,.021,.029,.964],[.026,.021,.033,1],[.037,.02,.036,1],[.046,.018,.039,1],
  [.054,.0169,.0395,1],[.06,.0154,.04,1],[.065,.0147,.04,1],[.069,.014,.04,1],
  [.073,.012,.039,1],[.076,.011,.039,1],[.078,.011,.039,1]
 ]
 
 d.grid(4*n,rows.length-1,(u,v,i,j)=>{
  const [t,rx,rz,blend]=rows[j],half=n/2
  const sector=Math.floor(i/half),k=sector<4?sector:7-sector
  const front=sector<4?1:-1,ii=i%half,phi=(sector<4?ii:half-ii)/half
  const weight=(1-cos(phi*Math.PI))*.5
  const local=webZ[k]+weight*(webZ[k+1]-webZ[k])
  const ridge=sin(phi*Math.PI)
  const g=(k+phi)*.25,rounded=Math.sin((g-.5)*Math.PI)
  const arc=smooth(t,.014,.071)
  const z=rz*rounded*(1-arc)+local*arc
  const broad=max(0,1-(z/rz)**2)**(.53-.24*arc)
  const tendons=.00146*(ridge*.88-.4)*smooth(t,.014,.046)
  const knucklePeak=Math.exp(-(((t-.064)/.009)**2))*(.18+.82*ridge)
  const tendonLine=.5+.5*cos((z-.12*t+.004)*339)
  const relief=front<0?0:sin(Math.PI*clamp((t+.006)/.084))*(.0017*knucklePeak+.00123*(tendonLine-.46)*arc)
  const fanShade=front<0?Math.exp(-(((t-.042+.29*z)/.0029)**2))*.67+Math.exp(-(((t-.055-.218*z)/.0031)**2))*.41:0
  const thenar=.0038*Math.cos(z*108)*sin(smooth(t,.005,.078)*Math.PI)
  const pinch=smooth(t,.05,.078)**1.84
  const x=(front*(rx*broad+tendons+relief)+(front<0?thenar:0))*(1-pinch)+front*.0118*ridge**.78*pinch
  const y=t+arc*(webY[k]+weight*(webY[k+1]-webY[k])-.078)+.0036*(1-ridge)*pinch
  const shade=(.73+.25*smooth(t,-.012,.033))*(.97+.038*front)*(1-.14*(1-ridge)*pinch)
  if(j===rows.length-1){
   const q=d.w.length,index=(ii+n*(front===1?.75:.25))%n
   seam[k][index]=q
   if(!ii&&sector!==0&&sector!==4)seam[front===1?k-1:k+1][(index+n/2)%n]=q
  }
  const flesh=skin.clone().lerp(flush,.7*knucklePeak+.21*arc).lerp(crease,fanShade*.54)
  // Preserve a shallow hollow in the palm between the two muscle pads.
  // The radial pad runs across the thumb root, avoiding a hard join.
  const bulge=Math.exp(-(((z+.020-.076*(t-.03))/.015)**2)-((t-.035)/.022)**2)
  const pad=Math.exp(-(((z-.021)/.013)**2)-((t-.038)/.028)**2)
  const hollow=Math.exp(-((z/.012)**2)-((t-.048)/.019)**2)
  const palm=front<0?-.0067*bulge-.0024*pad+.0017*hollow:0
  // Re-evaluate the side wall against the actual web width. The web is
  // narrower than the wrist ellipse, so an ellipse evaluated at the old
  // radius would jump between front and back at either side of the palm.
  const reach=rz+(.0375-rz)*arc
  const curve=Math.sqrt(max(0,1-(z/reach)**2))
  const radial=Math.exp(-(((t-.039)/.022)**2)-(((z+.026)/.018)**2))
  const fullness=radial*smooth(-front*curve,0,.68)
  const skinX=front*curve*(rx*(1-.017*arc)+tendons+relief)
  const sculpt=(skinX+min(1,curve*1.63)*((front<0?thenar:0)+palm)-.005*fullness)*(1-pinch)
             +front*.00929*ridge**.78*pinch
  d.point(flesh,...skinPoint(sculpt,y,z-.006*fullness,x,y,z),mix(elbow,wrist,blend),shade*(1-fanShade*.069))
 },true,a<0)
 // Each digit uses a single continuous tapered skin, blended across both
 // interphalangeal creases. Fingertips and nails follow the terminal bone.
 function finger(k,x,y,z,l,radius){
  const thumb=k===4,joints=[]
  const name='digit.'+a+'.'+['index','middle','ring','little','thumb'][k]+'.'
  const [l1,l2,l3]=l,total=l1+l2+l3
  for(const [j,off] of [0,l1,l1+l2].entries())joints.push(r.bone(name+j,...xyz(x,y+off,z),joints[j-1]??wrist))
  dig.push(joints.map(e=>J[e]))
  d.region(name+'skin')
  const base=d.w.length,tri=d.i.length
  const stations=[
    [thumb?-.012:0,1.02],[thumb?-.006:.008,1.11],[thumb?0:.012,1.035],[thumb?.009:.017,.953],[l1-.007,.859],[l1-.003,.896],
    [l1,.905],[l1+.004,.845],[l1+l2-.006,.75],[l1+l2-.002,.796],[l1+l2,.799],
    [l1+l2+.004,.765],[total-.009,.74],[total-.005,.689],[total-.002,.535],[total-.0006,.32],[total,0]
  ]
  // A flat dorsal plane under the nail, a narrower neck at the folds
  // and fuller pads over the finger bones. Keep the gripped silhouette
  // in its own bind pose. The rig, topology and joint weights are shared.
  const profile=thumb?[1.1,1.16,1.23,1.35,1.19,1,.935,.814,.728,.714,.746,.665,.625,.543,.386,.216,0]:
     [.907,.91,.857,.773,.731,.778,.786,.719,.63,.645,.653,.587,.566,.501,.372,.215,0]
  const cross=(j,back)=>{
   const t=stations[j][0],fold=j===6||j===10,ventral=max(0,-back)
   const under=back>0&&j>=11
   const r=radius*profile[j]
   const pad=(j===3?.00083:j===4?.00069:j===8?.0008:j===12?.00083:j===13?.00064:0)
   const cushion=back<0?(fold?.00042:-pad)*ventral:0
   const nailFlat=under?back*(1+.22*(1-back)):back
   const head=fold?.00027*max(0,back):0
   return r*nailFlat+cushion+head-(j===16?0:.00062*sin(Math.PI*t/total))
  }
  d.grid(n,stations.length-1,(u,v,i,j)=>{
   const [t,fr]=stations[j],phi=u*Math.PI*2,back=cos(phi)
   const over=t<l1*.5?mix(wrist,joints[0],smooth(t,-.014,.008)):t<l1+.5*l2?mix(joints[0],joints[1],smooth(t,l1-.007,l1+.007)):mix(joints[1],joints[2],smooth(t,l1+l2-.006,l1+l2+.006))
   const r=radius*fr,offset=back<0?.00134*sin(v*Math.PI):0
   const gain=(.91+.042*back+.061*sin(Math.PI*v))*(1-.11*(j===6||j===10?max(0,-back):0))
   const creaseLine=Math.exp(-((min(abs(t-l1),abs(t-l1-l2))/.0038)**2))
   const oval=back>0?(.93+.07*back+.055*creaseLine-.066*smooth(t,total-.014,total)):1
   const color=skin.clone().lerp(flush,.28+.46*creaseLine+.52*smooth(t,total-.022,total)).lerp(crease,creaseLine*.32)
   const lateral=radius*profile[j]*.912*sin(phi)
   const joint=creaseLine*(.025+.104*max(0,-back)**2)
   color.lerp(flush,.23*smooth(t,total-.033,total))
   d.point(color,...skinPoint(x+cross(j,back),y+t,z+lateral,x+r*back*oval-offset,y+t,z+r*.934*sin(phi)),over,gain*(1-joint))
  },true,a<0)
  if(!thumb)for(let i=tri;i<tri+6*n;i++){
   const v=d.i[i]-base
   if(v<n)d.i[i]=seam[k][v]
  }
  for(let i=base+(stations.length-4)*n;i<d.w.length;i++)if(a<0)points.push(i)
  // A domed, softly translucent-looking nail bed, flush at the side folds.
  const len=thumb?.012:.0101,width=radius*.55
  d.grid(12,9,(u,v)=>{
   const across=2*u-1,t=total-(thumb?.016:.014)+len*v+.00145*across*across*(1-2*v)
   const shape=width*(.828+.172*sin(v*Math.PI))
   const h=radius*(.76-.208*across*across-.092*v**4+.032*sin(v*Math.PI))
   // Interpolate the actual skin profile rather than floating a slab
   // over the last bone. Taper at the sidewalls, leave a fine ivory
   // free edge and a narrow translucent half-moon at the cuticle.
   const edge=across*across
   const dist=total-(thumb?.0168:.0139)+(thumb?.0144:.0119)*v+.0021*edge*(1-1.66*v)
   let j=9
   while(j<15&&stations[j+1][0]<dist)j++
   const u0=(dist-stations[j][0])/(stations[j+1][0]-stations[j][0])
   const depth=radius*.912*(profile[j]+(profile[j+1]-profile[j])*u0)
   const dz=across*radius*(thumb?.429:.361)*(.765+.235*sin(v*Math.PI))
   const dorsal=Math.sqrt(max(0,1-(dz/depth)**2))
   const raised=.00018+.00035*(1-edge)*sin(v*Math.PI)+.00012*v
   const cut=cross(j,dorsal)*(1-u0)+cross(j+1,dorsal)*u0+raised
   const bed=nail.clone().lerp(tipIvory,.19+.68*smooth(v,.791,1)+.38*smooth(v,.256-.18*edge,.018))
   d.point(bed,...skinPoint(x+cut,y+dist,z+dz,x+h,y+t,z+shape*across),joints[2],1.032+.064*v-.124*edge)
  },false,a<0)
 }
 for(let k=0;k<4;k++)finger(k,...knuckle[k],lengths[k],[.0098,.0101,.0094,.0086][k])
 finger(4,-.002,.024,-.016,[.031,.026,.024],.0126)
 return {root,dig,points,side:a,S,XYZ}
}

export function articulatedHands(r,B,{k,asset,fit,skin,hand}){
 if(asset&&!fit)return null
 const f=fit||standard.slice()
 if(!fit){f[5]=skin;f[4]=k===0?.972:k>3?1:.88}
 const d=new Form(),free=k===0?[]:null,list=both.map(a=>handMesh(r,B,d,a,f,k===0,asset,free))
 const mesh=d.bake(r,{roughness:.628,metalness:0})
 mesh.name='双手 · 掌指';mesh.userData.hands=true
 // Two local envelopes prevent narrowing the fingers from weakening
 // the rail contact. Swap data only on the frame of a change of grip.
 const geo=mesh.geometry,{position,normal}=geo.attributes
 const gripped=k===0?[position.array.slice(),normal.array.slice()]:null
 if(free){
  position.array.set(free)
  free.length=0
  geo.computeVertexNormals()
 }
 const relaxed=k===0?[position.array.slice(),normal.array.slice()]:null
 let tight=false
 const primary=list[0],vec=new T.Vector3()
 const tip=new T.Vector3()
 let touching=false,fold=0,load=0
 function update({t,dt=1/60,beat=0,drive=0,sprint=0,greet=0,reach,meet,receive,ride,glide,effort,run,pose,prop}){
  touching=!!meet
  const close=!!(ride||meet)
  if(gripped&&tight!==close){
   tight=close
   const [p,n]=tight?gripped:relaxed
   position.array.set(p);normal.array.set(n)
   position.needsUpdate=normal.needsUpdate=true
  }
  const ground=ride||glide||meet||receive||pose!=='idle'?0:1
  const relax=1-Math.exp(-clamp(dt,0,.0833)*(run>fold?12:7))
  fold+=((.72*run+.28*sprint)*ground-fold)*relax
  load+=(drive*ground-load)*(1-Math.exp(-clamp(dt,0,.0833)*9))
  for(const {side:a,root,dig,S} of list){
   const salute=a<0?greet:0
   const active=a<0?reach:0,lift=receive?active:0,touch=meet?active:0
   const holding=!!ride||a<0&&(k>0&&k<=3||!!prop||pose==='lamp'||pose==='procession')
   const grasp=holding?1-active:0
   const motion=(.029+.018*effort)*sin(t*2.1+a)
   const idle=(1-active)*(1-grasp)
   const loose=ground*idle*fold
   const swing=sin(beat-.52)*a
   const pitch=ride?-.18551:idle*(.106+motion)-lift*.254-touch*.183
   const twist=lift*1.524+touch*.285+(ride?-.32326*a:0)
   root.rotation.set(pitch,twist,a*(idle*.096+.092*touch+.074*lift-(ride?.06835:.013)*grasp),'XYZ')
   root.rotation.y+=a*loose*(.32+.071*swing)
   root.rotation.z-=a*loose*.071
   if(salute>0){
    root.rotation.y+=salute*(1.12+.116*cos(t*6.1))
    root.rotation.x+=salute*(.216+.097*sin(t*6.1-.7))
    root.rotation.z+=salute*.182*sin(t*6.1-.48)
   }
   for(let k=0;k<4;k++){
    const [base,middle,distal]=dig[k]
    if(ride){
     const [fan,b,m,d]=saddleGrip[k]
     base.rotation.set(fan,0,-a*b,'XZY')
     middle.rotation.z=-a*m
     distal.rotation.z=-a*d
     continue
    }
    // Close from little finger toward index under acceleration. On release
    // let the curled pair lag the wrist, keeping a small space at the thumb.
    const pulse=.041*a*sin(beat-.55-.12*k)+.056*load
    const relaxed=(.183+.108*k+motion+loose*(.34+.041*k+pulse))*(1-.79*salute)
    const curl=idle*(glide?.081+.017*k:relaxed)+grasp*(.746+.026*k)+lift*(.14+.034*k)+touch*[.029,.589,.669,.753][k]
    const fan=spread[k]*(idle+(glide?.68:0)+lift*1.46+touch*1.37+grasp*.16)
    base.rotation.set(fan,0,-a*curl*.73,'XZY')
    middle.rotation.z=-a*(curl*1.02+.17*grasp)
    distal.rotation.z=-a*(.58*curl+.053*grasp)
   }
   const [base,middle,distal]=dig[4]
   base.rotation.set(.693+.187*lift+.093*touch-.021*grasp-.166*loose,a*(.34+.55*grasp+.185*loose),-a*(.42+.25*grasp+.12*lift+.142*loose),'XZY')
   middle.rotation.set(-.403-.134*grasp,0,-a*(.16+.23*grasp))
   distal.rotation.set(-.192-.258*grasp,0,-a*.072)
   if(ride){
    base.rotation.set(.63427,a*.91336,-a*.49698,'XZY')
    middle.rotation.set(-.17534,a*.01326,-a*.32689)
    distal.rotation.set(-.44888,a*.00071,-a*.07281)
   }
   if(hand&&a<0){
    // Retain the prop's gravity frame, but keep the socket in the crook
    // between the index finger and opposing thumb throughout each pose.
    vec.set(-a*.029*S,-.088*S,-.012*S).applyQuaternion(root.quaternion)
    hand.position.copy(root.position).add(vec)
   }
  }
 }
 function contact(out){
  if(!touching)return primary.root.localToWorld(out.set(.009*primary.S,-.066*primary.S,0))
  // Update the parent's transform even on a frame that will not be rendered.
  // SkinnedMesh.updateMatrixWorld refreshes bindMatrixInverse after travel.
  r.group.updateWorldMatrix(true,false)
  r.group.updateMatrixWorld(true)
  // Actual extremal point on a rendered distal pad, in the scene frame.
  // The dragon's muzzle approaches in -Z in this shot.
  let far=-Infinity
  for(const i of primary.points){
   mesh.getVertexPosition(i,tip).applyMatrix4(mesh.matrixWorld)
   if(tip.z>far){far=tip.z;out.copy(tip)}
  }
  return out
 }
 return {mesh,list,update,contact}
}
