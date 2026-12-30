import {Rig,Form,fromAsset,clamp,smooth,mix,chainWeights,palette,both,TAU} from './actors-rig.js'
import {finishSurface} from './actors-finish.js'
const {sin,cos,abs,PI}=Math
const {gold,bronze,ivory,dark}=palette
const chestnut=0x8f4030,ice=0xd7e4e9,ink=0x2b2931,soot=0x4d4651,sea=0x30585a,pearl=0xe8dfcb

// M01 source has an S-curved upright neck, but the flight posture carries
// the beak forward. Reproject the cross-sections onto a lower arc before
// fitting the joint chain, leaving the skull, crown and beak rigid.
function neckArc(p,i,x,y,z){
  const reach=smooth(y,3.17,3.414)*smooth(abs(x),.413,.284)
  if(!reach)return
  const skull=smooth(y,3.972,4.194)
  const mid=-1.898+.831*smooth(y,3.29,4.187)
  const off=z-mid
  const stepY=3.205+.298*(y-3.224)+.79*off
  const stepZ=-1.926-1.179*(y-3.224)+.305*off
  const targetY=stepY*(1-skull)+(y-.689)*skull
  const targetZ=stepZ*(1-skull)+(z-1.896)*skull
  p.setY(i,y+(targetY-y)*reach)
  p.setZ(i,p.getZ(i)+(targetZ-z)*reach)
}
// Find the saddle surface and the largest wing chord in the actual sculpt.
// Long tails and horns shift the bounds far away from the centre of mass.
export function measure(asset,k){
  if(!asset){
    const [h,w,d,back,neck,rear,depth]=[
      [],[1.9,7,4,1.19,-1.1,1,.33],[.75,4,4.7,.55,-1,1.1,.28],
      [1.73,.65,3.65,1.18,-.68,.58,.356],[2.8,1.76,2.33,1.516,-.576,.556,.38],
      [2.05,1.4,12,1.33,-2.57,9.43,.493]][k]
    return {h,w,d,back,neck,rear,depth,origin:0,wing:back-.15,bottom:back-2*depth}
  }
  const {h,w,d,parts}=asset
  let frontToe=100,backToe=-100,wingZ=0,wingY=0,wingCount=0
  for(const [g] of parts){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i)
      if(y<.07*h){frontToe=Math.min(frontToe,z);backToe=Math.max(backToe,z)}
      if(abs(x)>.34*w){wingZ+=z;wingY+=y;wingCount++}
    }
  }
  const origin=k===5?-.093*d:k===1?-.143*d:k===2?wingZ/Math.max(wingCount,1)-d*(k===1?.066:.045):(frontToe+backToe)*.5
  let back=0,bottom=h,left=100,right=-100
  const samples=[]
  for(const [g] of parts){
    const p=g.attributes.position
    g.translate(0,0,-origin)
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i)
      if(k===5){
        // Flatten only the projecting dorsal crest beneath the cinch.
        const f=smooth(abs(z),1.19,.43)
        const train=.041*smooth(z,.48,.88)*smooth(z,1.46,1.11)*smooth(y,2.17,2.53)
        p.setY(i,y-Math.max(0,y-2.401)*f*.963-train)
        p.setX(i,x*(1-.277*f*smooth(abs(x),.66,.388)))
      }else if(k===1){
        neckArc(p,i,x,y,z+origin)
        // The wing roots and keel need clearance for the rider's knees.
        const f=smooth(abs(z),1.17,.33)*smooth(abs(x),1.913,.467)*smooth(y,1.6,2.137)
        p.setX(i,x*(1-.388*f))
        const root=smooth(abs(p.getX(i)),.992,.502)*smooth(abs(z),.618,.294)
        p.setY(i,p.getY(i)-Math.max(0,p.getY(i)-3.102)*root)
      }else if(k===3||k===4){
        // Narrow the saddle channel at the rider's calves, blending into
        // the withers and haunch. Keep the joint positions of the legs.
        const channel=smooth(abs(z),.576,.231)*smooth(y,k===3?.337:.78,k===3?.67:1.08)
        p.setX(i,x*(1-(k===4?.228:.082)*channel))
        if(k===3)p.setZ(i,p.getZ(i)-.115*smooth(z,-.106,-.411))
      }
      if(abs(z)>.148)continue
      if(abs(x)<.149){samples.push(y);bottom=Math.min(bottom,y)}
      left=Math.min(left,x);right=Math.max(right,x)
    }
  }
  samples.sort((a,b)=>a-b)
  back=samples[Math.floor(samples.length*.974)]||h*.68
  if(k===1)back=3.146
  if(k===5)back=2.414
  const depth=k===1?.362:k===5?.334:clamp((right-left)*.5,.22,.455)
  return {h,w,d,back,neck:frontToe-origin,rear:backToe-origin,depth,origin,wing:wingY/Math.max(wingCount,1),bottom}
}
function wingBones(r,m,k){
  const sides={},{w,back,wing}=m
  for(const s of both){
    const root=r.bone('rootWing'+s,.247*s,back-.179,0,0)
    const mid=r.bone('carpal'+s,.208*w*s,(back+wing)*.5-.035,0,root)
    const tip=r.bone('tip'+s,.341*w*s,wing,0,mid)
    sides[s]=[0,root,mid,tip]
  }
  const standing=k===1&&m.h>3
  const neck=r.bone('neck',0,standing?3.122:back-.176,standing?-1.014:-.39,0)
  const head=r.bone('beak',0,standing?3.465:back+.126,standing?-2.149:-1.14,neck)
  const foot=r.bone('feet',0,standing?1.778:back-.41,.16,0)
  const chain=[0],stop=m.d*.5-m.origin
  for(let i=0;i<5;i++)chain.push(r.bone('tail.'+i,0,back-.274,(i+1)*stop/6,chain[i]))
  function wingWeight(x,y,z){
    const a=abs(x),id=sides[x<0?-1:1],r=.5*w
    if(standing){
      if(z<-.717&&a<.356){
        if(z< -1.722)return mix(neck,head,smooth(-z,1.744,2.347))
        return mix(0,neck,smooth(-z,.717,1.692)*smooth(y,2.892,3.304))
      }
      // Below the keel, the leg shells end at z=.537 m. The first
      // hanging plumes start at .571 m. Keep the entire feather free.
      if(y<1.928&&z<.552)return mix(0,foot,smooth(y,1.922,1.474))
      if(z>.534)return chainWeights(chain,(z-.534)/(stop-.534))
      if(a>.417)return a<.847?mix(0,id[1],smooth(a,.417,.847)*smooth(z,.54,.185)):a<r*.46?mix(id[1],id[2],smooth(a,r*.28,r*.46)):mix(id[2],id[3],smooth(a,r*.532,r*.78))
      return 0
    }
    if(k===2){
      // The manta's trailing edge extends well past the root of the
      // tail. A transverse cutoff tears a line through both fins.
      // Keep the saddle locked. From the throat forward, transfer the
      // ventilating nose lobes to the two existing forebody pivots.
      if(z<-.49&&a<.739){
        const span=smooth(a,.739,.354),amount=smooth(z,-.49,-1.335)*span
        const lip=smooth(z,-1.24,-1.589),fin=smooth(a,.41,.739)
        const edge=fin*(1-amount)
        return [0,(1-edge)*(1-amount),id[1],edge,neck,amount*(1-lip)*(1-edge),head,amount*lip*(1-edge)]
      }
      if(a<.41)return chainWeights(chain,(z-.651)/(stop-.651)*smooth(a,.41,.185))
      if(a<.739)return mix(0,id[1],smooth(a,.41,.739))
      if(a<1.02)return mix(id[1],id[2],smooth(a,.739,1.02))
      return mix(id[2],id[3],smooth(a,1.02,1.61))
    }
    if(a>.26)return a<.487?mix(0,id[1],smooth(a,.26,.487)):a<r*.46?mix(id[1],id[2],smooth(a,r*.28,r*.46)):mix(id[2],id[3],smooth(a,r*.532,r*.78))
    if(k===1&&z<-.35)return z<-1.01?mix(neck,head,smooth(-z,1.01,1.38)):mix(0,neck,smooth(-z,.35,.71))
    if(k===1&&y<back-.59&&z>.09)return mix(0,foot,smooth(y,back-.59,back-.77))
    return chainWeights(chain,(z-.426)/(stop-.426))
  }
  function animate(s,wave,drive,air){
    const t=s.t,cycle=wave*1.46,stroke=cycle+.191*sin(cycle-.68)
    const climb=clamp(s.pitch||0,-.69,.69),power=smooth(climb,-.12,.52)
    const bank=clamp(s.bank||0,-.48,.48)
    const glide=smooth(drive,.43,.98)*(1-power*.83)
    const fast=glide*(.48+.52*smooth(sin(wave*.267+.46),-.44,.62))
    for(const a of both){
      const [,root,mid,tip]=sides[a],J=r.joints
      const bias=clamp((s.bank||0)*a,-.56,.56)
      if(k===1){
        const amp=(1-.75*fast)*(.39+.226*air+.033*power)
        J[root].rotation.set(.026*cos(stroke),-.048*a*sin(stroke),a*((standing?-.281:.058)+amp*sin(stroke)+bias*.25))
        J[mid].rotation.z=a*(.013+.245*cos(stroke+2.9)*(1-.58*fast)+.047*power)
        J[tip].rotation.set(.062*cos(stroke-1.59),a*.067*cos(stroke-.61),a*(.08+.177*sin(stroke-1.67)-.14*bias))
      }else{
        const fin=wave-.26*bias
        J[root].rotation.z=a*(.084+(.256-.06*fast)*sin(fin)+bias*.155)
        J[mid].rotation.set(.053*cos(fin-.89),0,a*(.172*sin(fin-.98)+.039))
        J[tip].rotation.set(.093*cos(fin-1.72),0,a*(.238+.053*drive)*sin(fin-1.66))
      }
    }
    r.joints[neck].rotation.set((standing?-air*.093:-drive*.213)+.067*sin(2*t),.073*sin(1.156*t),0)
    r.joints[head].rotation.x=(standing?air*.12:drive*.145)+.041*cos(t*2.72)
    r.joints[head].rotation.y=.18*(s.bank||0)+.069*(1-drive)*sin(1.38*t-.83)
    r.joints[head].rotation.z=.031*(1-drive)*cos(1.19*t)
    if(k===2){
      r.joints[neck].rotation.set(-.085*climb+.037*sin(wave+.74),.10*bank,-.043*bank)
      r.joints[head].rotation.set(.041*sin(wave-.52),.074*bank,.022*cos(wave))
    }
    r.joints[foot].rotation.x=-air*(standing?1.354:.13)+.056*sin(t)
    for(let j=1;j<chain.length;j++)r.joints[chain[j]].rotation.set(
      .062*sin(wave-j*.69)-(standing&&j<3?.131*air:0)-.042*climb,
      .072*cos(wave*.83-j*.5)-bank*(k===1?.105:.185),.033*bank)
    // Upstroke and body compression are coupled across the rider and mount.
    return air*(.078+(k===1?-.092*(1-.72*fast)*sin(stroke-.51):.051*cos(wave-.41)))+(k===2?.125:0)
  }
  return {bind:wingWeight,animate}
}
function crane(d,bind,m){
  const white=0xfff9eb,H=m.back
  d.oval(white,0,0,H-.34,.085,.414,.367,.951,22,14)
  d.path(white,(u,p)=>bind(p.x,p.y,p.z),[[0,H-.24,-.26,.367],[0,H-.21,-.758,.229],[0,H-.104,-1.15,.125],[0,H+.162,-1.42,.111],[0,H+.27,-1.56,.107]],14,20)
  const neck=bind(0,H+.24,-1.5)
  d.oval(ink,neck,0,H+.27,-1.589,.121,.128,.228,14,8)
  d.oval(0xc33f20,neck,0,H+.343,-1.579,.111,.077,.163)
  d.path(0x875130,neck,[[0,H+.233,-1.713,.066],[0,H+.232,-2.14,.001]],10)
  for(const s of both){
    d.oval(gold,neck,.11*s,H+.288,-1.626,.014)
    d.path(white,(_,p)=>bind(p.x,p.y,p.z),[[0,H-.279,-.02,.287],[.66*s,H-.082,-.004,.316],[1.69*s,H+.319,-.13,.266],[2.54*s,H+.55,-.17,.143],[3.505*s,H+.81,.187,.004]],12,26,2.04)
    for(let j=0;j<3;j++)for(let i=0;i<21-j*2;i++){
      const f=i/(20-j*2),x=.25+f*(2.57-j*.12),y=H-.115+.752*f+j*.076,z=.35-.35*f-j*.139
      const end=x+.193+f*.476
      d.path([0xf3e1d2,0xfde8d2,0xfffaec][j],(_,p)=>bind(p.x,p.y,p.z),
        [[x*s,y,z,.115],[(x+end)*.5*s,y+.006,z+.396,.138],[end*s,y+.016+.093*f,z+(.885-.187*j)*(1-f*.39),.006]],8,8,.25)
    }
    const knee=bind(0,.41,1)
    d.path(0x584440,knee,[[.155*s,H-.56,.373,.058],[.168*s,H-.689,1.041,.033],[.184*s,H-.726,1.936,.017]],7)
    d.oval(0x6cbaba,knee,.184*s,H-.702,1.545,.044,.043,.096)
    for(let j=0;j<4;j++)d.path(ink,(_,p)=>bind(p.x,p.y,p.z),[[j*.031*s,H-.175,.375,.124],[.186*s,H-.103,.915,.13],[(.3+.08*j)*s,H-.126+j*.067,1.75-.068*j,.003]],8,8,.65)
  }
}
function manta(d,bind,m){
  const navy=0x15295a,H=m.back
  function body(u,v){
    const x=(u-.5)*4,w=abs(x)/2,l=Math.pow(1-w,.74)
    const y=H-.265+w*.11+w**4*.185+.248*(1-w)**2*cos(v*TAU)
    const z=.022+.273*w*w+1.27*l*sin(v*TAU)
    return [x,y,z,bind(x,y,z)]
  }
  d.grid(48,39,(v,u,i,j)=>{
    const [x,y,z,b]=body(u,v)
    const col=abs(v-.5)<.217?ivory:abs(v-.5)<.248?gold:navy
    d.point(col,x,y,z,b,.87+.169*cos(v*TAU))
  })
  for(const s of both){
    for(let j=0;j<3;j++){
      const p=[]
      for(let i=0;i<21;i++){
        const [x,y,z,b]=body(.5+s*(.061+i*.021),j*.113+.037*sin(.34*i))
        p.push([x,y+.009,z,.006,b])
      }
      d.path(gold,0,p,5)
    }
    d.oval(ink,0,.243*s,H-.14,-.895,.082,.057,.079)
    d.oval(gold,0,.243*s,H-.135,-.964,.037,.038,.017)
    d.path(0x435687,0,[[.343*s,H-.227,-.716,.119],[.416*s,H-.234,-1.076,.093],[.563*s,H-.326,-1.405,.014]],10,11)
  }
  d.path(navy,(_,p)=>bind(p.x,p.y,p.z),[[0,H-.268,.763,.104],[0,H-.241,1.468,.042],[0,H-.175,2.171,.017],[0,H+.17,2.895,.007]],10,21)
  const bulb=bind(0,H,2.895)
  d.oval(gold,bulb,0,H+.071,2.895,.036,.103,.036)
  d.oval(0xffb764,bulb,0,H-.043,2.895,.094,.123,.094)
}
// Sample the support curve of each real sole in its sagittal plane once.
// At runtime only the four small sets of extremal points participate.
function soleProfile(asset,side,front){
  const points=new Map(),low=new Float32Array(15).fill(Infinity)
  if(!asset)return []
  for(const [g] of asset.parts){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>.097||side*x<0||front!==(z<0))continue
      for(let j=0;j<15;j++){
        const distance=y-z*(j-7)*.105
        if(distance<low[j]){low[j]=distance;points.set(j,{y,z})}
      }
    }
  }
  return [...points.values()]
}
function paws(r,m,k,asset){
  const {neck,rear,back,w,d,origin}=m,H=back,J=r.joints,limbs=[]
  const n=r.bone('neck',0,H-.158,neck,0)
  const h=r.bone('head',0,H+.282,neck-.158,n)
  const stop=d*.5-origin
  const tail=[0],deer=k===4,plume=deer&&!!asset
  const liftAngles=deer?[0,.527,.273,.151,.089,.041]:[0,.395,.149,.024,-.103,-.097]
  // Centreline of the actual hanging plume, from dock to tuft. The
  // five bind pivots must descend through the mesh before we lift it.
  const axis=plume?[[1.364,.844],[1.208,.878],[1.05,.889],[.888,.958],[.729,1.018]]:null
  for(let j=0;j<5;j++)tail.push(r.bone('tail'+j,0,axis?axis[j][0]:H-.208,axis?axis[j][1]:rear+(stop-rear)*j/5,tail[j]))
  for(const front of [true,false])for(const s of both){
    const x=.199*s,z=front?neck+.152:rear-.217,thigh=r.bone('shoulder.'+front+s,x,.721*H,z,0)
    const knee=r.bone('knee.'+front+s,x,H*.37,z+(front?.028:.04),thigh)
    const foot=r.bone('hoof.'+front+s,x,H*.126,z+(front?-.014:.121),knee)
    limbs.push({s,front,thigh,knee,foot,sole:soleProfile(asset,s,front)})
  }
  function bind(x,y,z){
    if(y>H+.012&&z<.17){
      const a=smooth(y,H+.012,H+.312)
      const amount=smooth(z,-.298,neck+.139)
      return [0,(1-amount)*(1-a),n,amount*(1-a),h,a]
    }
    if(y>.762*H&&z<.17)return mix(0,n,smooth(y,.762*H,H+.012)*smooth(z,-.298,neck+.139))
    if(plume){
      // The air gap between the plume and the hocks curves in profile.
      // Assign each entire cross-section including its inner strands;
      // never taper the influence across the surface of a leg.
      const split=.714+Math.max(0,.969-y)*.596
      if(z>split&&y>.48){
        const dock=smooth(z,.714,.859)
        const root=1-(1-dock)*smooth(y,1.011,1.234)
        return chainWeights(tail,clamp((1.426-y)/.792)*root)
      }
    }else if(z>rear+.078)return chainWeights(tail,(z-rear-.078)/Math.max(.14,stop-rear-.078))
    const L=limbs[(z<(neck+rear)*.5?0:2)+(x<0?0:1)]
    const leg=deer?1:smooth(z,rear+.134,rear+.038)
    // A soft midline prevents left and right thigh rotations from
    // splitting the continuous belly surface.
    const seam=smooth(abs(x),.002,deer?.153:.235)
    const join=deer?smooth(y,.442,.805):smooth(y,.14,.45)
    const strain=smooth(y,.695*H,.312*H)*smooth(abs(z-(neck+rear)*.5),.016,.31)*leg*(1-(1-seam)*join)
    const heel=smooth(y,.414*H,.267*H),foot=smooth(y,.139*H,.074*H)
    return [0,1-strain,L.thigh,strain*(1-heel),L.knee,strain*heel*(1-foot),L.foot,strain*heel*foot]
  }
  let stride=0
  function animate(s,wave,drive,air){
    const raw=s.speed||0
    const speed=Math.min(7.6,!s.flying&&Number.isFinite(s.gaitVx)&&Number.isFinite(s.gaitVz)?Math.hypot(s.gaitVx,s.gaitVz):raw)
    const ground=clamp(speed*.66)
    const gallop=smooth(speed,2.7,6.8)
    // Ground gait parameter in radians. Match the stance interval to
    // actual travel, so the sole stays planted right up to the breakover.
    const stance=1.56-.462*gallop,half=deer?.372+.059*gallop:.246+.053*gallop
    const rate=Math.max(3.65,speed*stance/half)
    const distance=speed/rate
    const direction=!s.flying&&s.gaitVx*sin(s.yaw)+s.gaitVz*cos(s.yaw)>.08?-1:1
    const climb=clamp(s.pitch||0,-.64,.64),bank=clamp(s.bank||0,-.48,.48)
    stride+=s.dt*(rate*(1-air)+air*(3.737+drive*1.376+.58*climb))
    for(const {s:a,front,thigh,knee,foot,sole} of limbs){
      const f=front?1:-1,phase=stride+(front?0:1.56+1.31*air)+(a>0?PI-(PI-.836)*air:0)
      const thrust=sin(phase-.083*sin(2*phase))
      const pelvis=r.start[thigh],hoof=r.start[foot]
      const u=phase%TAU-PI,free=Math.max(0,(abs(u)-stance)/(PI-stance))
      const swing=sin(free*PI*.5)**2
      // C1 cubic retrace on the swing half, with a flat velocity through contact.
      const arc=u-Math.sign(u)*PI*free*free*(1.5-.5*free)
      const dz=direction*distance*arc
      const legHeight=pelvis.y-hoof.y,offset=hoof.z-pelvis.z
      const shoulder=Math.atan2(offset,legHeight)-Math.asin(clamp((offset+dz)/Math.hypot(legHeight,offset),-.71,.71))
      const tuck=-f*ground*swing*(deer?.45:.34)
      const reach=front?(deer?.683:.669):-(deer?.593:.422)
      const sweep=front?(deer?.285:.212):(deer?.213:.137)
      const bend=front?-.239:deer?-.5:-.306
      const flex=front?.259:deer?.165:.132
      const trail=front?.183:deer?-.235:-.164
      J[thigh].rotation.set((1-air)*(shoulder-.38*tuck)+air*(reach+sweep*thrust+.079*climb+.062*bank*a),
        0,air*(a*(front?.014:deer?.041:.083)-.095*bank))
      J[knee].rotation.x=(1-air)*tuck+air*(bend+flex*sin(phase-.83)-.14*climb*f)
      J[foot].rotation.x=(1-air)*(-shoulder-.35*tuck)+air*(trail+(deer?.098:.121)*cos(phase-1.04))
      J[thigh].position.y=pelvis.y
      if(air<.98&&sole.length){
        const upper=J[thigh].rotation.x,lower=upper+J[knee].rotation.x,toe=lower+J[foot].rotation.x
        const a=J[knee].position,b=J[foot].position
        const heel=pelvis.y+a.y*cos(upper)-a.z*sin(upper)+b.y*cos(lower)-b.z*sin(lower)
        const c=cos(toe),s=sin(toe)
        let low=Infinity
        for(const p of sole)low=Math.min(low,heel+(p.y-hoof.y)*c-(p.z-hoof.z)*s)
        const lift=(deer?.116:.079)*ground*swing
        J[thigh].position.y+=smooth(air,.58,0)*clamp(lift-low,-.123,.167)
      }
    }
    // Descending deer extend the neck and lower the brow into the wind.
    // Share the movement across the two pivots so the rack stays rigid.
    const down=deer?air*smooth(-(s.pitch||0),.04,.43):0
    J[n].rotation.set(-.139*drive+.046*sin(stride)-.111*down,.047*sin(wave*.59),-.035*air*sin(wave))
    J[h].rotation.x=.097*drive+.041*cos(stride)-.043*down
    J[h].rotation.y=(k===3?.237:.167)*(s.bank||0)+(k===3?.082:.046)*(1-drive)*sin(s.t*1.46)
    J[h].rotation.z=(k===3?.054:.027)*(1-drive)*sin(s.t*1.78-.73)
    const lift=air+(1-air)*ground*.236
    for(let j=1;j<tail.length;j++){
      const phase=wave-j*.67
      const raised=liftAngles[j]
      const amplitude=(deer?.032:.049)+.004*j
      J[tail[j]].rotation.set(-raised*lift+amplitude*sin(phase),
       (deer?.026:.075)*cos(wave*.81-j*.52)-(deer?.096:.135)*air*(s.bank||0),.034*sin(phase*.71))
    }
  }
  return {bind,animate}
}
function fourLegged(d,bind,m,k){
  const deer=k===4,H=m.back,coat=deer?pearl:soot,neck=m.neck,headZ=neck-.326,hy=H+(deer?.581:.235)
  d.oval(coat,0,0,H-.31,0,.362,.327,.875,22,14)
  const head=bind(0,hy,headZ)
  d.path(coat,(_,p)=>bind(p.x,p.y,p.z),[[0,H-.342,neck+.25,.332],[0,H-.165,neck-.077,.351],[0,hy-.161,headZ+.062,.206],[0,hy,headZ,.221]],16,13)
  d.oval(coat,head,0,hy,headZ,.251,.223,.23,18,12)
  d.oval(deer?pearl:0xe5d8c1,head,0,hy-.083,headZ-.16,.14,.116,deer?.255:.117,14,10)
  d.oval(ink,head,0,hy-.08,headZ-(deer?.384:.274),.061,.04,.043)
  if(!deer)d.path(0x675962,(_,p)=>bind(p.x,p.y,p.z),[[0,H-.266,.653,.147],[0,H-.177,1,.26],[0,H-.049,1.62,.259],[0,H+.062,2.136,.166],[0,H+.013,2.433,.006]],14,23)
  for(const a of both){
    d.path(coat,head,[[.128*a,hy+.084,headZ+.016,.104],[.22*a,hy+.179,headZ+.02,.095],[(deer?.392:.247)*a,hy+(deer?.245:.367),headZ+.039,.004]],10,8,.62)
    d.oval(deer?ink:0xcaa45d,head,.13*a,hy+.024,headZ-.181,.057,.046,.048)
    d.oval(ink,head,.129*a,hy+.021,headZ-.219,.019,.036,.014)
    d.oval(0xffdfb9,head,.119*a,hy+.034,headZ-.231,.009)
    if(deer){
      d.path(bronze,head,[[.09*a,hy+.137,headZ,.052],[.311*a,hy+.466,headZ+.178,.059],[.75*a,hy+.52,headZ+.25,.032],[.907*a,hy+.77,headZ+.033,.001]],10,15)
      for(let j=0;j<3;j++)d.path(0xb87e4f,head,[[a*(.24+.181*j),hy+.431+.039*j,headZ+.142+.037*j,.043],[a*(.21+.148*j),hy+.662,headZ,.03],[a*(.195+.239*j),hy+.94-j*.081,headZ-.088,.002]],9,9)
    }else for(let j=0;j<4;j++)d.path(0xe1cbb0,head,[[.069*a,hy-.083,headZ-.254,.003],[.213*a,hy-.111+j*.021,headZ-.269,.003],[a*(.417+j*.018),hy-.164+j*.034,headZ-.17,.001]],5,7)
    for(const f of both){
      const x=a*.183,z=f<0?neck:m.rear,col=deer?pearl:0x564850
      d.path(col,(_,p)=>bind(p.x,p.y,p.z),[[x,H*.8,z,.181],[x,H*.646,z,.187],[x,H*.37,z+.066,.091],[x,H*.113,z,.065],[x,.063,z-.025,.063]],12,17)
      d.oval(deer?ink:ivory,bind(x,.044,z),x,.084,z-.048,.086,.077,.132,10)
    }
  }
}


