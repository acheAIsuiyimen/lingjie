// Satellite chambers of the library. Both balconies open towards +Z. The
// viewer stands beyond the corner, so the reveal and underside are real.
const {PI,cos,sin,abs}=Math
const white=0xd3c7b3,light=0xeee5d6,shade=0x816c55,ink=0x2a1e1b,wood=0x53261d,gold=0xc68a47,red=0x89311f
const sides=[-1,1]
export function overlook(kit,{pillar,bell,roof,footRail,bosses},west){
 const {block,deck,solid,roofFloor}=kit
 const X=west?-92:-520,Y=west?650:416,Z=west?-608:-242
 block(west?'天一书楼 / 西台':'回天廊 / 观阙台',(b,p)=>{
  const a=west?-.86:-1.97,f=west?.79:1.07
  const x=X+a,z=Z+f,w=26.2,d=28
  const cx=x+w*.5,cz=z-d*.5
  deck(b,cx,Y,cz,w,d,.81,white,2)
  const ring=(y,inset,h,col,k=10)=>b.brick(cx,Y+y,cz,w-2*inset,h,d-2*inset,col,.66,k)
  // Water shedding cap, recessed relief frieze and dougong below the balcony.
  ring(-.125,-.091,.19,light)
  ring(-.274,-.05,.095,shade)
  ring(-.619,-.018,.61,0xaa9c89)
  ring(-.983,-.108,.153,0x948773)
  ring(-1.096,.11,.12,shade)
  ring(-1.37,.55,.54,ink)
  ring(-2.06,1.11,1.18,wood)
  ring(-2.77,1.44,.31,shade)
  ring(-3.26,1.78,.88,ink)
  ring(-4.5,2.47,2.53,wood)
  ring(-5.82,2.21,.41,gold,7)
  for(const side of [0,1]){
   const face=(u,v,q)=>[x+(side?q:u),Y+v,z-(side?u:q)]
   const count=side?21:20
   for(let j=0;j<count;j++){
    const span=(side?d:w)/count,u=(j+.5)*span
    const post=(y,z,h,width,depth,c)=>b.brick(...face(u,y,z),side?depth:width,h,side?width:depth,c,.67)
    post(-.628,-.035,.49,span-.061,.078,0xcdbfa7)
    post(-.628,-.082,.393,span-.184,.05,0x928469)
    post(-.628,-.111,.329,span-.24,.027,white)
    if(j<9){
     for(let i=0;i<12;i++){
      const tip=n=>face(u+.38*cos(n*PI/6),-.626+.129*sin(n*PI/6),-.134)
      b.bar(tip(i),tip(i+1),.039,.039,light)
     }
     for(const s of sides){
      b.bar(face(u-.21,-.626,-.14),face(u,-.626+s*.09,-.14),.045,.041,shade)
      b.bar(face(u+.21,-.626,-.14),face(u,-.626+s*.09,-.14),.045,.041,shade)
     }
    }
    for(let i=0;i<3;i++){
     post(-1.26-.55*i,.39+.72*i,.31,.4+i*.22,.83+.39*i,0x63311f)
     post(-1.49-.55*i,.41+.68*i,.21,.32,.93+.54*i,0x39201c)
    }
   }
  }
  // Eight mortised pillars. The base is a stone lotus wrapped in two
  // relief registers, with alternately pointed and folded petals.
  function support(x,z,r){
   const h=8.66
   b.turn(x,Y,z,[[0,1.58*r,.53],[.13,1.59*r],[.16,1.53*r],[.29,1.49*r],[.42,1.38*r],[.47,1.43*r],[.56,1.36*r],[.64,1.24*r],[.87,1.22*r],[.94,1.36*r],[1.02,1.33*r],[1.19,1.17*r],[1.28,1.14*r],[1.32,r]],32,white)
   for(const [dy,q,h] of [[.11,1.61,.041],[.438,1.469,.052],[.612,1.34,.031],[.845,1.29,.044],[1.07,1.32,.037],[1.276,1.18,.063]]){
    b.post(x,Y+dy,z,q*r,h,light,32,(q-.016)*r)
   }
   for(let j=0;j<20;j++){
    b.grid(4,4,(s,t)=>{
      const a=(j+s)*PI*.1,v=sin(t*PI),u=sin(s*PI)
      const rad=r*(1.218+.13*v*u)
      b.point([x+rad*cos(a),Y+.619+.239*t+.062*u,z+rad*sin(a)],light,.55+.44*u+.13*t)
    })
   }
   b.post(x,Y+1.3,z,r,h-1.11,red,32,r*.924,.75)
   for(const h of [1.29,1.368,7.49,7.82]){
     b.post(x,Y+h,z,r*(h<2?1.028:.981),.069,h===1.368?gold:0x503125,32)
   }
   solid(x,Y,z,r*1.84,h,r*1.84)
   for(let j=0;j<3;j++){
     const y=Y+7.35+j*.47,len=1.9+j*1.37
     b.brick(x,y,z,len,.39,.68,wood)
     b.brick(x,y+.19,z,.69,.49,len+.26,ink)
     for(const s of sides){
      b.brick(x+s*len*.39,y+.24,z,.51,.39,.77,wood)
      b.brick(x,y+.33,z+s*len*.39,.66,.55,.68,wood)
     }
   }
  }
  if(west){
   for(const v of [-2.54,-9.43,-16.4,-23.5])support(X+4.48,Z+v,.72)
   for(const v of [-3.1,-11.44,-20])support(X+15,Z+v,.68)
  }else{
   for(const [dx,dz] of [[-.25,-5.43],[3.53,-.83],[.52,-11.8],[.52,-19],[10.4,-.8],[10.4,-10],[10.4,-19]])support(X+dx,Z+dz,.695)
  }
  // The outer half-hip projects in front of the platform, with real wood
  // framing all the way to the upturned ends.
  const oy=Y+8.76
  const left=west?X-6.1:X-5.38,right=X+25.02,front=Z+2.0,back=Z-26
  const span=right-left,mid=(left+right)*.5
  roof(b,mid,oy,(front+back)*.5,span,front-back,4.8,2,true)
  roofFloor(mid,oy,(front+back)*.5,span,front-back,4.8)
  b.brick(mid,oy-.78,Z-11.78,span-7,.81,23.02,ink)
  b.brick(mid,oy-1.13,Z-1.92,span-7.12,.69,.86,wood)
  b.brick(mid,oy-1.27,Z-1.92,span-7.07,.042,.91,gold)
  const rise=u=>1.7*(2*u-1)**4
  for(let j=0;j<42;j++){
    const u=(j+.5)/42,xx=left+span*u,rr=rise(u)
    b.bar([xx,oy+rr-.55,front],[xx+(mid-xx)*.21,oy-.49+rr*.87,front-5.6],.26,.34,wood)
    b.bar([xx,oy+rr-.42,front+.084],[xx+(mid-xx)*.21,oy-.33+rr*.87,front-5.58],.18,.17,0x9d422a)
    if(j%3===1&&j<23){
     b.brick(xx,oy+rr-.677,front-.12,.32,.086,.48,0xa56a38)
     bosses(b,xx,oy+rr-.48,front+.09,.112,1,gold,8)
    }
  }
  for(let j=0;j<24;j++){
    const zz=front-1-j
    b.bar([left+.09,oy-.52+1.68*((zz-front+14)/14)**4,zz],[left+6.3,oy-.89,zz-.22],.41,.32,wood)
  }
  for(let j=0;j<7;j++){
   const zz=front-j*3-2.5
   b.brick(left+6.25,oy-1.08,zz,6.12,.51,.54,wood)
   b.brick(left+6.74,oy-1.56,zz,4.37,.51,.54,ink)
   b.brick(left+6.91,oy-1.91,zz,3.24,.39,.71,wood)
  }
  for(const inset of [3,3.58,4.16]){
   b.brick(left+inset,oy-.76,Z-11.25,.31,.3,24.51,wood)
  }
  for(let i=0;i<40;i++){
   const zz=front-1.22-i*.621
   const raised=1.39*((zz-front+14)/14)**4
   b.bar([left+.29,oy-.64+raised,zz],[left+4.37,oy-1.04+raised*.26,zz-.26],.29,.29,0x743525)
   b.bar([left+.27,oy-.618+raised,zz],[left+4.22,oy-.963+raised*.26,zz-.26],.32,.037,gold)
  }
  // The projecting gallery stands on layered corbels and four deeply
  // recessed footings. No suspended hard cut below the platform.
  for(const sx of sides)for(const sz of sides){
   const xx=cx+sx*7.5,zz=cz+sz*8.9
   b.turn(xx,Y,zz,[[-Y,3.51],[-66,2.21],[-20,1.97],[-12,1.91],[-9,2.32],[-8,3],[-5,4.87]],12,0x674434)
  }
  if(!west){
   const lx=X+1.02,lz=Z-.67,ly=Y+5.62
   // Pivot at the bottom of the wooden bracket, outside the walkable area.
   b.post(lx,ly+1.02,lz,.023,2.16,0x614327)
   b.turn(lx,ly,lz,[[.956,.052],[1.02,.091],[1.078,.052]],16,gold)
  }
 })
 if(west){
  block('天一书楼 / 西廊',(b,p)=>{
   deck(b,-45.37,650,-622,43.27,4.91,.86,white,2)
   for(const s of sides){
    footRail(b,[-66.1,650,-622+2.34*s],[-24.2,650,-622+2.34*s],14,.109,white,gold,0)
    b.bar([-66.1,649,-622+2*s],[-23,649,-622+2*s],.46,.72,wood)
   }
   for(const x of [-63,-48,-31]){
     for(const s of sides)b.bar([x,641,-622],[x+s*6,649,-622],1.45,1.1,wood)
     b.post(x,599,-622,.95,49,red)
   }
  })
 }
}

