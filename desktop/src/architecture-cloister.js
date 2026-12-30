// The road spirals out of the east ridge, becomes a vaulted city and
// returns to the other ridge. Stations attach to the Frenet frame of its
// centreline. Positions are in metres relative to the mouth of the arch.
import * as T from 'three'
const {sin,cos,abs,PI,max,min,hypot}=Math
const sides=[-1,1],cream=0xf0e2c8,marble=0xd3c6b3,shadow=0x403334,wall=0xe5d7bf
const lacquer=0x923320,tile=0x423833,bronze=0xb27c42
// The bridge sees one end of the arch hundreds of metres closer than the
// other. Retain whole mouldings, including the returns on both sides.
// Only the middle tier needs a different set of visible sections. Keep
// a single draw and share all surface attributes with the close view.
function distantEaves(geometry,ends,origin){
 const src=geometry.index.array,vertices=geometry.attributes.position
 const bands=new Map(),pieces=[],point=new T.Vector3(),box=new T.Box3()
 let begin=0
 for(const end of ends){
   box.makeEmpty()
   for(let j=begin;j<end;j++)box.expandByPoint(point.fromBufferAttribute(vertices,src[j]))
   box.translate(origin)
   const key=Math.floor((box.min.x+box.max.x)/360)
   if(!bands.has(key))bands.set(key,{box:new T.Box3(),bit:1<<bands.size})
   const band=bands.get(key)
   band.box.union(box)
   pieces.push({begin,end,bit:band.bit})
   begin=end
 }
 if(begin!==src.length||bands.size>30)throw Error('Invalid cloister partition')
 const cache=new Map([[(1<<bands.size)-1,geometry]])
 return p=>{
   let mask=0
   for(const band of bands.values())if(band.box.distanceToPoint(p)<=800)mask|=band.bit
   if(cache.has(mask))return cache.get(mask)
   const g=new T.BufferGeometry()
   for(const [name,a] of Object.entries(geometry.attributes))g.setAttribute(name,a)
   let length=0
   for(const part of pieces)if(mask&part.bit)length+=part.end-part.begin
   const index=new src.constructor(length)
   let cursor=0
   for(const {begin,end,bit} of pieces)if(mask&bit){
     index.set(src.subarray(begin,end),cursor)
     cursor+=end-begin
   }
   g.setIndex(new T.BufferAttribute(index,1))
   g.boundingSphere=geometry.boundingSphere
   cache.set(mask,g)
   return g
 }
}
export function cloister(scene,{Loom,facadeMaterial,roof,farIndex}){
 const group=new T.Group()
 group.name='回天廊 / 断环'
 group.position.set(-580,335,310)
 const state={dustSnow:{value:0},rainGlass:{value:0},aDusk:{value:0}}
 const mat=facadeMaterial(state)
 const base=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'vaulted-city-6'
 mat.onBeforeCompile=(shader,r)=>{
  base(shader,r)
  // The courses follow the arch, including the buttresses after the curve
  // flattens out. The joint widths are expressed in metres and filtered
  // by the pixel footprint, so they do not turn into stripes during flight.
  shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=ao;',`
    if(k>10.18&&k<10.86){
      // Honour the scale of the stone beds at close range, then
      // integrate the bevels out when the camera loses the mortar.
      vec2 cutStone=uvA;
      cutStone.y/=2.86;
      cutStone.x=cutStone.x/6.42+.5*mod(floor(cutStone.y),2.);
      vec2 fw=footprint/vec2(6.42,2.86);
      vec2 d=abs(fract(cutStone+.5)-.5);
      vec2 grit=vec2(.019,.038)*clamp(.54-mineral.a,-.42,.42);
      vec2 roll=1.-smoothstep(vec2(.003),vec2(.024,.051)+.36*fw+grit,d);
      vec2 joint=roll*(1.-smoothstep(vec2(.12),vec2(.47),fw));
      float line=max(joint.x,joint.y);
      vec2 hash=floor(cutStone)*vec2(.754877,.56984);
      float blockTone=fract(hash.x+hash.y)-.5;
      float age=texture2D(finishAtlas,vec2(uvA.x*.0103,uvA.y*.048)).r-.5;
      vec2 lip=1.-smoothstep(vec2(.011),vec2(.064,.109)+grit+.36*fw,d);
      lip*=1.-smoothstep(vec2(.07),vec2(.3),fw);
      float bevel=max(lip.x,lip.y);
      float loss=.213*line+.048*bevel+.125*lowGrain-.257*age+.079*blockTone;
      diffuseColor.rgb*=vec3(.932,.947,.972)*(1.-loss);
      reliefHeight+=.088*age-.062*line-.061*bevel+.012*blockTone;
      gloss=.824+.07*line-.27*rainGlass;
    }else if(k>11.25&&k<11.45&&vSize.x>.3){
      // Two registers of shallow lotus reliefs on the projecting stones.
      vec2 rel=(uvA-.5*vSize)/vSize*2.;
      float dist=length(rel);
      float leaf=.55+.155*cos(8.*atan(rel.y,rel.x));
      float petal=1.-smoothstep(.003,.092,abs(dist-leaf));
      float boss=1.-smoothstep(.14,.30,dist);
      float border=1.-smoothstep(.012,.047,abs(max(abs(rel.x),abs(rel.y))-.88));
      float reveal=1.-smoothstep(.082,.32,pixelSpan);
      float carving=(.82*petal+.71*boss+.78*border)*reveal;
      diffuseColor.rgb*=1.+carving*.22-.12*reveal;
      reliefHeight+=.103*carving-.021*dist*reveal;
      gloss-=carving*.142;
    }
    diffuseColor.rgb*=ao;
  `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 localStone=aPlace-vec3(-580.,335.,310.);
    float curveDistance=length(localStone.xy);
    float archHeight=curveDistance-330.;
    float archTurn=atan(localStone.x,localStone.y);
    float parapet=localStone.z-22.*sin(archTurn*1.32);
    float shelter=smoothstep(-35.,-8.,parapet)*(1.-smoothstep(-27.,5.,archHeight));
    // The cap overhangs the stone face. Soften at the jambs, allowing
    // the upper coping to stay in sun and the arcade below to read cool.
    float panel=smoothstep(-13.,-8.,archHeight)*(1.-smoothstep(6.,9.,archHeight));
    float walkway=1.-smoothstep(-28.,-7.,parapet);
    float jamb=abs(mod(archTurn*330.+21.5-archHeight*.47+4.8,43.)-21.5);
    float deep=smoothstep(12.,16.,archHeight);
    float pockets=(1.-smoothstep(6.,15.,jamb))*smoothstep(-5.,7.,archHeight);
    float contact=walkway*panel*(.55*smoothstep(2.6,6.3,archHeight)+.16*pockets);
    float distanceShade=smoothstep(296.,451.,abs(localStone.x)+.51*(300.-localStone.y));
    float castPatch=(1.-smoothstep(391.,397.,localStone.x+localStone.y*.335))*smoothstep(220.,298.,localStone.x);
    castPatch*=1.-smoothstep(0.,61.,localStone.y-.16*localStone.x);
    float wing=localStone.x+.44*localStone.y;
    // Low oblique shadow of the mountain. Recessed terraces above
    // the white roadway stay cool while the cornices catch the sun.
    float stair=abs(localStone.x)-.56*localStone.y+.36*parapet;
    float shoulder=smoothstep(304.,317.,stair+2.6*lowGrain);
    float gateFace=smoothstep(16.,22.,archHeight)*smoothstep(198.,267.,abs(localStone.x));
    float returnShade=smoothstep(1.,43.,parapet)*gateFace;
    float tierSun=1.-.83*shoulder;
    float castFlank=(.54+.46*smoothstep(-21.,20.,parapet))*gateFace;
    float glowStone=(1.-shoulder)*daylight;
    float lateral=smoothstep(-305.,-285.,wing)*(1.-smoothstep(-176.,-123.,wing));
    float tower=smoothstep(110.,156.,localStone.x)*smoothstep(-23.,4.,parapet);
    float band=smoothstep(-14.,8.,archHeight)*(1.-smoothstep(8.,11.,archHeight));
    float coping=1.-smoothstep(0.,4.9,abs(archHeight-5.9));
    float shade=clamp(1.-.85*castPatch-.63*shelter-.22*coping*band,.09,1.);
    float arcSun=(1.-contact)*mix(.812,.905,deep)*(1.-.23*distanceShade);
    reflectedLight.directDiffuse*=shade*arcSun*(1.-.56*lateral)*vec3(.904,.93,.985)*tierSun*(1.-.66*returnShade);
    reflectedLight.indirectDiffuse*=(1.-.53*contact)*(1.-.32*shoulder)*(1.-.41*returnShade);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*glowStone*vec3(.085,.076,.055)*castFlank;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.012,.03,.064)*shoulder;
    reflectedLight.directSpecular*=tierSun;
    reflectedLight.directSpecular*=shade*.48;
    reflectedLight.indirectDiffuse*=vec3(.85,.93,1.01)*(.83-.39*shelter);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.069,.062,.054)*tower;
    // A soft amber shaft reaches the front of the inverted pavilions.
    float under=(1.-smoothstep(-47.,-22.,archHeight))*(1.-smoothstep(6.,36.,parapet));
    float aperture=1.-smoothstep(50.,153.,abs(localStone.x+18.-.29*archHeight));
    // Openings in the inner vault admit raking light to one flank of
    // the hanging city. Keep a deep shadow immediately below the arch.
    float windowSun=smoothstep(-93.,-47.,localStone.x-.56*archHeight);
    float sunbeam=1.-smoothstep(56.,216.,abs(localStone.x-42.+.57*archHeight));
    float returned=under*(.46+.54*aperture);
    float highShade=1.-.32*smoothstep(205.,242.,localStone.y)*under;
    reflectedLight.directDiffuse*=highShade;
    reflectedLight.indirectDiffuse*=highShade;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.121,.097,.074)*returned;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*daylight*under*(.12+.39*windowSun*sunbeam)*vec3(.92,.724,.493);
    if(aDusk>.001){
      // Actual recessed openings on each pavilion. Spill on the
      // underside of the roof is broad and less intense than the paper.
      float litPaper=smoothstep(11.85,11.95,k)*(1.-smoothstep(12.1,12.2,k));
      float lantern=smoothstep(.08,.87,aDusk);
      totalEmissiveRadiance+=lantern*(litPaper*vec3(2.61,.824,.134)+
         diffuseColor.rgb*vec3(.37,.154,.041)*under*(.23+.77*aperture));
      reflectedLight.indirectDiffuse+=lantern*diffuseColor.rgb*vec3(.037,.059,.114)*(.55+.45*panel);
    }
    if(k>10.92&&k<11.2){
      float leaves=texture2D(finishAtlas,sg*.089).r;
      reflectedLight.directDiffuse*=.46+.42*leaves;
      reflectedLight.indirectDiffuse+=vec3(.006,.021,.012)*(.31+leaves);
    }
  `)
 }
 const b=new Loom(),trim=new Loom(),ends=[],R=330
 const knee=R*1.295,end=knee+365
 function curve(d){
  const h=abs(d),s=d<0?-1:1
  if(h<=knee)return [R*sin(d/R),R*cos(d/R),cos(d/R),-sin(d/R)]
  const a=knee/R,x0=R*sin(a),y0=R*cos(a),u=(h-knee)/365,v=1-u
  const x1=x0+cos(a)*129,y1=y0-sin(a)*129,x2=397,y2=-109,x3=550,y3=-131
  const x=v*v*v*x0+3*v*v*u*x1+3*v*u*u*x2+u*u*u*x3
  const y=v*v*v*y0+3*v*v*u*y1+3*v*u*u*y2+u*u*u*y3
  const vx=v*v*(x1-x0)+2*v*u*(x2-x1)+u*u*(x3-x2)
  const vy=v*v*(y1-y0)+2*v*u*(y2-y1)+u*u*(y3-y2),r=hypot(vx,vy)
  return [x*s,y,vx/r,vy*s/r]
 }
 function at(d,h,z){
  const [x,y,u,v]=curve(d)
  return [x-h*v,y+h*u,z+sin(d*.004)*22]
 }
 // A shallow solid, closed at the top, bottom and sides. The open
 // back always sits in the host wall. Fine work stays off the BVH.
 function mould(P,x,y,z,W,H,L,color,foot=.52,top=.98,k=10,spread=1){
   const w=W*.5,v=w*spread
   const a=P(x-w,y,z),b=P(x+w,y,z),c=P(x+v,y+H,z),d=P(x-v,y+H,z)
   const e=P(x-w,y,z+L),f=P(x+w,y,z+L),g=P(x+v,y+H,z+L),h=P(x-v,y+H,z+L)
   trim.quad(b,a,d,c,color,foot,top,k,W,H)
   trim.quad(a,e,h,d,color,foot*.6,top*.79,k)
   trim.quad(f,b,c,g,color,foot*.68,top*.87,k)
   trim.quad(d,h,g,c,color,top*.89,top,k)
   trim.quad(a,b,f,e,color,foot*.42,foot*.48,k)
   ends.push(trim.indices.length)
 }
 // Articulated parapet. The small slab offsets cast individual shadows;
 // the darker inner barrel catches the cold fill from the valley below.
 const cross=[
  [-18,-32,0xa0978c,.49],[-17,-35,marble,.69],[-16,-35,cream,1.18],
  [-14,-32,0xbab1a5,.64],[-13,-32,0x6d6766,.66],[-11,-33,cream,1.14],
  [-8,-33,marble,.91],[-8,-32,0x645551,.72],[6,-32,wall,1.05],
  [6.5,-33,0xb9a688,.58],[8,-33,cream,1.21],[8,-31,marble,.82],
  [12,-31,wall,.94],[12.6,-34,0x988979,.55],[14,-34,cream,1.28],
  [14,-28,marble,.7],[14,-23,0xaf9c82,.68],[16,-20,wall,.81],
  [21,-7,0xad9980,.84],[24,16,0x97836c,.76],[18,36,marble,.85],
  [9,36,wall,.89],[-14,37,marble,.78],[-22,24,0x75685a,.46],
  [-23,-14,0x7d7260,.38],[-21,-28,0x64594b,.44],[-18,-32,0x8b7861,.48]
 ]
 const N=144
 for(let i=0;i<N;i++){
  const d=-end+i*2*end/N,e=d+2*end/N
  for(let j=1;j<cross.length;j++){
   const [h,z]=cross[j-1],[H,Z,c,ao]=cross[j]
   // Re-use identical vertices for the collision mesh, changing only
   // the surface coordinates for the wide, traditionally dressed courses.
   const face=j===8||j===11||j===21
   const start=b.surface.length
   b.quad(at(d,h,z),at(e,h,z),at(e,H,Z),at(d,H,Z),c,ao*.88,ao,face?10.5:10)
   if(face){
    const u=d+end,v=e+end
    for(const [idx,x,y] of [[0,u,h],[3,v,h],[6,v,H],[9,u,H]]){
      b.surface[start+idx]=x;b.surface[start+idx+1]=y
    }
   }
  }
  if(abs(d)<489){
   const span=e-d
   // Short solid screens, spaced capstones and tiered stone brackets.
   // Every fourth bay sits over a deeper pier.
   const pier=i%4===0,pale=0xe4dac5
   mould(at,(d+e)/2,14.02,-32.46,span,.79,1.19,pale,.42,.88)
   mould(at,d+span*.5,14.32,-32.29,.83,1.96,.76,cream,.53,1.17)
   mould(at,d,16.35,-33.11,1.74,.77,2.16,pale,.47,1.22,10,.78)
   if(pier){
    mould(at,d,-15.47,-35.43,3.05,7.58,4.14,marble,.48,.97,10,1.37)
    mould(at,d,-10.15,-35.91,4.44,1.89,4.84,cream,.62,1.04)
    mould(at,d,-8.76,-34.26,2.48,15.65,2.99,marble,.56,.96)
    mould(at,d,-7.58,-34.73,1.38,11.9,.71,cream,.52,.92)
    mould(at,d,-9.22,-35.92,3.74,3.64,2.46,pale,.47,1.18,11.35)
    mould(at,d,1.92,-35.21,3.21,3.02,1.45,pale,.66,1.16,11.35)
    mould(at,d,4.71,-34.98,3.54,1.6,3.23,pale,.55,1.14,10,1.27)
    mould(at,d,16.91,-32.78,1.12,1.15,1.57,cream,.62,1.14,10,.37)
   }
   mould(at,d,-19.24,-34.09,1.84,3.12,3.84,marble,.34,.87,10,1.61)
   if(i%4===1||i%4===2){
    const x=d+span*.51
    mould(at,x,-13.54,-33.8,2.04,5.47,2.1,0x54453c,.21,.55,9)
    mould(at,x,-9.05,-34.85,2.66,.92,1.93,cream,.48,1.09,10,1.19)
    mould(at,x,-13.68,-34.22,2.46,.75,1.85,marble,.41,1.)
   }
   if(!pier){
    mould(at,d,2.65,-33.95,1.01,3.54,2.43,marble,.34,.72,10,1.76)
   }
  }
  const rail=(h,z,w,k,c)=>b.bar(at(d,h,z),at(e,h,z),w,k,c)
  rail(16.1,-32,1,1,cream)
  b.bar(at(d,13,-32),at(d,17,-32),1.35,1.32,cream)
  if(i%2===0) b.bar(at(d,-13,-32.6),at(d,13,-32.6),1.18,1.57,marble)
  for(const h of [-8,6])b.bar(at(d,h-1,-33),at(d,h+1,-33),2.4,1.7,cream)
 }
 // A second flight of towers recedes above the front parapet. Deep
 // continuous buttresses fill the gap behind the inverted pagodas.
 function run(d,e,low,high,z0,z1,col,shade=.73){
   const side=(u,v,q,r,k)=>b.quad(at(d,u,v),at(e,u,v),at(e,q,r),at(d,q,r),col,k,shade,10)
   side(low,z0,high,z0,shade*.67);side(high,z0,high,z1,1)
   side(low,z1,low,z0,shade*.47);side(high,z1,low,z1,.61)
   for(const x of [d,e])b.quad(at(x,low,z0),at(x,low,z1),at(x,high,z1),at(x,high,z0),col,.61,shade,10)
 }
 const lowPines=[]
 for(let i=-53;i<=52;i++){
  const d=i*14,lo=abs(d)
  const h=lo<225?20:18+4*sin(d*.035)**2
  run(d,d+14,11,h,-18,26,marble,.89)
  run(d,d+14,h-2,h,-20,-16,cream,1.36)
  run(d,d+14,-27-9*sin(d*.27)**2,-16,-10,24,0x615f55,.87)
  if(abs(d)>102&&i%2){
    const level=-37-15*cos(d*.07)**2
    run(d-4,d+20,level,-24,-4+5*cos(d*.17),36,0x847f6c)
    run(d-5,d+21,level-2,level,-5,38,0x8e8a73,.68)
    if(abs(d)>147&&abs(d)<482){
      lowPines.push([d+9,level-2,4,i])
      if(i%6===1||i%6===-1)lowPines.push([d+2,level-2,12,-i])
    }
  }
 }
 // Small corner towers, watch rooms and shadowed colonnades. Reuse the
 // local carpenter's roof profile, then rotate the complete structure.
 function court(d,z,polarity,w,h,kind=0,bench=null){
  const i=b.points.length,mark=b.ranges.length,indices=b.indices.length
  const tower=kind>0,imperial=kind===2,D=w*(imperial?.49:.74)
  const core=w*.68
  const outward=polarity===1
  const base=outward?(z<0?20:24):imperial?29:30
  // The side towers stand on level rock-cut terraces. Only the upper
  // parapet and the hanging city use the tangent of the arch as a floor.
  const P=bench?(x,y,Z)=>[bench[0]+x,bench[1]+y,z+Z]:(x,y,Z)=>at(d+x,polarity*(base+y),z+Z)
  const strength=outward?.85+.071*cos(d*.19):.75+.066*sin(d*.117)
  const ash=outward?wall:0xc4b395
  const rise=imperial?19:h*(bench?.37:.64)
  const block=(x,y,Z,W,H,L,c,ao=.73,k=10)=>b.brick(x,y,Z,W,H,L,c,ao,k)
  block(0,(rise-7)*.5,0,w*.75,rise+8,D*.81,ash,.56)
  if(z>52&&!bench)block(0,-6,-D*.42,w*.69,16,D*.72,ash,.57)
  block(0,rise-.14,0,w*.8,h*.10,D*.87,marble)
  if(imperial){
   for(const s of sides){
    block(s*w*.204,rise+h*.43,0,w*.276,h*.86,D*.67,0xb93320,.88,3)
    block(s*w*.204,rise+h*.05,0,w*.30,h*.12,D*.71,marble)
    for(const X of [.07,.34])block(s*w*X,rise+h*.46,-D*.347,w*.026,h*.84,1.6,0x712316,.7,9)
   }
   block(0,rise+.81*h,0,w*.73,h*.11,D*.72,0x902e1d,.68,3)
   block(0,rise+.876*h,0,w*.82,h*.038,D*.84,cream)
  }else{
   block(0,rise+h*.32,0,core,h*.66,D*.64,ash)
   const Z=-D*.34
   block(0,rise+h*.49,Z,w*.65,h*.19,1.4,shadow)
   for(let j=-2;j<=2;j++)block(w*j*.13,rise+h*.48,Z-.83,w*.047,h*.25,1.31,ash)
   block(0,rise+.678*h,0,w*.79,h*.082,D*.74,marble)
  }
  const y=rise+h*(imperial?.91:.73)
  if(tower){
   block(0,y+.11*h,0,w*.68,h*.24,D*.68,tile,.61,9)
   for(let j=-4;j<=4;j++)block(w*j*.087,y+.13*h,-D*.37,w*.018,h*.26,D*.076,lacquer,.74,9)
   block(0,y+.235*h,0,w*.8,h*.066,D*.78,bronze)
  }
  const fascia=y+(tower?h*.294:0)
  const roofStart=b.points.length
  roof(b,0,fascia,0,w,D,h*(imperial?.32:tower?.425:.503),imperial?1:tower||bench?.5:0,true)
  if(bench||abs(d)<496&&z<11){
   // A few complete bracket sets are more legible at six hundred metres
   // than many roof ribs. Tie every projecting head into the shadow beam.
   const ledge=(...v)=>mould(P,...v)
   const f=-D*.47,top=fascia-.065*h,scale=imperial?1.91:tower?1.42:.86
   const lamp=imperial||tower?0xbd7340:0xbb9159
   ledge(0,top-1.41*scale,f,w*.826,1.3*scale,-f*.42,0x342629,.33,.84,9)
   ledge(0,top-.37*scale,f-.19,w*.902,.46*scale,1.19,lamp,.49,1.08,8)
   const bays=imperial?8:tower?6:4
   for(let j=-bays/2;j<=bays/2;j++){
    const X=w*j*.797/bays
    ledge(X,top-2.09*scale,f-.28,1.08*scale,1.63*scale,-f*.42,0x772c20,.44,.88,9,1.34)
    ledge(X,top-1.26*scale,f-.6,2.41*scale,.63*scale,1.37*scale,lamp,.42,.89,8,1.47)
   }
   // Paper lantern panels sit between the front timbers of each bay.
   for(let j=-bays/2;j<bays/2;j++){
     if(cos(d*.26+j*3.6)<-.36)continue
     const x=w*(j+.5)*.682/bays
     if(imperial)ledge(x,y+h*.047,-D*.383,w*.032,h*.076,D*.068,0x6c4828,.43,.66,12)
     else ledge(x,rise+h*.452,-D*.34-.763,w*.287/bays,max(.91,h*.091),.42,0x896543,.54,.71,12)
   }
   // Alternating plinths carry a second valance. Narrow white stone
   // bars project in front of the recessed painted wood.
   const major=imperial||tower||cos(d*.118)>.18
   if(major){
    ledge(0,rise-h*.095,-D*.457,w*.828,h*.077,D*.22,0x786550,.46,.82)
    ledge(0,rise-h*.026,-D*.481,w*.866,h*.052,D*.222,cream,.52,1.17)
    for(const sign of sides){
     ledge(sign*w*.327,-1,-D*.432,w*.054,rise+1,D*.197,marble,.64,1.06)
     if(!imperial)ledge(sign*w*.304,rise+.08*h,-D*.372,w*.036,h*.601,D*.153,0x984129,.51,.91,9)
    }
   }
   if(major&&outward){
    // Deep projecting lip with an upswept profile on the larger watch rooms.
    const verge=(j,dy,depth)=>P(w*j*.143,rise+.206*h+dy+.094*h*(j/3)**4,-D*depth)
    for(let a=-3;a<3;a++){
      const A=verge(a,0,.486),B=verge(a+1,0,.486)
      trim.quad(A,B,verge(a+1,.134*h,.317),verge(a,.134*h,.317),tile,.67,.91,9)
      trim.quad(verge(a+1,-.057*h,.486),verge(a,-.057*h,.486),A,B,bronze,.5,1.14,8)
      trim.quad(verge(a,-.057*h,.486),verge(a+1,-.057*h,.486),verge(a+1,0,.295),verge(a,0,.295),shadow,.71,.42,9)
    }
    ends.push(trim.indices.length)
   }
   if(imperial){
    // Timber gallery in relief below the crown. Paired end porches
    // stay outside the real through-opening between the red leaves.
    ledge(0,1,-D*.434,w*.737,rise*.61,D*.106,0x382e2a,.47,.84,9)
    ledge(0,rise*.651,-D*.463,w*.821,1.61,D*.147,cream,.46,.97)
    for(let n=-6;n<=6;n++){
      const x=w*.057*n
      ledge(x,1.93,-D*.471,1.46,rise*.589,D*.14,0xe0cfad,.44,1.18)
      ledge(x,2.6,-D*.489,2.92,1.38,D*.14,0xd8baa0,.53,.93,10,.7)
      if(n%3===0)ledge(x,rise*.72,-D*.482,3.21,3.14,D*.095,cream,.62,1.19,11.35)
    }
    ledge(0,rise+h*.786,-D*.42,w*.818,h*.049,D*.15,0x422621,.32,.79,9)
    for(const sign of sides){
     for(let n=0;n<6;n++){
      ledge(sign*w*(.057+.06*n),rise+h*.101,-D*.418,w*.014,h*.103,D*.047,marble,.64,1.1)
     }
     ledge(sign*w*.206,rise+h*.19,-D*.426,w*.328,h*.024,D*.059,cream,.69,1.23)
     for(let a=0;a<4;a++){
      const x=sign*w*(.092+a*.076)
      ledge(x,rise+h*.137,-D*.379,w*.018,h*.646,D*.078,0x8e2817,.52,1.18,9)
      ledge(x,rise+h*.148,-D*.39,w*.027,h*.047,D*.098,bronze,.44,1.25,8)
     }
     ledge(sign*w*.205,rise+h*.068,-D*.414,w*.331,h*.071,D*.18,cream,.57,1.22)
     ledge(sign*w*.21,rise+h*.701,-D*.381,w*.319,h*.077,D*.094,0xbe5b30,.41,.99,9)
    }
    ledge(0,rise+h*.824,-D*.407,w*.79,h*.058,D*.097,bronze,.59,1.16,8)
   }
  }
  if(!tower&&z>0&&!bench){b.ranges.length=mark;b.ranges.push(indices,b.indices.length,58)}
  for(let j=i;j<b.points.length;j+=3){
   const X=b.points[j],Y=b.points[j+1],Z=b.points[j+2]
   const p=P(X,Y,Z)
   const overhang=1-.47*max(0,1-abs(Y-fascia+h*.08)/(h*.395))
   const foot=Y<rise+.4?.82:1
   const fill=strength*(Y<fascia&&Z<0?overhang:1)*foot
   if(j>=roofStart){
    // Slate hips with pale fired-clay ends. Leave only a trace of bronze
    // in the ridge caps, especially on the little gatehouse roofs.
    if(b.surface[j+2]===1){
     b.colors[j]*=1.04;b.colors[j+1]*=1.22;b.colors[j+2]*=1.35
    }else if(b.surface[j+2]===7){
     const v=b.colors[j]*.84
     b.colors[j]=v;b.colors[j+1]=.83*v;b.colors[j+2]=.62*v
     b.surface[j+2]=8
    }
   }
   for(let k=0;k<3;k++){
    b.points[j+k]=p[k]
    b.colors[j+k]*=fill
   }
  }
 }
 // A bridge, a hill fort and an upside-down canal town meet at the
 // crown. Spacing follows the length of each court, not an even clock.
 court(0,-6,1,35,14,1)
 for(const s of sides){
  for(const [d,w,h] of [[29,16,8],[63,29,10],[91,17,9],[126,31,15],[163,18,9],[195,25,12]])
    court(s*d,-6,1,w,h,d===126?1:0)
  for(const [d,w,h] of [[44,18,10],[102,25,12],[162,37,17]]){
    court(s*d,18,1,w,h,d===162?1:0)
  }
 }
 // Retaining walls follow the same bent, solid spine as the road. Their
 // lower edges sit inside it. Wall, landing and room are all solid.
 const terraces=[
  [209,240,294,28,10],[240,276,266,29,12],[276,338,241,64,18],
  [338,368,187,27,11],[368,389,153,18,8],[389,425,122,36,15],
  [425,454,85,24,10],[454,486,55,25,11],[486,534,23,41,14],[534,578,-8,34,11]
 ]
 function bed(x){
  let low=0,high=end
  for(let i=0;i<14;i++){
   const m=(low+high)*.5
   if(at(m,9,0)[0]>x)high=m
   else low=m
  }
  return at(low,9,0)[1]
 }
 for(const sign of sides)for(let i=0;i<terraces.length;i++){
  const [xa,xb,level,W,H]=terraces[i],w=xb-xa,X=sign*(xa+xb)*.5
  const Y=level+(sign<0?6*cos(i*2.16):0),Z=sign*19+(i<2?-14:10)+4.3*cos(i*2.3)
  const z1=Z+56,edge=W>34
  const lo=sign>0?xa:-xb,hi=sign>0?xb:-xa
  const y0=min(Y-15,bed(abs(lo))-3),y1=min(Y-15,bed(abs(hi))-3)
  const base=[lo,y0,Z],foot=[hi,y1,Z],a=[lo,Y,Z],c=[hi,Y,Z]
  const backA=[lo,y0,z1],backC=[hi,y1,z1],A=[lo,Y,z1],B=[hi,Y,z1]
  const ash=i%3===0?0xc7b9a5:0xd7cab4
  const dress=(aa,bb,cc,dd,front=true)=>{
    let j=b.surface.length
    b.quad(aa,bb,cc,dd,ash,.44,.97,10.5)
    for(const p of [aa,bb,cc,dd]){
     b.surface[j]=front?p[0]:p[2];b.surface[j+1]=p[1];j+=3
    }
  }
  dress(foot,base,a,c);dress(backA,backC,B,A)
  dress(base,backA,A,a,false);dress(backC,foot,c,B,false)
  b.quad(a,A,B,c,marble,.76,.87,10,w,56)
  b.quad(foot,backC,backA,base,shadow,.52)
  b.brick(X,Y-.32,Z+27.5,w+.84,1.86,58.7,cream,.67,10)
  // A sill, inset arrow slits and corner piers cast deep side shadows.
  const T=(x,y,z)=>[X+x,Y+y,Z+z]
  const cornice=(...args)=>mould(T,...args)
  cornice(0,-3.35,-1.42,w+1.7,1.95,2.28,marble,.36,1.11,10,1.035)
  cornice(0,-1.98,-1.97,w+2.4,.76,2.55,cream,.68,1.15)
  const bays=edge?6:4
  for(let j=0;j<=bays;j++){
    const x=w*(j/bays-.5),height=Y-y0-(y1-y0)*j/bays
    const corner=j===0||j===bays
    if(corner){
      cornice(x,-height,-1.16,2.74,height-2.84,1.86,marble,.41,.94,10,.79)
      cornice(x,-6.8,-1.66,2.37,3.8,2.12,cream,.43,1.16,10,1.31)
    }else{
      cornice(x,-10.6,-.17,1.86,5.96,.41,0x282327,.48,.74,9)
      cornice(x,-5.52,-1.12,3.15,1.2,1.61,cream,.39,1.15,10,1.12)
      cornice(x,-11.13,-.88,2.42,.83,1.52,marble,.57,.91)
    }
    cornice(x,.52,-1.25,.96,2.96,1.45,cream,.49,1.16,10,.9)
  }
  cornice(0,.43,-1.03,w+.73,1.31,1.53,marble,.69,.95)
  cornice(0,2.48,-1.21,w+.88,.71,1.3,cream,.58,1.17)
  const station=sign*(243+i*46)
  court(station,Z+W*.37+5,1,W,H,edge?1:0,[X,Y+.65])
  if(i===2||i===5||i===8){
    b.brick(X,Y+5,Z+43,w*.92,12.5,22,marble,.77,10)
    court(station+8,Z+44,1,w*.66,H*.84,1,[X+sign*2.15,Y+11])
  }
 }
 // A second, lower return of the road links the terraces. The broad
 // stone flights sit in front of the upper keeps; risers, landing and
 // stair cheeks are geometry, so each run also works in profile.
 const roads=[[265,232],[295,212],[318,211],[350,149],[378,148],[401,95],[429,95],[458,42],[486,40],[524,-22],[549,-24]]
 for(const sign of sides)for(let j=1;j<roads.length;j++){
   const [l,yL]=roads[j-1],[r,yR]=roads[j]
   const z=sign*19-20+1.55*cos(j*2.7)
   const X=(l+r)/2,W=r-l,run=yL-yR,steps=run>15
   const A=sign*l,B=sign*r
   const top0=[A,yL,z],top1=[B,yR,z],back0=[A,yL,z+37],back1=[B,yR,z+37]
   const low0=[A,bed(l)-2,z],low1=[B,bed(r)-2,z]
   const backL=[A,low0[1],z+37],backR=[B,low1[1],z+37]
   const shade=j%3?0xcebda2:0xdbceb4
   if(low0[1]>yL)low0[1]=backL[1]=yL-8
   if(low1[1]>yR)low1[1]=backR[1]=yR-8
   const wall=(aa,bb,cc,dd,front=true)=>{
    let k=b.surface.length
    b.quad(aa,bb,cc,dd,shade,.37,.99,10.5)
    for(const v of [aa,bb,cc,dd]){
     b.surface[k]=front?v[0]:v[2];b.surface[k+1]=v[1];k+=3
    }
   }
   wall(low1,low0,top0,top1);wall(low0,backL,back0,top0,false)
   wall(backR,low1,top1,back1,false);wall(backL,backR,back1,back0)
   b.quad(top0,back0,back1,top1,marble,.72,.92,10)
   b.quad(low0,low1,backR,backL,shadow,.3)
   const P=(x,y,dz)=>[sign*(X+x),yL+(yR-yL)*(x/W+.5)+y,z+dz]
   mould(P,0,-2.29,-1.86,W,2.48,3.4,cream,.33,1.06)
   mould(P,0,-4.08,-.97,W,1.95,1.8,marble,.48,.87)
   const n=steps?Math.ceil(run/1.12):1
   for(let k=0;k<n;k++){
     const x0=W*(k/n-.5),x1=x0+W/n,h=run/n
     const a=P(x0,0,1),d=P(x0,0,19),e=P(x1,h,19),f=P(x1,h,1)
     b.quad(a,d,e,f,cream,.71,.94,10,W/n,18)
     b.quad(P(x1,0,1),P(x1,0,19),e,f,marble,.33,.81,10,18,h)
   }
   for(const dz of [0,20]){
     const a=P(-W*.5,1.34,dz),d=P(W*.5,1.34,dz)
     b.bar(a,d,1.74,3.12,cream,.93)
     b.bar(P(-W*.5,2.79,dz),P(W*.5,2.79,dz),2.36,.64,marble)
     const count=Math.round(W/5.6)
     for(let i=0;i<count;i++)mould(P,W*(i/count-.5),.1,dz-1.08,1.42,3.96,2.17,cream,.42,1.07)
   }
   if(!steps){
     const tall=j===4||j===8
     court(413+sign*X,z+11,1,W*.91,tall?12.4:9.1,tall?1:0,[sign*X,(yL+yR)/2])
     for(const s of sides){
      mould(P,s*W*.33,-28,-.92,2.12,25.74,1.46,marble,.36,.99,10,1.41)
      mould(P,s*W*.33,-9.4,-1.48,3.27,4.77,2.57,cream,.46,1.17,11.35)
     }
     for(let k=-1;k<=1;k++)mould(P,k*4.15,-10.3,-.27,1.76,5.28,1.25,shadow,.26,.8)
   }
 }
 // A larger inverted forecourt with layered side rooms and long pale
 // balconies. The open interval in the middle remains a real passage.
 for(const sign of sides){
  for(const [offset,w,h] of [[72,35,21],[113,28,13],[144,24,17],[178,32,12],[222,34,16],[283,22,11],[333,32,12],[401,27,11],[476,34,15]]){
    court(sign*offset-16,-1,-1,w,h,offset===72?1:0)
  }
  for(const [d,w,h] of [[59,28,24],[94,23,21],[129,27,17],[213,31,16],[305,34,11]]){
    court(sign*d-16,23,-1,w,h,d===94?1:0)
  }
 }
 court(-16,6,-1,98,43,2)
 // Narrow garden terraces emerge from the two supporting walls.
 // The lower returns run behind the road, preserving its open profile.
 const landings=[]
 for(const s of sides)for(const [X,Y,width] of [[344,121,29],[373,67,48],[415,12,37]]){
   const z=s*19-34
   const P=(x,y,dz)=>[s*(X+x),Y+y,z+dz]
   const k=Y===67?1:0,half=width*.5,H=Y-bed(X-half)+3
   const left=min(-2,-H),bottom=bed(X+half)-Y-2
   const q=[P(-half,left,0),P(half,bottom,0),P(half,0,0),P(-half,0,0)]
   const p=q.map(([x,y,z])=>[x,y,z+23])
   const dress=(a,c,e,f,side=false)=>{
     let j=b.surface.length
     b.quad(a,c,e,f,wall,.36,.85,10.5)
     for(const v of [a,c,e,f]){
       b.surface[j]=side?v[2]:v[0];b.surface[j+1]=v[1];j+=3
     }
   }
   dress(...q);dress(p[1],p[0],p[3],p[2])
   dress(q[0],q[3],p[3],p[0],true);dress(q[1],p[1],p[2],q[2],true)
   b.quad(q[3],q[2],p[2],p[3],cream,.88)
   b.quad(q[0],q[1],p[1],p[0],marble,.32)
   b.brick(s*X,Y,z+11,width+1.5,2.2,24,marble,.92,10)
   mould(P,0,-3,-1.35,width+2.1,2.1,2.7,cream,.41,1,10,1.04)
   mould(P,0,1,-.74,width,.9,2,marble)
   for(let i=-3;i<=3;i++)mould(P,i*width*.155,1,-1.03,1.22,2.98,1.68,cream,.49,1.13,10,.84)
   mould(P,0,3.2,-.87,width,.68,1.78,cream)
   if(k) court(s*X,z+12,1,27,13,1,[s*(X+7),Y+.99])
   else court(s*X,z+11,1,17,9,0,[s*(X+5),Y+.99])
   landings.push([P(-half+(k?12:4),1,4),s*(Y+X),k?6.85:5.5])
   if(k)landings.push([P(-half+14,.94,8),s*(Y*2+X),4.2])
 }
 // Windswept pines bend away from their roots. Overlapping fans of
 // needles have a bevelled, asymmetric rim and a darker underside.
 function pine(P,seed,r,up=false){
   const tilt=.7*sin(seed*5.2),tone=(seed&1)?0x364a34:0x414733
   const trunk=(x,y,z)=>P(x*r,y*r,z*r)
   const fork=trunk(-.32,1.15,-.29),end=trunk(tilt,2.68,-.57)
   b.bar(P(0,-.8,0),fork,r*.19,r*.18,tone)
   b.bar(fork,end,r*.135,r*.13,tone)
   for(let i=0;i<3;i++){
     const x=[-.91,.73,tilt][i],h=1.66+.53*i+.14*cos(seed*.82+i)
     if(i<2)b.bar(fork,trunk(x,h,-.59),r*.106,r*.09,tone)
     const tint=up?[0x324e38,0x506943,0x667b49]:[0x244033,0x375539,0x536646]
     const crown=(i===2?1.09:.84)*(.94+.17*sin(seed*2.45+i)),n=7
     b.seams.push(b.points.length/3,n,4)
     b.grid(n,3,(u,v,_,j)=>{
       const a=u*2*PI,rad=[.03,1,.74,.035][j]*crown*(1+.18*sin(a*3+seed*i))
       const l=cos(a)*rad,t=sin(a)*rad
       const y=h+.066*cos(a*2+i)*rad+.14*l+[ -.31,-.115,.165,.381 ][j]
       b.point(trunk(x+1.31*l,y,-.59+t),tint[i],.38+.76*v+.15*sin(a*2+seed),u,v,11)
     })
   }
 }
 const start=b.indices.length,mark=b.ranges.length
 for(const [[x,y,z],seed,r] of landings)pine((u,v,w)=>[x+u,y+v,z+w],seed,r,true)
 for(const [d,level,z,i] of lowPines){
   const P=(x,y,dz)=>at(d+x,level-y,z+dz)
   pine(P,i,5.53+1.75*cos(d))
 }
 for(let j=0;j<89;j++){
   const d=-483+j*10.87+3*sin(j*4.758)
   if(abs(d+16)<55||abs(d)>194||cos(d*.083)<-.65)continue
   // The roots emerge from the lower set of intersecting stone footings.
   const z=-4+4.3*cos(j*2.39),base=27+2*sin(d*.27)**2
   const P=(x,y,dz)=>at(d+x,-base-y,z+dz)
   pine(P,j,5.34+2.19*cos(d))
 }
 b.ranges.length=mark;b.ranges.push(start,b.indices.length,35)
 const stone=b.mesh(mat,'回天廊 / 玉阙')
 const carving=trim.mesh(mat,'回天廊 / 檐口与石栏')
 carving.castShadow=false;carving.receiveShadow=true
 const close=carving.geometry,sections=distantEaves(close,ends,group.position)
 const full=stone.geometry,far=farIndex(b,full,90),mid=farIndex(b,full,24)
 group.userData.updateLOD=(p,s)=>{
   state.aDusk.value=s?.night??0;state.dustSnow.value=s?.snow??0;state.rainGlass.value=s?.wetness??0
   const d=p.distanceTo(group.position)
   stone.geometry=d>820?far:d>684?mid:full
   carving.visible=d<762
   carving.geometry=d>684&&carving.visible?sections(p):close
 }
 stone.castShadow=false;stone.receiveShadow=true
 group.add(stone,carving);scene.add(group)
 return group
}