function serpent(r,m){
  const J=r.joints,real=m.h>3,end=m.d*.5-m.origin
  // Arc of the sculpt in the saddle's frame. The head rises almost
  // vertically above the chest and its mane doubles back over the neck.
  const neck=[[.57,1.91],[1.12,1.63],[1.87,1.24],[2.59,1.11],[3.16,1.42],[3.32,2.16]]
  const front=[0],tail=[0],base=real?1.12:.57,step=(end-base)/15
  for(const [i,[d,y]] of neck.entries())front.push(r.bone(i===5?'skull':'cervical.'+i,0,real?y:m.back-.28,-(real?d:d*.53),front[i]))
  const rest=[[.57,1.89,0],[1.13,1.53,0],[1.87,1.04,0],[2.62,.76,0],[3.24,.82,-.03],
    [4.05,1.31,-.08],[4.87,1.65,-.155],[5.51,1.52,-.26],[6.24,1.18,-.58],[7.12,1.38,-.78]]
  function axis(z,c){
    if(!real)return c===1?m.back-.33:0
    let i=1;while(i<rest.length-1&&z>rest[i][0])i++
    const a=rest[i-1],b=rest[i]
    return a[c]+(b[c]-a[c])*(z-a[0])/(b[0]-a[0])
  }
  const tilt=[]
  for(let i=0;i<15;i++){
    const z=base+i*step
    tail.push(r.bone('spine.'+i,axis(z,2),axis(z,1),z,tail[i]))
    tilt.push(Math.atan2(axis(z,1)-axis(z+step,1),step))
  }
  const skull=front[6],mane=r.bone('mane',.08,2.86,-2.98,skull)
  // A stable tie point for the earned headpiece under the jaw.
  r.bone('muzzle',-.18,2.61,-4.11,skull)
  const tassels={},claws=[]
  for(const side of both){
    tassels[side]=r.bone('whisker.'+side,.63*side,2.69,-4.19,skull)
    claws.push(r.bone('wrist.'+side,.41*side,1.39,-3.12,front[4]))
    claws.push(r.bone('hock.'+side,.38*side,side<0?.77:1.31,side<0?2.54:1.6,side<0?tail[4]:tail[1]))
  }
  function blend(a,b,f){
    if(f<=0)return a
    if(f>=1)return b
    const out=[]
    for(const [v,k] of [[a,1-f],[b,f]]){
      if(typeof v==='number')out.push(v,k)
      else for(let i=0;i<v.length;i+=2)out.push(v[i],v[i+1]*k)
    }
    return out
  }
  function bind(x,y,z){
    const u=abs(x),d=-z,side=x<0?-1:1
    if(!real)return z<0?chainWeights(front,(d-.42)/1.39):chainWeights(tail,(z-.47)/(end-.47))
    if(z>=0){
      // Retain the full arc of the last metre. The previous compression
      // sampled only thirteen of fifteen pivots and froze the tail brush.
      const body=chainWeights(tail,(z-base)/(end-base))
      const left=smooth(-x,.21,.576)*smooth(y,1.16,.45)*smooth(z,3.41,2.97)*smooth(z,1.39,1.82)
      const right=Math.max(smooth(x,.162,.52),smooth(z,1.3,.84))*smooth(y,1.61,1.19)*smooth(z,2.19,1.44)
      return blend(body,claws[left>right?1:3],Math.max(left,right))
    }
    if(d<.49)return 0
    // A single continuous arc parameter for the rising neck. The talons
    // track the breast and the whiskers follow the rigid head.
    const uNeck=clamp((d-.49)/.559,0,4)+2.0*smooth(y,1.36,2.69)*smooth(d,1.89,3.04)
    const chest=chainWeights(front,uNeck/6)
    const cuff=Math.max(smooth(u,.177,.624),smooth(d,3.51,4.08)*smooth(x,-.06,.245))*smooth(y,2.12,1.84)*smooth(d,1.74,2.67)
    if(cuff>0)return blend(chest,claws[side<0?0:2],cuff)
    const sideburn=smooth(u,.524,.838)*smooth(y,2.04,2.125)*smooth(d,1.38,1.7)
    const hair=mix(mane,tassels[side],sideburn)
    const cover=Math.max(smooth(y,1.94,3.14)*smooth(d,.82,2.96)*smooth(d,3.68,2.81),sideburn)
    return blend(chest,hair,cover)
  }
  // Set absolute tangents, then convert to local rotations. This keeps
  // the curve bounded even as more links are added. All lengths are fixed.
  const rot=J[0].rotation.clone(),world=J.map(j=>j.quaternion.clone())
  function aim(id,parent,x,y,z){
    world[id].setFromEuler(rot.set(x,y,z,'YXZ'))
    J[id].quaternion.copy(world[parent]).invert().multiply(world[id])
  }
  let former,turn=0,climb=0,launch=0,coast=0,thrust=0,beat=0,lastTime=-1,age=0
  const lead=new Float64Array(6),trail=new Float64Array(15)
  function animate(s,wave,drive,air){
    const dt=s.dt||0,t=s.t||0,yaw=s.yaw||0,v=s.speed||0,vy=s.vy||0
    if(lastTime<0||t<lastTime||t-lastTime>.26){
      former=yaw;turn=0;lead.fill(0);trail.fill(0);coast=v;age=0
    }
    lastTime=t
    const delta=yaw-former,dy=dt?Math.atan2(sin(delta),cos(delta))/dt:0
    former=yaw;age+=dt
    const follow=(x,y,hz)=>x+(y-x)*(1-Math.exp(-hz*dt))
    const bank=clamp(s.bank||0,-.48,.48)
    turn=follow(turn,clamp(.22*dy+1.04*bank,-1,1),9)
    climb=follow(climb,clamp(vy/21+.26*(s.pitch||0),-1,1),6)
    coast=follow(coast,v,2.75)
    thrust=follow(thrust,clamp((v-coast)/12,-1,1),9)
    launch=follow(launch,air*(1-smooth(age,.18,.98)),8)
    const sprint=smooth(coast,31,61),brake=clamp(-thrust),push=clamp(thrust)
    const room=Number.isFinite(s.ground)&&s.pos?smooth(s.pos.y-s.ground,.35,3.15):1
    const low=1-room,hover=1-drive,force=.74+.26*air
    beat+=dt*(1.72+1.42*drive+.74*sprint+.43*push+.32*launch)
    const greet=!!s.encounter,bow=s.bow||0
    const a=greet?.95*t+1.1:beat,ebb=.067*sin(a*.47),lift=.096*launch+.084*climb+.058*brake-.048*push
    for(let i=5;i>=0;i--)lead[i]=follow(lead[i],i===5?turn:lead[i+1],21)
    for(let i=0;i<6;i++){
      const u=i/5,phase=a+.72+i*.446
      const envelope=[.31,.56,.82,1,.93,.62][i]
      const nod=envelope*((.126+.037*hover)*cos(phase)+lift)+(.044*hover-.033*drive)*sin(PI*u)
      const swing=envelope*((.17+.045*drive)*sin(phase)+ebb)+(.058+.412*u)*lead[i]
      if(greet)aim(front[i+1],front[i],.041*cos(phase)-.054*bow*u,.036*sin(phase)+.108*(1-bow)*u,.023*sin(phase-.54)*u)
      else aim(front[i+1],front[i],force*nod,force*swing,(-.48*bank+.074*cos(phase))*u)
    }
    J[mane].rotation.set(.046*sin(a+.74),-.1*lead[4]+.081*sin(a+.61),.067*sin(a))
    for(const side of both){
      const j=side<0?0:2
      J[tassels[side]].rotation.set(.068*sin(a+.62*side)-.055*drive,.064*cos(a-.41*side)-.094*turn,.046*sin(a))
      J[claws[j]].rotation.set(.128*drive-.072*brake+.09*sin(a+.82*side)-.076*bow,-.069*side*drive,.054*side*cos(a))
      J[claws[j+1]].rotation.set(-.083*drive+.069*sin(a-1.72+side),.035*side,.061*side*cos(a-1.12))
    }
    for(let i=0;i<15;i++){
      const u=i/14,z=base+i*step,phase=a-.93*z-.077*sin(.5*a)
      trail[i]=follow(trail[i],i===0?lead[0]:trail[i-1],14+12*drive)
      const amp=smooth(z,.85,2.81)*(.78+.22*u)
      const yaw=amp*((.64-.116*sprint+.086*brake)*sin(phase)+.094*sin(.51*a-.627*z)
        -(.41+.38*u)*trail[i])
      const rise=-(.31*drive+.16*sprint+.34*low)*tilt[i]*smooth(z,.88,1.92)-.083*low
      const pitch=rise+amp*((.327-.106*low)*cos(phase+.63)+.08*sin(phase*1.58)+lift*.68)
      aim(tail[i+1],tail[i],force*pitch,force*yaw,amp*(.18*sin(phase-.63)-.21*trail[i]))
    }
    return air*(.126+.202*low+(.118+.045*hover)*sin(a)+.056*sin(2*a+.54)+.092*launch)
  }
  return {bind,animate}
}
function dragon(d,bind,m){
  const center=z=>m.back-.367+.38*sin(z*1.52)-.093*Math.min(z,0)
  const p=[]
  for(let j=0;j<40;j++){
    const z=-2.082+.29*j
    p.push([0,center(z),z,.386*(1-(j/39)**2)])
  }
  d.path(sea,(_,v)=>bind(v.x,v.y,v.z),p,24,83)
  for(let j=0;j<29;j++){
    const z=-1.94+j*.38,y=center(z),b=bind(0,y,z)
    d.path(ice,b,[[0,y+.184,z,.115],[0,y+.493,z+.223,.123],[0,y+.542,z+.717,.018]],8,7)
  }
  const y=center(-2.09),z=-2.13,h=bind(0,y,z)
  d.oval(sea,h,0,y,z,.392,.349,.499,22,14)
  d.oval(sea,h,0,y-.099,z-.384,.261,.172,.326,18,12)
  d.oval(pearl,h,0,y-.204,z-.324,.247,.112,.34)
  for(const a of both){
    d.oval(gold,h,a*.292,y+.053,z-.255,.056,.051,.113)
    d.oval(ink,h,a*.312,y+.064,z-.316,.021,.036,.038)
    d.path(0xdebe85,h,[[a*.196,y+.273,z,.092],[a*.364,y+.591,z+.292,.061],[a*.529,y+.819,z+.817,.006]],10,9)
    d.path(gold,h,[[a*.203,y-.113,z-.593,.017],[a*.615,y-.026,z-.371,.015],[a*.926,y-.32,z+.21,.012],[a*.874,y-.178,z+.943,.001]],6,12)
    for(let j=0;j<7;j++)d.path(ice,h,[[a*.283,y+.199-j*.049,z,.114],[a*.449,y+.426-j*.068,z+.652,.128],[a*.52,y+.654-j*.141,z+1.28,.021]],8,10)
    for(const zz of [-.978,4.87]){
      const v=center(zz),f=bind(0,v,zz)
      d.path(sea,f,[[a*.123,v,zz,.191],[a*.521,v-.271,zz+.191,.13],[a*.653,v-.479,zz-.315,.095]],9,8)
      for(let j=0;j<3;j++)d.path(ivory,f,[[a*.648,v-.475,zz-.299,.049],[a*(.565+j*.092),v-.517,zz-.509,.043],[a*(.573+j*.086),v-.616,zz-.566,.003]],6,6)
    }
  }
}
// Local upper envelope sampled once from exposed triangles. The saddle
// cushion follows the actual withers instead of an intersecting sphere.
function dorsalSurface(asset,H){
  if(!asset)return (x,z)=>H-.96*x*x-.32*z*z
  const N=61,F=50,mid=30,data=new Float32Array(N*N).fill(-Infinity)
  for(const [g] of asset.parts){
    const p=g.attributes.position,idx=g.index?.array
    for(let t=0;t<(idx?.length||p.count);t+=3){
      const a=idx?idx[t]:t,b=idx?idx[t+1]:t+1,c=idx?idx[t+2]:t+2
      const x=p.getX(a),z=p.getZ(a),bx=p.getX(b),bz=p.getZ(b),cx=p.getX(c),cz=p.getZ(c)
      const i0=Math.max(0,Math.ceil(Math.min(x,bx,cx)*F)+mid),i1=Math.min(N-1,Math.floor(Math.max(x,bx,cx)*F)+mid)
      const j0=Math.max(0,Math.ceil(Math.min(z,bz,cz)*F)+mid),j1=Math.min(N-1,Math.floor(Math.max(z,bz,cz)*F)+mid)
      if(i1<i0||j1<j0)continue
      const u=bx-x,v=bz-z,w=cx-x,l=cz-z,scale=1/(u*l-w*v)
      for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
        const dx=(i-mid)/F-x,dz=(j-mid)/F-z
        const P=(dx*l-dz*w)*scale,Q=(dz*u-dx*v)*scale
        if(P>=0&&Q>=0&&P+Q<=1)data[j*N+i]=Math.max(data[j*N+i],p.getY(a)*(1-P-Q)+P*p.getY(b)+Q*p.getY(c))
      }
    }
  }
  return (x,z)=>{
    const u=clamp(x*F+mid,0,N-2),v=clamp(z*F+mid,0,N-2)
    const i=~~u,j=~~v,a=u-i,b=v-j
    const get=(i,j)=>Math.max(H-.48,data[j*N+i])
    return (get(i,j)*(1-a)+get(i+1,j)*a)*(1-b)+(get(i,j+1)*(1-a)+get(i+1,j+1)*a)*b
  }
}
function saddle(d,k,m,asset){
  const colors=[0,0x8c6761,0x233653,0x4d3037,0x375349,0x193e45]
  const pad=colors[k],H=m.back
  const surface=dorsalSurface(asset,H)
  const width=k===2?.392:k===1?.367:.049+m.depth,drop=k===2?.103:m.depth*.872
  const shape=(u,v)=>{
    const x=(u-.5)*2,z=(v-.5)*2
    const X=width*sin(x*PI*.481)*(1-.168*z*z),Z=z*((k===3?.342:k===2?.48:.45)-.049*x*x)
    const profile=H+.024-(k<=2?.145:drop)*(1-cos(x*1.436))-.045*z*z
    const backing=surface(X,Z)
    // The first flight feathers fall almost vertically near the collar.
    // Span their edge with the inboard support point of the binding.
    const inner=k===1?surface(X*.933,Z)+.021:backing+.024
    return [X,Math.max(backing+(k===1?.035:.024),inner,profile),Z]
  }
  d.region('blanket')
  d.grid(30,24,(u,v,i,j)=>d.point(i===0||i===30||j===0||j===24?bronze:pad,...shape(u,v),0,.806+.121*cos(v*PI*3)),false,true)
  for(const s of both){
    d.region('grip')
    const handle=.232
    d.path(gold,0,[[s*.179,H+.048,-.235,.019],[s*handle,H+.195,-.406,.015],[s*handle,H+.237,-.345,.016],[s*.154,H+.048,-.177,.018]],10,16)
    if(k!==2){
      d.region('girth')
      const braid=[]
      for(let j=0;j<=24;j++){
        const [x,y,z]=shape(.5+s*(.442+.026*sin(j*PI/6)),.057+.89*j/24)
        braid.push([x+s*.007,y+.004,z,.0043])
      }
      d.path(gold,0,braid,5)
      const strip=Array.from({length:13},(_,i)=>[...shape(.5+s*i/24,.596),.037])
      strip.push([s*(width-.025),H-drop*1.377,.086,.032],[s*.163,H-1.86*drop,.086,.03])
      d.path(chestnut,0,strip,8,22,.372)
      d.oval(bronze,0,s*(width+.011),H-drop*.824,.082,.024,.063,.057)
      d.oval(gold,0,s*(width+.024),H-drop*.824,.082,.018,.042,.038)
      d.oval(pad,0,s*(width+.037),H-drop*.824,.082,.01,.031,.027)
    }
  }
  d.region('seat')
  d.grid(40,18,(u,v,i,j)=>{
    const a=u*TAU,r=sin(PI*v)
    const x=.285*sin(a)*r,z=.321*cos(a)*r
    const base=surface(x,z)+.019*smooth(r,0,.184)
    const top=H+.105-.033*r*r
    const f=.5-.5*cos(PI*v)
    const y=Math.max(base,Math.min(top,base+(top-base)*f))
    d.point(j===9?bronze:pad,x,y,z,0,.812+.188*v)
  })
  if(k===2){
    d.region('braid')
    for(const s of both){
      for(let j=0;j<3;j++){
        const line=[]
        for(let i=0;i<=22;i++){
          const [x,y,z]=shape(.5+s*(.28+j*.068+.054*sin(i*.224+j*.42)),.087+.8*i/22)
          line.push([x,y+.004,z,.0035])
        }
        d.path(gold,0,line,5)
      }
      d.oval(bronze,0,.232*s,H-.051,-.378,.044,.027,.052)
    }
  }
}
export function makeMount(k,source){
  const r=new Rig('M0'+k),asset=fromAsset(source),m=measure(asset,k)
  const rig=k<=2?wingBones(r,m,k):k<=4?paws(r,m,k,asset):serpent(r,m)
  const d=new Form()
  if(asset)for(const [g,mat] of asset.parts){
    finishSurface(g,mat,k,m.back)
    r.mesh(g,mat,rig.bind)
  }
  else [null,crane,manta,fourLegged,fourLegged,dragon][k](d,rig.bind,m,k)
  saddle(d,k,m,asset)
  d.bake(r)
  r.finish()
  let air=.8,wave=0,drive=0
  function update(s){
    drive+=(clamp((s.speed||0)/26)-drive)*(1-Math.exp(-s.dt*7.6))
    air+=((s.flying?1:0)-air)*(1-Math.exp(-s.dt*6))
    wave+=s.dt*([0,2.89,2.74,2.46,3.2,2.2][k]+drive*1.019)
    const heave=rig.animate(s,wave,drive,air)
    if(heave!=null)return heave
    return air*(.064*sin(wave)+.069)+(k===2?.125:0)
  }
  return {group:r.group,dispose:()=>r.dispose(),update,seat:m.back+.105,source:!!asset,measure:m}
}