export function eaveBell(Loom,group,mat,bell){
 const cup=new Loom(),pendant=new Loom()
 bell(cup,0,-1,0,.389)
 // Flared lip and raised lotus petals on the old bronze body.
 for(let j=0;j<12;j++){
   const a=j*PI/6
   cup.grid(4,5,(u,v)=>{
      const angle=a+(u-.5)*(.39-.204*v)*(.57+.43*sin(v*PI))
      const d=.344-.082*v+.032*sin(u*PI)*sin(v*PI)
      cup.point([d*sin(angle),-.814+.359*v,d*cos(angle)],0xb68c4e,.56+.38*v+.16*sin(u*PI),u,v,7)
   })
   const x=.392*sin(a),z=.392*cos(a)
   cup.turn(x,-1,z,[[-.033,.006],[-.017,.025],[.026,.016]],8,0xe8b569)
 }
 cup.turn(0,0,0,[[-.26,.113],[-.212,.146],[-.17,.055],[-.117,.11],[-.06,.059],[0,.031]],22,0x614327)
 cup.post(0,-1.407,0,.023,.354,0x614327,10)
 pendant.turn(0,0,0,[[-.47,.04],[-.41,.126],[-.35,.123],[-.31,.048],[-.27,.074],[-.12,.161],[-.08,.113],[0,.041]],16,0xc68a47)
 for(let j=0;j<22;j++){
   const a=j*PI/11,d=.055+.023*sin(j*21.)
   const x=d*cos(a),z=d*sin(a)
   pendant.bar([x*.49,-.325,z*.49],[x*1.35,-1.43+.065*sin(j*13.),z*1.35],.024,.028,j%4===0?0xb0522d:0x972920)
 }
 const cap=cup.mesh(mat,'观阙台 / 莲瓣铜铃'),tassel=pendant.mesh(mat,'观阙台 / 朱穗')
 cap.position.set(-518.98,422.62,-242.67)
 tassel.position.set(0,-1.37,0)
 cap.userData.windy=true;tassel.userData.windy=true
 cap.updateMatrix();tassel.updateMatrix()
 cap.add(tassel);group.add(cap)
 return s=>{
   const e=s.camera?.position||s.pos
   cap.visible=Math.hypot(e.x+519,e.y-422,e.z+243)<560
   if(!cap.visible)return
   const t=s.t||0,k=Math.min(1.7,.4+1.81*(s.wind||.2))
   const swing=t=>.068*sin(2.34*t)+.029*sin(1.19*t+.8)+.015*sin(3.14*t-.3)
   cap.rotation.z=k*swing(t)
   cap.rotation.x=.034*k*cos(t*1.79)
   tassel.rotation.z=k*(1.78*swing(t-.38)-swing(t)+.071)
   tassel.rotation.x=k*.062*sin(3.3*t-.19)
   cap.updateMatrix();tassel.updateMatrix()
 }
}
