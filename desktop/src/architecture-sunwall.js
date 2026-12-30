import * as T from 'three'
// An independent western gate, sighted from the outer book chamber.
// Orthogonal cut stone retains a straight, open sight line into the valley.
const axis=.489
const U=Math.cos(axis),V=Math.sin(axis)
// The triangle BVH prevents crossing the faces. This analytic interior
// also protects against a restored save landing between the two surfaces.
// The 7.8 m clear opening admits the full wingspan of the white crane.
export function sunwallInterior(x,y,z,r,hi){
 if(hi<0||y>=762||Math.abs(x+300)>76+r||Math.abs(z+240)>50+r)return false
 const u=Math.abs(U*(x+300)+V*(z+240)),v=Math.abs(U*(z+240)-V*(x+300))
 const gap=hi>753.43?0:y<435?3.1:4.1
 const span=y<435?73.6:72.12,depth=y<435?10:y<596?5.79:5.875
 return Math.max(0,gap-u,u-span)**2+Math.max(0,v-depth)**2<r*r
}
export function sunwall({block},{palace,group}){
 // A narrow band of cold air in the passage. It fades as one approaches
 // either reveal, leaving the entire gap open to riders, wind and light.
 const mat=new T.MeshBasicMaterial({color:0x221d25,side:T.DoubleSide,transparent:true,depthWrite:false})
 mat.forceSinglePass=true
 mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float range=length(cameraPosition-vec3(-300.,686.,-240.));
    diffuseColor.a=.96*smoothstep(121.,324.,range);
   `)
 }
 const mist=new T.Mesh(new T.PlaneGeometry(7.94,165),mat)
 mist.name='天阙 / 门隙流岚'
 mist.rotation.y=-axis;mist.position.set(-300,670,-240)
 const air=new T.Group()
 air.add(mist);group.add(air)

 block('天阙 / 一线开',(b,p)=>{
  const red=0xb44028,stone=0x9e7653,gold=0xc68a47,bronze=0x573529
  for(const s of [-1,1]){
   b.brick(s*38.11,38,0,68.02,166,11.76,red,.83,13)
   b.brick(s*4.07,38,0,.24,166,11.8,0x642920,.57,13)
   b.brick(s*38.11,-126,0,68.02,162,11.58,0x99321c,.56,13)
   for(let j=0;j<3;j++){
    b.brick(s*37.61,-206-3*j,0,70+j*2,4,13+j*3,stone,.66,2)
   }
   b.brick(s*37.61,-427,0,71,432,20,0x6b4531,.48,2)
   b.brick(s*4.09,39,5.52,.39,166,1.22,bronze,.57)
   b.brick(s*4.23,39,-5.91,.096,165,.15,0x94341c)
   for(let j=0;j<=9;j++){
    const x=s*(6.1+7.04*j)
    b.brick(x,121.96,-5.6,.51,2.44,.94,stone)
    if(j<9)b.brick(x+s*3.52,122.55,-5.62,7.23,.39,.57,stone)
   }
   b.brick(s*71.91,122.79,0,.79,3.08,14,0x7e6658)
   b.brick(s*71.91,124.42,0,1.09,.32,14.51,bronze)
   b.post(s*71.91,124.46,-5.72,.33,.81,gold)
  }
  b.brick(0,116.91,0,8.42,8.23,11.75,red,1,13)
  b.brick(0,113.16,0,8.51,1.47,11.85,0x8f3625,.78,13)
  b.brick(0,121.07,0,145.42,.79,13.23,0x725d46)
  b.brick(0,121.67,0,145.58,.57,13.39,bronze)
  b.brick(0,121.97,0,145.62,.14,13.44,gold)
  palace(b,p,0,122.02,0,105,22,10.39,1,false,1)
  for(const s of [-1,1]){
   for(let j=-9;j<=9;j++){
    const x=j*4.02,z=s*8.13
    b.post(x,122.15,z,.36,8.65,0xa33921,9)
    b.brick(x,130.35,z,2.35,.83,1.32,0x8a3020)
    b.brick(x,130.76,z,1.12,.59,3.04,0x734532)
    b.brick(x,131.14,z+s*.29,2.75,.58,1.67,0xa34f31)
   }
   b.brick(0,131.75,s*9.09,90.22,.34,.67,gold)
   b.brick(0,130.12,s*8.78,82.32,.19,.71,gold)
  }
  const silhouette=b.ranges.length
  for(const sign of [-1,1]){
   // Tall chiwen finials and gilded returns on the high roof.
   const root=43.07*sign
   const tip=t=>[root+sign*2.51*t,139.23+4.37*t*t,0]
   for(let i=0;i<4;i++)b.bar(tip(i/4),tip((i+1)/4),2.6-i*.42,1.91-i*.25,bronze)
   b.bar(tip(.98),[root+sign*1.34,144.13,0],.89,.71,gold)
   for(const side of [-1,1]){
    const hip=t=>[sign*(41+13*t),132.94+2.61*t*t,side*11]
    for(let i=0;i<6;i++)b.bar(hip(i/6),hip((i+1)/6),.82,.54,gold)
    b.bar(hip(1),[sign*53.13,136.71,side*11.12],.55,.52,gold)
   }
  }
  b.ranges.length=silhouette
  for(const data of [b,p]){
   const a=data.points
   for(let i=0;i<a.length;i+=3){
    const x=a[i],z=a[i+2]
    a[i]=-300+U*x-V*z
    a[i+1]+=641
    a[i+2]=-240+V*x+U*z
   }
  }
 })
}
