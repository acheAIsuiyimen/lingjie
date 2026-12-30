import {refineForm} from './portrait-form.js'
import * as T from 'three'
import {articulatedHands,releaseHands,linkCuffs} from './actor-hands.js'
import {characterMotion} from './character-motion.js'
import {readerGesture} from './reader-gesture.js'
import {saddleSilk} from './rider-silk.js'
import {garmentMotion} from './garment-motion.js'
import {finishSurface} from './actors-finish.js'
import {Rig,Form,fromAsset,clamp,smooth,mix,chainWeights,palette,both,TAU} from './actors-rig.js'

const {sin,cos,abs,PI}=Math, {gold,dark,ivory,silver,bronze}=palette
const hairBlack=0x231b24
const robes=[
 // coat, skirt, binding, sash, hair, skin, stature, shoulder factor
 [0xf6f3ec,0xcad1db,0xd3d8e5,0x888b9f,hairBlack,0xf1c7aa,1.8,1],
 [0xb7402d,0xffdeb2,0xffc888,0x922d27,hairBlack,0xf9ccaf,1.7,.9],
 [0x5e646f,0x353851,0xe6bb95,0x9a4e42,0x251e23,0xffdbc8,1.72,.92],
 [0x243254,0x181e3d,0xdab576,0xb4935f,0xd0c6c0,0xffd6bc,1.77,.88],
 [0x304056,0x282534,0x976035,0x583627,0x27212a,0xd19a71,1.84,1.07],
 [0x515337,0x6f4932,0xddc59c,0x945837,0xadaaa3,0xd69971,1.78,1.1]
]
// Named people, fixed census, exposed separately so the editor can start
// from their actual costumes instead of assigning one uniform by default.
export const villagers=[
 ['桂婶',0xad6048,0x663a2c,1.58,1.23,1,'bowl'],
 ['小满',0x536079,0x413946,1.82,.9,2,'reeds'],
 ['周桨',0x344456,0x473d32,1.8,1.03,3,'pole'],
 ['燕娘',0xefe1cc,0x344568,1.67,.93,1,'tape'],
 ['阿棠',0xd89644,0xaf5338,1.53,.87,4,'fish'],
 ['石泉',0x48474a,0x393840,1.72,1.04,3,'knocker'],
 ['田七',0xa08769,0x53372e,1.68,1.18,0,'fan'],
 ['晚禾',0x524757,0x363347,1.72,.9,5,'lute'],
 ['迟叔',0x6e5947,0x403530,1.67,1.04,0,'umbrella'],
 ['豆青',0x91a885,0x69735c,1.64,.92,6,'flowers'],
 ['常砚',0x6b8c92,0x3e535d,1.68,1,7,'scroll'],
 ['陶青',0x89a4ae,0x786764,1.69,.89,5,'cups'],
 ['九斤',0x825b4a,0x3d3230,1.8,1.12,2,'ladder'],
 ['溪禾',0xc9a677,0x67735c,1.64,.95,4,'basket'],
 ['木白',0x825f41,0x664831,1.61,.92,2,'wood'],
 ['林婆',0x3e6657,0x333d40,1.57,1,7,'scroll']
].map(([name,color,skirt,height,width,hair,item],i)=>({name,color:'#'+color.toString(16).padStart(6,'0'),skirt,height,width,hair,item,hat:hair===3,id:'R'+String(1+i).padStart(2,'0')}))

function hairAndFace(d,B,{kind,hair,skin,trim,style,hat,extra,width,face}){
  const head=B.head,n=extra?20:10,F=face||1
  const lady=kind>0&&kind<4, pupil=0x37252a
  d.lathe(skin,B.spine,[[1.38,.07,.06],[1.53,.05,.054],[1.59,.066,.06]],n)
  d.lathe(skin,head,[
    [1.49,.012,.018,0,-.058],[1.51,.045,.055,0,-.044],[1.55,F*.074,.083,0,-.019],
    [1.60,F*.09,.096],[1.64,F*.091,.098],[1.69,F*.086,.092],[1.73,.066,.077],[1.752,.01,.01]
  ],n)
  d.oval(hair,head,0,1.665,.03,.108*F,.123,.104,n)
  d.oval(hair,head,0,1.717,.006,.094*F,.071,.113,n)
  if(hat){
    d.lathe(0x9c6b38,head,[[1.66,.28,.28],[1.67,.285,.285,0,0,0xdfb372],[1.78,.12,.12],[1.845,.04,.04],[1.85,0,0]],extra?28:16)
    d.lathe(0x74502d,head,[[1.792,.109,.109],[1.805,.089,.089]],16)
  }else if(style!==4){
    if(style!==6){
      d.oval(hair,head,0,1.75-(style===1?.1:0),.091,.067,.069,.075,n)
      d.lathe(trim,head,[[1.74,.066,.062,0,.086],[1.755,.065,.063,0,.086]],n)
    }else d.oval(0x7e9c73,head,0,1.7,.037,.118,.106,.118,12)
  }
  if(style===2||style===7)d.path(hair,head,[[0,1.74,.075,.034],[0,1.6,.16,.047],[0,1.4,.165,.04],[.03,1.27,.17,.005]],6)
  for(const a of both){
    if(style===4)d.oval(hair,head,.084*a,1.745,.045,.062,.061,.069,9)
    d.oval(skin,head,.088*a*F,1.579,.012,.017,.032,.018,6,5)
    d.path(hair,head,[[0,1.701,-.065,.027],[.067*a*F,1.685,-.068,.031],[.087*a*F,1.642,-.046,.021],[.093*a*F,1.556,-.025,.002]],extra?8:5,extra?9:3)
    const pos=.036*a*F
    if(extra){
      d.oval(0xffede0,head,pos,1.597,-.088,.021,.006,.005,12)
      d.oval(0x51312b,head,pos,1.598,-.093,.0075,.007,.0035,9)
      d.oval(pupil,head,pos,1.598,-.096,.004,.006,.0015,7)
      d.oval(ivory,head,pos+.002,1.6,-.098,.0015,.0015,.0015,6)
      d.path(pupil,head,[[.015*a,1.595,-.097,.0005],[pos,1.604,-.095,.002],[.055*a,1.603,-.081,.002],[.065*a,1.607,-.075,.0001]],5,8)
    }else d.oval(pupil,head,pos,1.596,-.09,.014,.005,.003,6,4)
    d.path(0x593b2d,head,[[.017*a,1.618,-.096,.0026],[.044*a,1.625,-.088,.004],[.067*a,1.625,-.069,.001]],5)
    if(extra&&lady){
      d.path(gold,head,[[.03*a,1.77,.015,.004],[.153*a,1.739,.01,.006],[.2*a,1.743,.009,.001]],6)
      for(let j=0;j<4;j++){
        const x=(.043+.023*j)*a, y=1.767-j*j*.004,z=-.077+.006*j
        for(let i=0;i<5;i++)d.oval(i%2?ivory:trim,head,x+.012*sin(i*TAU/5),y+.012*cos(i*TAU/5),z,.01,.01,.008,6,4)
        d.oval(gold,head,x,y,z-.006,.009,.009,.009,6)
      }
      for(let j=0;j<(kind===3?3:1);j++){
        const x=a*(.116+.013*j),y=1.535-j*.038
        d.path(gold,head,[[x,1.736,0,.001],[x,y,0,.001]],4)
        d.oval(kind===2?0xc8463f:ivory,head,x,y,0,.007,.018,.007,7)
      }
    }
  }
  d.oval(skin,head,0,1.584,-.097,.011,.028,.01,8)
  d.oval(lady?0xb94840:0x9d5f50,head,0,1.541,-.101,.021,.005,.006,8,4)
  if(kind===4||kind===5||style===3||style===0&&kind===-1){
    d.path(hair,head,[[-.051,1.546,-.086,.002],[0,1.552,-.104,.006],[.051,1.546,-.086,.002]],6)
    d.oval(hair,head,0,1.509,-.082,.033,.025,.02,7)
  }
}
function upperTunic(d,B,{kind,coat,trim,skirt,sash,skin,extra}){
  const hi=extra?20:10,lady=kind>0&&kind<4,collar=kind===3?0xd9c0a1:ivory
  d.lathe(coat,B.spine,[
    [.905,.158,.112],[1.067,.151,.105],[1.143,.144,.109],[1.32,.188,.142],[1.402,.202,.114],[1.442,.133,.092],[1.459,.078,.073],[1.447,.056,.059]
  ],hi)
  d.lathe(sash,B.spine,[[.985,.163,.119],[.993,.169,.123,0,0,trim],[1.002,.166,.121],[1.068,.165,.118],[1.076,.157,.117,0,0,trim],[1.078,.149,.107]],hi)
  for(const a of both){
    d.path(collar,B.spine,[[.072*a,1.473,0,.026],[.068*a,1.423,-.099,.025],[-.034*a,1.277,-.141,.024],[-.127*a,1.165,-.068,.018]],6,extra?9:3,.35)
    const A=B.arms[a],point=.307*a
    const sw=mix(A.upper,A.elbow,.4)
    d.path(coat,A.upper,[[.154*a,1.364,0,.082],[.221*a,1.33,0,.084],[.264*a,1.2,0,.083],[.278*a,1.16,0,.077,sw]],extra?16:8)
    d.lathe(coat,A.elbow,[
      [.91,.061,.055,point,-.051,collar],[.915,.086,.089,point,-.048,trim],[.938,.085,.089,point,-.046,trim],[.947,.09,.092,point,-.043],[1.127,.087,.095,.284*a,0,coat,sw],[1.194,.082,.081,.264*a,0,coat,A.upper],
    ],extra?14:8)
    if(extra&&(kind<4)){
      d.path(coat,A.elbow,[[.265*a,1.231,.025,.087,A.upper],[.288*a,1.045,.044,.136,sw],[.32*a,.928,.11,.132],[.37*a,.78,.125,.105],[.4*a,.62,.187,.055],[.39*a,.49,.186,.004]],10,10,.82)
      d.path(trim,A.elbow,[[.243*a,1.22,-.035,.0045,A.upper],[.27*a,1.005,-.07,.005,sw],[.37*a,.78,.036,.004],[.4*a,.62,.15,.003],[.39*a,.49,.186,.001]],5,10)
      for(let j=0;j<4;j++)d.oval(trim,A.upper,(.198+.017*j)*a,1.403-j*.022,-.049,.016,.025,.01,6)
    }
    if(kind<0)d.oval(skin,A.elbow,point,.875,-.071,.032,.074,.039,extra?10:7)

  }
  d.oval(trim,B.spine,0,1.037,-.125,.034,.034,.012,8)
  d.oval(lady?0xad302e:0x567f81,B.spine,0,1.037,-.134,.022,.022,.01,8)
}
function lowerTunic(d,B,{kind,coat,trim,skirt,extra,long,skirted}){
  const n=extra?48:16
  for(const a of both){
    const L=B.legs[a],x=.105*a
    d.lathe(skirt,L.knee,[
      [.108,.062,.053,x],[.235,.07,.058,x],[.381,.093,.078,x],[.5,.081,.081,x,0,skirt,mix(L.knee,L.thigh,.6)],[.655,.096,.089,x,0,skirt,L.thigh],[.872,.1,.102,.085*a,0,skirt,L.thigh],[.955,.07,.091,.062*a,0,skirt,L.thigh]
    ],extra?12:7)
    const boot=kind===0?0xf4ead7:0x382725
    d.lathe(boot,L.ankle,[[.043,.058,.092,x,-.023],[.119,.063,.08,x,-.02],[.201,.073,.067,x,0,boot,L.knee],[.214,.071,.067,x,0,trim,L.knee]],extra?12:7)
    d.oval(boot,L.ankle,x,.063,-.071,.066,.057,.124,extra?12:7)
  }
  const b=B.hem,sw=mix(0,b,.6)
  if(long||skirted){
    const y=long?.065:.228
    d.lathe(skirt,b,[
      [y,.319,.264],[y+.018,.322,.266,0,0,trim],[y+.03,.319,.265],[.49,.247,.197,0,0,skirt,sw],[.783,.192,.149,0,0,skirt,mix(0,b,.2)],[.903,.172,.14,0,0,skirt,0],[1.03,.15,.103,0,0,skirt,0]
    ],n,extra?13:6,.068)
  }
  if(long){
    for(const a of both)d.grid(20,9,(u,v,i,j)=>{
      const f=.78-.6*v,t=.61+u*2.56-.33*v
      const wave=.008*sin(6*t+.35*v)+.009*sin(11*t+.52*v)
      d.point(i===0||i===1||!j?trim:coat,a*(.223*f+.188+wave)*sin(t),.12+.89*v+.115*(1-u)**3*(1-v),.026-(.2*f+.143+wave)*cos(t),mix(0,b,1-v),.78+.22*v)
    },false,a<0)
  }else d.lathe(coat,0,[[.692,.22,.16,0,0,trim,sw],[.72,.22,.16,0,0,coat,sw],[.91,.173,.13],[1.036,.149,.107]],n,5,.031)
}
function wares(d,B,item){
  const wood=0x97663d,a=B.arms[-1].elbow,h=0xead3aa
  if(item==='bowl'||item==='cups'){
    for(let j=0;j<(item==='cups'?3:1);j++){
      const y=.83+j*.036
      const x=-.308,z=-.157
      d.lathe(0xddd2be,a,[[y,.041,.041,x,z],[y+.006,.041,.041,x,z,0x324360],[y+.013,.063,.063,x,z],[y+.042,.096,.096,x,z],[y+.061,.103,.103,x,z,0x53708a],[y+.063,.098,.098,x,z],[y+.057,.091,.091,x,z],[y+.016,0,0,x,z,0xbbc5c7]],20)
    }
  }else if(item==='pole'||item==='umbrella'){
    d.path(wood,a,[[-.36,.135,-.106,.013],[-.264,2.07,-.17,.012]],6)
    if(item==='umbrella')d.lathe(0xa45444,a,[[1.41,.089,.089,-.3,-.144],[1.43,.092,.092,-.3,-.144,gold],[1.62,.067,.067,-.3,-.149],[1.65,.061,.061,-.3,-.149,0x512b23],[2.01,.019,.019,-.264,-.164]],20,10,.071)
    else for(let j=0;j<5;j++){
      const y=.93+.023*j
      d.lathe(j%2?bronze:dark,a,[[y,.018,.018,-.321,-.131],[y+.018,.018,.018,-.32,-.131]],8)
    }
  }else if(item==='ladder'){
    for(const sign of both)d.path(wood,B.spine,[[sign*.17,.52,.17,.023],[sign*.17,1.923,.19,.023]],5)
    for(let j=0;j<6;j++)d.path(wood,B.spine,[[-.17,.55+.26*j,.18,.02],[.17,.55+.26*j,.18,.02]],5)
  }else if(item==='wood'||item==='reeds'){
    d.lathe(wood,B.spine,[[.904,.128,.091,0,.208],[.946,.164,.113,0,.208,bronze],[1.32,.172,.118,0,.208],[1.349,.179,.122,0,.208,h],[1.35,0,0,0,.208]],10)
    for(let j=0;j<7;j++)d.path(j%2?0xbe975e:wood,B.spine,[[.11*sin(j),1.29,.2+.06*cos(j),.024],[.19*sin(j),1.52+.066*j,.23+.085*cos(j),.017]],5)
  }else if(item==='scroll'||item==='knocker'){
    for(let j=0;j<2;j++)d.path(item==='scroll'?h:wood,a,[[-.4+j*.054,.756,-.153,.02],[-.281+j*.054,1.052,-.16,.026]],7)
  }else if(item==='fish'){
    d.path(h,a,[[-.318,.87,-.091,.004],[-.355,.591,-.089,.005]],4)
    d.path(0xea8d54,a,[[-.355,.611,-.098,.016],[-.355,.57,-.097,.058],[-.356,.486,-.083,.079],[-.356,.417,-.063,.056],[-.357,.357,-.034,.021],[-.357,.296,-.022,.065]],10,10,.61)
    for(const s of both){
      d.oval(dark,a,-.355+s*.037,.561,-.108,.012)
      d.oval(h,a,-.355+s*.044,.563,-.11,.005)
      d.path(0xcca269,a,[[-.355+s*.039,.501,-.099,.011],[-.355+s*.058,.459,-.124,.022],[-.355+s*.057,.429,-.139,.003]],5,4)
    }
  }else if(item==='fan'){
    d.path(wood,a,[[-.315,.853,-.098,.007],[-.376,1.17,-.2,.006]],4)
    d.oval(bronze,a,-.376,1.17,-.2,.129,.129,.009,18)
    d.oval(ivory,a,-.376,1.17,-.2,.12,.12,.012,18)
    for(const s of both){
      d.path(0x653b35,a,[[-.467,1.11,-.2+s*.008,.003],[-.393,1.172,-.2+s*.012,.002],[-.326,1.18,-.2+s*.011,.001]],4)
      for(let i=0;i<4;i++)d.oval(0xb24538,a,-.421+.026*i,1.165+.017*sin(i*2),-.2+s*.013,.012,.013,.004,6,4)
    }
  }else if(item==='lute'){
    d.path(wood,B.spine,[[-.139,.85,.21,.063],[-.11,1.05,.21,.174],[0,1.19,.21,.107],[.205,1.58,.206,.023],[.253,1.68,.203,.044]],8,8,.55)
  }else if(item==='tape'){
    for(let j=0;j<3;j++)d.lathe(j===1?gold:0xa64836,a,[[.703+j*.013,.072,.07,-.314,-.117],[.715+j*.013,.072,.07,-.314,-.117]],18)
    d.path(0x806141,a,[[-.372,.739,-.119,.004],[-.321,.855,-.087,.005],[-.253,.746,-.118,.004]],5,8)
    d.path(0xb13123,a,[[-.379,.73,-.107,.01],[-.389,.637,-.074,.012],[-.378,.577,-.048,.006]],5)
  }else if(item==='flowers'||item==='basket'){
    d.lathe(wood,a,[[.625,.16,.15,-.441,-.117],[.739,.208,.19,-.441,-.117,h],[.74,0,0,-.441,-.117]],10)
    d.path(wood,a,[[-.443,.735,-.29,.009],[-.315,.828,-.096,.01],[-.424,.729,.061,.008]],5,8)
    for(let i=0;i<9;i++)d.oval(i%3?0xd46655:0x7d8a50,a,-.436+sin(i*1.95)*.115,.767+.021*sin(i*1.75),-.109+.103*cos(i*1.95),.055,.055,.055,6,4)
  }
}


function streamers(d,r,B,asset){
  const tails=[]
  for(const s of both){
    d.region('ribbon')
    // The two ribbons fall independently behind the split silks; edge threads
    // use the same joints, with an offset along the transverse weave.
    const n=8,ids=[],x=s*.101
    for(let i=0;i<n;i++)ids.push(r.bone('veil.'+s+'.'+i,x,1.04-.124*i,.146,ids[i-1]??B.spine))
    tails.push({s,ids})
    // Sew a short loop through the back of the sash. The first rows live
    // entirely in spine space. Wind acts only on silk beyond the loop.
    // A thin elliptical section keeps the silver edge visible side-on.
    d.grid(16,36,(u,_,i,j)=>{
      const v=clamp((j-6)/30),t=clamp(j/6)
      const w=cos(TAU*u),edge=sin(TAU*u),thin=.00165*edge
      const width=(.031+.045*v)*(.99-v**8*.55)
      const a=.5*w*width,phi=.92+s*.22+3.9*v
      const x0=x+s*(.061*smooth(v,0,.42)+.043*v-.046*(1-t))
      const y0=1.04+.026*(1-t)-.948*v+.019*(1+w)*v**6
      const z0=.146-.08*(1-t)**2+.012*(cos(6*v)-1)
      const bind=j<5?B.spine:j===5?mix(B.spine,ids[0],.37):chainWeights(ids,v*1.09)
      d.point(i%8===0||j===35?silver:ivory,
        x0+a*sin(phi)+thin*cos(phi),y0+.007*w*(1-t),
        z0+a*cos(phi)-thin*sin(phi),bind,.936+.064*edge)
    })
  }
  // Loose tresses are independent of the sculpted crown and move with a lag.
  if(asset){
    d.region('hair')
    for(const side of both){
      const ids=[]
      for(let i=0;i<7;i++)ids.push(r.bone('locks.'+side+'.'+i,side*.025,1.605-i*.104,.107,ids[i-1]??B.head))
      tails.push({s:side,ids,hair:true})
      for(let j=0;j<5;j++){
        const p=[]
        for(let i=0;i<=22;i++){
          const u=i/22,f=1-j*.064
          p.push([side*(.021+j*.007+.022*sin(u*4+j*.69)),1.611-u*.67*f,.047+.072*sin(PI*u*.83)+.014*sin(u*7+j)+.051*u*u,
            (.0125-j*.00182)*(1-u**1.52)+.00037,chainWeights(ids,u*f*1.073)])
        }
        d.path([0x29232e,0x332b31,0x1b1825,0x3b343c,0x2f2834][j],0,p,7,0,.58)
      }
    }
  }
  // Short scroll with darkwood axle and brass finials.
  d.region('sash')
  const path=[[.211,1.074,.015,.011],[.211,.793,.196,.011]]
  d.path(0x8a5436,B.spine,path,10)
  d.path(0xe7d4ba,B.spine,[[.211,1.037,.039,.029],[.211,.827,.174,.029]],12)
  d.path(0x623d2e,B.spine,[[.211,.985,.073,.031],[.211,.953,.093,.031]],10)
  for(const p of [path[0],path[1]])d.oval(gold,B.spine,p[0],p[1],p[2],.021)
  for(let i=0;i<2;i++){
    const ring=[]
    for(let k=0;k<=12;k++){
      const t=-.4+1.7*k/12+1.91*i
      ring.push([-.122+.101*cos(t),1.355+.101*sin(t),.066+.026*cos(t),k===0||k===12?.001:.005])
    }
    d.path(0xd0d5dd,B.spine,ring,6)
  }
  return tails
}
// Sculpted lower half for the seated posture. A single continuous authored
// ankle-to-belt cape cannot be bent through a mount's back without clipping.
function ridingDress(r,B,kneel){
  const d=new Form(),trouser=0xaaaab5,boot=0x3c3944,welt=0xb6996a
  for(const s of both){
    d.region('thigh')
    const p=[s*.116,.934,.003,.107],k=kneel?[s*.136,.857,-.192,.072]:[s*.331,.717,-.184,.079]
    const x=s*.396,z=-.107
    d.path(trouser,0,[p,[(p[0]+k[0])*.5,(p[1]+k[1])*.5+.024,-.105,.095],k],14,8)
    d.region('knee')
    d.oval(trouser,0,...k)
    d.region('shin')
    if(kneel){
      d.path(0x797786,0,[k,[s*.144,.855,-.02,.052],[s*.144,.849,.142,.043]],12,7)
      d.region('boot')
      d.oval(boot,0,s*.145,.841,.168,.048,.05,.094,14,9)
    }else{
      // Satin at the knee, punched leather guards, soft ankle folds.
      d.lathe(boot,0,[
        [.292,.044,.058,x,z],[.383,.052,.057,x,z],[.395,.058,.062,x,z,welt],
        [.405,.055,.06,x,z],[.419,.059,.064,x,z,0x555160],
        [.438,.055,.061,x,z],[.452,.057,.065,x,z,0x635d65],
        [.464,.051,.061,x,z],[.516,.057,.069,s*.391,-.123],
        [.581,.067,.077,s*.379,-.141,0x514d5b],
        [.602,.069,.079,s*.374,-.149,0x4a4149],
        [.609,.071,.08,s*.37,-.152,welt],[.616,.068,.079,s*.368,-.154],
        [.62,.068,.079,s*.363,-.157,0x827e8d],[.638,.07,.077,s*.358,-.16,0xc6c3cb],
        [.651,.074,.083,s*.352,-.163,0xd4d1d5],[.669,.073,.084,s*.345,-.169,0xaaa7b0],
        [.688,.081,.088,s*.34,-.173,0xd4d2da],[.727,.078,.085,s*.331,-.18,trouser]
      ],18,5,.021)
      for(const side of both)d.path(welt,0,[[x+s*.055,.412,z,.0021],
        [x+s*.052,.474,z+side*.012,.0028],[s*.448,.534,-.122+side*.017,.0031],
        [s*.443,.598,-.146,.0026]],5,9)
      d.region('boot')
      d.lathe(0x39323b,0,[[.252,.041,.109,x,z-.046],[.254,.057,.116,x,z-.047,0x201b24],
        [.268,.059,.12,x,z-.048,0x211c25],[.273,.061,.12,x,z-.049,welt],[.281,.061,.117,x,z-.047],
        [.298,.063,.113,x,z-.046],[.317,.06,.103,x,z-.039,0x504958],
        [.341,.054,.073,x,z-.015],[.363,.053,.061,x,z]],20)
      d.oval(0x302b31,0,x,.254,z-.048,.055,.004,.114,14,5)
      d.path(0x73604b,0,[[x-s*.053,.279,z-.078,.005],[x,.33,z-.121,.006],[x+s*.053,.279,z-.078,.005]],6,9)
      d.region('stirrup')
      d.path(0x886444,0,[[s*.193,.842,-.235,.014],[s*.405,.643,-.192,.013],[s*.458,.381,-.182,.012],
        [s*.468,.28,-.182,.012],[s*.447,.239,-.182,.012],[s*.348,.239,-.182,.012],
        [s*.33,.28,-.182,.012],[s*.324,.525,-.169,.009],[s*.205,.808,-.224,.008]],8,36)
    }
    d.region('train')
    d.grid(25,23,(u,v,i,j)=>{
      const wrap=sin(PI*v),cut=u*u
      const reach=.979-.482*cut
      const pleat=cos(u*TAU*3+.8*v+.43*sin(v*4.1))
      const folds=(.022*pleat+.007*cos(u*TAU*6))*v
      const hem=1.009+(kneel?-.04:-.061)*wrap-.049*v+.028*v**4
      const thread=i===0||i===25||j===23?0xb6b7c0:i===23||j===21?0xdac6a4:0xf0eceb
      d.point(thread,
        s*((.187+.161*wrap+.173*v)*u+.058*v),
        hem+.018*v*wrap+folds-((kneel?.09:.212)*wrap+.154*v*v)*cut,
        .112-.117*cut+v*reach,
        chainWeights(B.cloak[s],v*(1-.45*cut)),.832+.121*pleat)
    },false,s<0)
  }
  d.region('hips')
  d.oval(trouser,0,0,.939,.011,.191,.117,.163)
  // Common raised waist with a silver woven lip to join the travelling tunic.
  d.lathe(0xd0cdd2,0,[[.894,.205,.179],[.969,.192,.175],[.984,.189,.164,0,0,silver],[1.023,.158,.131]],38,9,.035)
  for(const s of both){
    d.region('apron')
    // Front robe flaps are layered over the thighs and lifted clear of the tack.
    if(!kneel)d.grid(18,19,(u,v,i,j)=>{
      const flare=sin(PI*u*.785),pleat=sin(17.2*u+2.5*v)
      const reach=v*(.96+.055*sin(u*6.3))
      d.point(i===0||j===19?silver:j===17?0xe1c999:0xece9e9,
        s*(.015+(.178+.237*reach)*flare+.025*reach+.012*pleat*v),
        .968+.041*sin(PI*v)-.068*reach-(.264+.042*u)*flare*reach*reach+.018*pleat,
        -.147*cos(PI*.79*u)-(.165+.057*flare-.14*u)*reach+.023*pleat*v,
        0,.843+.155*pleat)
    },false,s>0)
  }
  if(kneel){
    d.region('kneeling')
    // The padded kneeling cloth falls around the knees and onto the ray's pad.
    d.grid(56,14,(u,v,i,j)=>{
      const a=u*TAU
      const flare=smooth(v,0,.813),fold=.021*flare*sin(a*11+v*.865)
      d.point(j===13?0xbac0cd:0xeae8e5,(.189+flare*.151+fold)*sin(a),
        1.014-v*.201+.045*flare*sin(PI*v)*sin(PI*v)-.032*v*abs(sin(a)),
        (.158+flare*.177+fold)*cos(a)-.068*flare,
        0,.863+.125*sin(a*11+v*.865))
    },true,true)
  }
  return d.bake(r,{roughness:.512})
}

function bones(r){
  const B={arms:{},legs:{},cloak:{}}
  B.spine=r.bone('spine',0,.96,0,0)
  B.head=r.bone('head',0,1.49,0,B.spine)
  B.hair=r.bone('hair',0,1.585,.09,B.head)
  B.hem=r.bone('gown',0,.94,0,0)
  B.front=r.bone('apron.fold',0,.953,0,0)
  B.ride=r.bone('saddleCloth',0,.93,0,0)
  for(const a of both){
    if(r.group.name==='C01'){
      const mid=r.bone('drape.'+a,.147*a,.984,.398,B.ride)
      const tip=r.bone('drapeHem.'+a,.205*a,.951,.702,mid)
      B.cloak[a]=[0,B.ride,mid,tip]
    }
    const upper=r.bone('arm.'+a,a*.178,1.392,0,B.spine)
    const elbow=r.bone('elbow.'+a,a*.258,1.16,-.005,upper)
    const thigh=r.bone('thigh.'+a,a*.104,.9,0,0)
    const knee=r.bone('knee.'+a,a*.104,.47,0,thigh)
    const ankle=r.bone('ankle.'+a,a*.104,.102,0,knee)
    const toe=r.bone('ball.'+a,a*.104,0,-.093,ankle)
    const panel=r.bone('pleat.'+a,a*.104,.38,0,0)
    B.arms[a]={upper,elbow};B.legs[a]={thigh,knee,ankle,toe,panel,ball:-.093,heel:.062}
  }
  return B
}
// Find the separate hands on the wrist-height slice, welding UV seams only
// for the connectivity test. Near a hem a distance-only envelope can pull the
// apron up with a bowl or a bundle of flowers.
const sleeveCache=new WeakMap()
function cuffs(model,body,g){
  if(!g.index||body==='R07'||body==='R16')return null
  if(sleeveCache.has(model))return sleeveCache.get(model)
  const p=g.attributes.position,idx=g.index.array,lookup=new Map()
  const tree=new Int32Array(p.count).fill(-1),mask=new Uint8Array(p.count)
  function find(i){
    while(tree[i]!==i){tree[i]=tree[tree[i]];i=tree[i]}
    return i
  }
  function link(i,j){
    if(tree[i]!==-1&&tree[j]!==-1)tree[find(j)]=find(i)
  }
  const seeds=[-1,-1]
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=p.getX(i),z=p.getZ(i)
    const top=body==='C05'?1.184:body==='C06'?1.002:.926
    if(y>top||y<.637||abs(x)<.08)continue
    tree[i]=i
    const k=Math.round(x*5000)*1e8+Math.round(y*5000)*1e4+Math.round(z*5000)
    if(lookup.has(k))link(i,lookup.get(k))
    else lookup.set(k,i)
    const a=x>0?1:0
    if(y>.779&&(seeds[a]===-1||abs(x)>abs(p.getX(seeds[a]))))seeds[a]=i
  }
  for(let i=0;i<idx.length;i+=3){
    link(idx[i],idx[i+1]);link(idx[i+1],idx[i+2]);link(idx[i+2],idx[i])
  }
  const hands=seeds.filter(i=>i!==-1).map(find)
  const minY=new Map()
  if(body[0]==='R')for(let i=0;i<p.count;i++)if(tree[i]!==-1){
    const root=find(i)
    minY.set(root,Math.min(minY.get(root)??Infinity,p.getY(i)))
  }
  for(let i=0;i<p.count;i++)if(tree[i]!==-1){
    const root=find(i)
    const hand=body[0]==='R'?minY.get(root)>.68:hands.includes(root)
    mask[i]=hand?2:1
  }
  sleeveCache.set(model,mask)
  return mask
}
// A floor-length dress and a boot can share exactly the same xz envelope.
// Identify boots by welded connectivity below the first sewn-in fold. Each
// sole has a different length and position, including the asymmetric C04.
function fitBoots(B,r,g,body){
  const cut={C01:.208,C02:.134,C03:.197,C04:.085,C05:.38,C06:.38,
    R01:.234,R02:.369,R04:.135,R05:.218,R07:.224,R09:.376,R10:.191,R14:.316,R16:.094}[body]||.18
  const p=g.attributes.position,idx=g.index?.array
  if(!idx)return null
  const links=new Int32Array(p.count).fill(-1),lookup=new Map()
  function find(i){while(i!==links[i]){links[i]=links[links[i]];i=links[i]}return i}
  function link(i,j){
    if(links[i]===-1||links[j]===-1)return
    // The high detail C04 exporter joins both insteps on the midline.
    if(body==='C04'&&(p.getX(i)<0)!==(p.getX(j)<0))return
    links[find(j)]=find(i)
  }
  for(let i=0;i<p.count;i++)if(p.getY(i)<cut){
    links[i]=i
    const key=Math.round(p.getX(i)*5000)*1e8+Math.round(p.getY(i)*5000)*1e4+Math.round(p.getZ(i)*5000)
    if(lookup.has(key))link(i,lookup.get(key))
    else lookup.set(key,i)
  }
  for(let i=0;i<idx.length;i+=3){
    link(idx[i],idx[i+1]);link(idx[i+1],idx[i+2]);link(idx[i+2],idx[i])
  }
  const groups=new Map(),mask=new Int8Array(p.count)
  for(let i=0;i<p.count;i++)if(links[i]!==-1&&p.getY(i)<.016){
    const h=find(i)
    if(!groups.has(h))groups.set(h,{n:0,x:0,l:1,r:-1,z0:1,z1:-1,sole:1})
    const v=groups.get(h),x=p.getX(i),z=p.getZ(i)
    v.x+=x;v.n++;v.l=Math.min(v.l,x);v.r=Math.max(v.r,x)
    v.z0=Math.min(v.z0,z);v.z1=Math.max(v.z1,z);v.sole=Math.min(v.sole,p.getY(i))
  }
  for(const [h,v] of groups){
    if(v.r-v.l>.222||v.z1-v.z0<.096||v.n<4)continue
    if(body==='C04'&&(v.z1>-.118||Math.max(abs(v.l),abs(v.r))>.102))continue
    const a=v.x<0?-1:1,L=B.legs[a]
    L.heel=v.z1-.008;L.ball=v.z0+.282*(v.z1-v.z0);L.sole=v.sole
    L.center=(v.l+v.r)*.5
    r.joints[L.toe].position.z=L.ball;r.start[L.toe].z=L.ball
    for(let i=0;i<p.count;i++)if(links[i]!==-1&&find(i)===h)mask[i]=a
  }
  return {mask,cut}
}
// The source is a watertight posed figure, sewn across the top of the
// shoes. Release the seam inside the robe and continue the boot to a
// tapered inner trouser leg, instead of stretching the sole into the hem.
function releaseBoots(g,boots,B,r,garment,body){
  if(!boots||!both.every(a=>B.legs[a].center!==undefined))return null
  const idx=g.index.array,mask=boots.mask,p=g.attributes.position
  const remain=new idx.constructor(idx.length)
  let end=0
  for(let i=0;i<idx.length;i+=3){
    const a=mask[idx[i]],b=mask[idx[i+1]],c=mask[idx[i+2]]
    if(a===b&&b===c){remain[end++]=idx[i];remain[end++]=idx[i+1];remain[end++]=idx[i+2]}
  }
  g.setIndex(new T.BufferAttribute(remain.subarray(0,end),1))
  boots.free=true
  const d=garment||new Form()
  d.region('trouser')
  for(const a of both){
    const L=B.legs[a]
    let left=1,right=-1,near=1,far=-1
    for(let i=0;i<p.count;i++)if(mask[i]===a&&p.getY(i)>boots.cut-.046){
      left=Math.min(left,p.getX(i));right=Math.max(right,p.getX(i))
      near=Math.min(near,p.getZ(i));far=Math.max(far,p.getZ(i))
    }
    const x=right<left?.104*a:clamp((left+right)*.5,-.19,.19),z=far<near?0:clamp((near+far)*.5,-.238,.139)
    if(garment&&body==='C04'){
      // These heels are set 20 cm forward of the back-heavy train. Carry
      // the short fitted gaiter with the ankle until it clears the heel.
      d.lathe(0x373044,L.ankle,[
        [.061,.024,.029,x,-.188],[.081,.033,.04,x,-.185,0x494051],
        [.088,.033,.041,x,-.185,0x986c43],[.094,.035,.042,x,-.183],
        [.155,.04,.049,.049*a,-.166,0x454050,mix(L.ankle,L.knee,.29)],
        [.244,.049,.054,.068*a,-.117,0x383243,mix(L.ankle,L.knee,.608)],
        [.336,.058,.061,.081*a,-.059,0x383243,mix(L.knee,0,.49)],
        [.454,.063,.068,.088*a,-.038,0x43384a,mix(L.knee,0,.839)],
        [.669,.069,.072,.087*a,0,0x3f3548,0]
      ],14,6,.028)
      continue
    }
    if(garment){
      const rx=clamp((right-left)*.5+.009,.038,.088),rz=clamp((far-near)*.5+.011,.046,.089)
      const cuff=boots.cut-.039
      const robe=body==='C02'?0x885244:body==='C04'?0x34364c:body==='R04'?0x302632:body==='R07'?0x4b4338:0x37333a
      const under=body==='C02'?0xd3a697:body==='C04'?0x605e78:body==='R04'?0x514957:body==='R07'?0x6f614f:0x494048
      d.lathe(robe,L.knee,[
        [cuff-.023,.018,.018,x,z,robe,L.ankle],
        [cuff,rx*.94,rz*.94,x,z,robe,mix(L.ankle,L.knee,smooth(cuff,.05,.118))],
        [cuff+.006,rx,rz,x,z,0x94826d],
        [cuff+.012,rx*1.05,rz*1.05,x,z,under],
        [cuff+.029,rx*1.07,rz*1.07,x,z,robe],
        [cuff+.071,rx*1.081,rz*1.077,x,z,under],
        [.376,.064,.068,.102*a,z*.4,robe,mix(L.knee,0,.649)],
        [.44,.066,.068,.101*a,0,under,mix(L.knee,0,.77)],
        [.47,.068,.069,.101*a,0,under,mix(L.knee,0,.837)],[.518,.072,.076,.101*a,0,robe,0],
        [.682,.076,.083,.1*a,0,robe,0],[.851,.079,.082,.089*a,0,robe,0]
      ],14,5,.038)
      continue
    }
    const rx=clamp((right-left)*.5+.007,.043,.068),rz=clamp((far-near)*.5+.008,.049,.073)
    const cloud=0xd5d3d1,shade=0x9996a0,welt=0xad8e60
    d.lathe(cloud,L.knee,[
      [.103,.022,.028,x,z,0x413846],[.135,rx*.96,rz*.93,x,z,0x413846],
      [.14,rx,rz,x,z,welt],[.146,rx,rz,x,z,0x5c5663],[.169,rx,rz,x,z,0x544c56],
      [.172,rx*1.05,rz*1.04,x,z,welt],[.178,rx*1.05,rz*1.04,x,z,shade],
      [.212,rx*1.18,rz*1.12,x,z,0xc2bfbd],[.23,rx*1.16,rz*1.06,x,z,0xa69f9f],
      [.248,.064,.068,x,z,cloud],[.286,.068,.072,x,z,0xb1aeb5],
      [.329,.07,.075,x,z,cloud,mix(L.knee,B.front,.073)],
      [.405,.064,.068,.104*a,0,0xcdc9c7,mix(L.knee,0,.511)],
      [.448,.071,.077,.104*a,0,0xb3b2b9,mix(L.knee,0,.544)],
      [.472,.074,.08,.104*a,0,cloud,mix(0,L.thigh,.32)],
      [.514,.074,.078,.102*a,0,shade,mix(0,L.thigh,.21)],
      // C01's inner gaiter finishes under the sash. The outer silk draws
      // in sharply as the arm travels backwards. Taper the concealed
      // top three rings into that opening, leaving the knee and boot alone.
      [.59,.071,.074,.079*a,0,cloud,mix(0,L.thigh,.113)],
      [.741,.052,.055,.058*a,.005,0xb2afb1,0],
      [.892,.042,.044,.046*a,.011,0xa8a6aa,mix(L.thigh,0,.67)]
    ],24,6,.034)
  }
  if(garment)d.region('equipment')
  return garment?null:d.bake(r,{roughness:.66})
}
function gownWeight(B,long,extraHair,body,cuff,kind,boots,travelling=false){
  const hem={R01:.201,R04:.097,R05:.204,R07:.244,R10:.15,R14:.312,R16:.08}[body]
  const edge={R01:.273,R04:.23,R07:.336,R10:.262,R14:.255,R16:.269}[body]??.214
  function armReach(a,y,z){
    const hand=smooth(-z,.028,.154)*smooth(y,1.083,.891)*smooth(y,.614,.77)
    return smooth(y,.341,.88)*smooth(a+.041*hand,.097,.303)*smooth(y,1.48,1.375)
  }
  return (x,y,z,i)=>{
    const a=abs(x),s=x<0?-1:1,arm=B.arms[s],leg=B.legs[s]
    const foot=boots?.mask[i]
    if(foot&&(long||y<.27)){
      const L=B.legs[foot],ankle=smooth(y,.136,.067),toe=smooth(z,L.ball+.016,L.ball-.017)
      const w=long&&!boots.free?smooth(y,boots.cut,Math.max(.061,boots.cut-.109)):1
      return [L.toe,w*ankle*toe,L.ankle,w*ankle*(1-toe),L.knee,w*(1-ankle),L.panel,1-w]
    }
    if((body||kind>=4)&&y<(body?.62:.63)&&!long){
      const breadth=.031+.113*smooth(y,.268,.436)
      const seam=smooth(x,-breadth,breadth),hip=smooth(y,.38,.464)
      const w=smooth(y,body?.62:.63,.464),A=B.legs[-1],C=B.legs[1]
      return y<.464?[A.knee,(1-hip)*(1-seam),C.knee,(1-hip)*seam,A.thigh,hip*(1-seam),C.thigh,hip*seam]:
        [0,1-w,A.thigh,w*(1-seam),C.thigh,w*seam]
    }
    if(long&&(travelling||!extraHair)&&y<(body?.62:.822)){
      const armWeight=body?0:armReach(a,y,z)
      const lower=smooth(y,body?.62:.822,body?.347:.527)*(1-armWeight)
      const front=smooth(z,.224,-.209)
      const side=smooth(a,0,.293)*smooth(y,body?.347:.527,.129)*.466
      const leading=lower*front*(1-.65*side)
      const pleat=lower*side*(1-.35*front)
      const core=1-armWeight-lower
      return [B.front,leading,y<(body?.347:.527)?leg.panel:0,pleat+core,B.hem,Math.max(0,lower-leading-pleat),arm.elbow,armWeight]
    }
    if(y>1.52)return B.head
    if(y>1.438)return mix(B.spine,B.head,smooth(y,1.44,1.515))
    if(extraHair&&z>.074&&y>1.07&&a<.151){
      const p=smooth(y,1.07,1.17)*smooth(z,.074,.146)*smooth(a,.151,.078)
      return mix(B.spine,B.hair,p)
    }
    if(kind===4||kind===5){
      const top=kind===4?1.184:1.002
      if(y>.63&&y<1.305){
        const torso=smooth(y,.828,1.074)
        const blend=smooth(y,top-.119,top)
        const natural=smooth(a,kind===4?.113:.141,kind===4?.229:.276)
        const w=y<.68?0:cuff?.[i]?(1-blend)*(cuff[i]-1)+blend*natural:natural
        const fore=smooth(y,1.218,1.067)
        return [0,(1-w)*(1-torso),B.spine,(1-w)*torso,arm.upper,w*(1-fore),arm.elbow,w*fore]
      }
    }
    if(body&&y>=.62&&y<1.438){
      const edgeL=body==='R04'?.227:body==='R10'?.242:body==='R07'?.305:Math.min(edge,.261)
      const boundary=edgeL-(edgeL-.185)*smooth(y,.926,1.297)
      const natural=smooth(a,boundary-.053,boundary+.056)
      const separate=cuff?.[i]===2?smooth(a,.114,.206):0
      const grip=(cuff?natural+(separate-natural)*smooth(y,.926,.82):natural)
        *smooth(y,.62,cuff?.[i]===2?.717:.921)*smooth(y,1.438,1.336)
      const torso=smooth(y,.743,1.052),fore=smooth(y,1.225,1.059)
      return [0,(1-grip)*(1-torso),B.spine,(1-grip)*torso,arm.elbow,grip*fore,arm.upper,grip*(1-fore)]
    }
    if(hem&&y<hem+.048){
      const t=smooth(y,hem-.041,hem+.048),b=smooth(y,.074,.131)
      return [leg.ankle,(1-b)*(1-t),leg.knee,b*(1-t),B.hem,t]
    }
    if(y>.307){
      const body=smooth(y,.82,1.057)
      const boundary=.141+.026*smooth(y,1.217,.973)+.043*smooth(y,.8,.34)
      const hand=smooth(-z,.046,.131)*smooth(y,1.087,.893)*smooth(y,.661,.753)
      const sleeve=travelling||long&&!extraHair?armReach(a,y,z):smooth(a,boundary-.033,boundary+.087-.058*hand)*smooth(y,.307,.849-.11*hand)*smooth(y,1.48,1.375)
      const fore=smooth(y,1.218,1.073)
      if(y<.822&&long){
        const flow=smooth(y,.842,.316)
        return [0,(1-flow)*(1-sleeve),B.hem,flow*(1-sleeve),arm.elbow,sleeve]
      }
      if(y>=.822)return [B.spine,body*(1-sleeve),0,(1-body)*(1-sleeve),arm.upper,sleeve*(1-fore),arm.elbow,sleeve*fore]
    }
    if(kind===3&&y<.232){
      const shoe=smooth(a,.104,.064)*smooth(y,.111,.043)*smooth(z,.073,.031)
      return [leg.ankle,shoe,B.hem,1-shoe]
    }
    if((extraHair||kind===1||kind===2)&&y<.233){
      const shoe=smooth(y,.217,.051)*smooth(a,.24,.182)*smooth(a,.024,.069)*smooth(z,.132,.07)
      const cloth=smooth(y,.235,.103)*smooth(a,.025,.142)*.39
      return [leg.ankle,shoe,leg.thigh,(1-shoe)*cloth,B.hem,(1-shoe)*(1-cloth)]
    }
    if(y<.08&&(!long||a<.153&&z<.061))return mix(leg.ankle,leg.knee,smooth(y,.061,.093))
    if(!long)return y<.472?leg.knee:mix(leg.knee,leg.thigh,smooth(y,.47,.552))
    const cloth=smooth(y,.842,.316)
    const step=smooth(y,.51,.033)*smooth(a,.019,.135)*smooth(a,.366,.154)
    return [0,1-cloth,B.hem,cloth*(1-.43*step),leg.thigh,cloth*.43*step]
  }
}

// Clip at a smooth, position-dependent cutting line following the overlap of
// the sash and the hanging cuffs. Interpolate edges including UVs and normals,
// so the smaller riding mesh has a clean continuous seam.
function trimTunic(g){
  const p=g.attributes.position,indices=g.index?.array||Array.from({length:p.count},(_,i)=>i)
  const signed=new Float32Array(p.count),reuse=new Map(),next=[],attrs={}
  for(const name of ['position','normal','tangent','uv','color','openness'])if(g.attributes[name])attrs[name]=[]
  for(let i=0;i<p.count;i++){
    const x=abs(p.getX(i)),z=p.getZ(i),y=p.getY(i)
    const cuff=smooth(x,.144,.193)*(.16+.062*smooth(-z,.02,.083))
    signed[i]=y-.942+cuff
  }
  function point(a,b=a,v=0){
    const hash=Math.min(a,b)*p.count+Math.max(a,b)
    if(reuse.has(hash))return reuse.get(hash)
    const idx=attrs.position.length/3;reuse.set(hash,idx)
    for(const name in attrs){
      const src=g.attributes[name]
      for(let j=0;j<src.itemSize;j++)attrs[name].push(src.getComponent(a,j)*(1-v)+src.getComponent(b,j)*v)
    }
    return idx
  }
  for(let i=0;i<indices.length;i+=3){
    const pg=[]
    for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3],d=signed[a],e=signed[b]
      if(d>=0)pg.push(point(a))
      if((d<0)!==(e<0))pg.push(point(a,b,d/(d-e)))
    }
    for(let j=2;j<pg.length;j++)next.push(pg[0],pg[j-1],pg[j])
  }
  const t=new T.BufferGeometry()
  for(const name in attrs)t.setAttribute(name,new T.Float32BufferAttribute(attrs[name],g.attributes[name].itemSize))
  t.setIndex(next)
  return t
}
// Retain the sculpted face, the embroidery, and all light/dark variation in
// the weave. Only the pigment changes. Each resident owns separate uniforms,
// so edits never duplicate shared texture maps or invalidate the program.
function clothDye(material,pigments){
  material.customProgramCacheKey=()=> 'lj-villager-2'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,pigments)
    shader.vertexShader='varying vec3 restPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nrestPoint = position;')
    shader.fragmentShader=`varying vec3 restPoint;
      uniform vec3 coatTone;
      uniform vec3 skirtTone;
      uniform vec3 skinTone;
      uniform float dyeStrength;
      uniform float skinStrength;
      uniform float sleeve;
      uniform float seam;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float height=restPoint.y;
      float outerArm=smoothstep(sleeve-.042,sleeve+.015,abs(restPoint.x));
      float bareArm=outerArm*(1.-smoothstep(.946,1.101,height));
      float jaw=smoothstep(1.438,1.49,height);
      float cloth=smoothstep(.142,.222,height)*(1.-jaw)*(1.-bareArm);
      vec3 dye=mix(skirtTone,coatTone,smoothstep(seam-.03,seam+.025,height));
      float original=dot(diffuseColor.rgb,vec3(.213,.715,.072));
      float pigment=dot(dye,vec3(.213,.715,.072));
      vec3 thread=dye*(original+.008)/(.098+.27*pigment+.66*original);
      diffuseColor.rgb=mix(diffuseColor.rgb,thread,dyeStrength*cloth);
      float cheek=smoothstep(.049,.149,original)*smoothstep(.017,.071,diffuseColor.r-diffuseColor.b);
      float skin=cheek*max(bareArm*smoothstep(.638,.766,height),jaw*(1.-smoothstep(1.663,1.749,height)));
      diffuseColor.rgb=mix(diffuseColor.rgb,skinTone*original/(.17+.66*dot(skinTone,vec3(.213,.715,.072))),skinStrength*skin);
    `)
  }
}
function residentGoods(d,B,r,body,asset,hat,style,item,changedStyle){
  // The nine sculpts have different physiques. Find the left hand, and
  // attach the grip in the same elbow space as the glove.
  let palm=-.17,front=0,back=0,minimum=-.21
  for(const [g] of asset.parts){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i)
      if(x<minimum&&y>.827&&y<.914)minimum=x
    }
  }
  palm=body==='R07'?-.396:minimum+.032
  for(const [g] of asset.parts){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i)
      if(x<minimum+.072&&y>.827&&y<.914){front=Math.min(front,z);back=Math.max(back,z)}
    }
  }
  const z=(front+back)*.5-.013
  B.grip=r.bone('grip',palm,.823,z,B.arms[-1].elbow)
  B.canopy=r.bone('canopy',-palm,.823,z,B.arms[1].elbow)
  wares(d,B,item)
  const elbow=B.arms[-1].elbow
  for(let i=0;i<d.w.length;i++){
    if(d.w[i]!==elbow)continue
    d.x[i*3]+=palm+.315
    d.x[i*3+2]+=z+(item==='pole'||item==='umbrella'?.128:.092)
    d.w[i]=B.grip
  }
  const head=B.head
  if(hat){
    const top=1.855
    d.lathe(0x92603b,head,[[1.655,.308,.308],[1.66,.31,.31,0,0,0xe9c490],[1.675,.305,.305,0,0,0xb88a51],[1.764,.181,.181],[1.81,.102,.102],[top,.046,.046],[top+.003,0,0]],24)
    d.lathe(0x563924,head,[[1.759,.19,.19],[1.779,.16,.16]],24)
    for(let i=0;i<16;i++){
      const x=sin(i*TAU/16),z=cos(i*TAU/16)
      d.path(0x9b6e37,head,[[.303*x,1.675,.303*z,.003],[.19*x,1.765,.19*z,.003],[.04*x,top,.04*z,.002]],4)
    }
    for(const a of both)d.path(0x4f3a27,head,[[a*.109,1.686,.006,.003],[a*.097,1.557,.002,.004],[0,1.472,-.038,.004]],4)
  }else if(changedStyle){
    const h=style===7?0x9a948b:hairBlack
    if(style===0||style===6)d.lathe(style===0?0x453735:0x668065,head,[[1.669,.114,.128,0,.017],[1.754,.131,.135,0,.016],[1.815,.081,.097,0,.02],[1.829,0,0]],16)
    if(style===1||style===2||style===5)d.oval(h,head,0,style===1?1.632:1.77,.121,.101,.094,.088)
    if(style===3||style===4)for(const s of both)d.oval(h,head,s*.099,style===3?1.615:1.748,.032,.07,.07,.073)
    if(style===2||style===7)d.path(h,head,[[0,1.762,.081,.046],[.015,1.639,.161,.049],[.046,1.412,.181,.034],[.057,1.261,.193,.006]],9,11)
    if(style===5)for(let i=0;i<3;i++){
      d.path(gold,head,[[0,1.74,.125,.006],[.2-i*.043,1.77+i*.043,.14,.004]],6)
      d.oval(i%2?gold:ivory,head,.2-i*.043,1.77+i*.043,.14,.014)
    }
  }
}
// Footfall clock in travelled metres. A planted shoe retains its world
// position and yaw, then releases into a swing with matching end velocity.
// The two ankle targets share one pelvis constraint, so a planted leg
// does not grow or detach when the other knee folds on a slope.
function makeSteps(B,J,size,hero,kind,width){
  const feet=both.map(a=>({a,L:B.legs[a],x:0,z:0,yaw:0,planted:false}))
  const result={feet,run:0,sprint:0,effort:0,phase:0,step:0,turn:0,drive:0,jump:0,lean:0}
  const quat=new T.Quaternion(),rot=new T.Euler()
  let phase=.362,pace=0,lastYaw,side=0,front=1,airtime=0,turn=0,drive=0
  let stop=Infinity,warm=0
  const wave=(a)=>Math.atan2(sin(a),cos(a))
  function advance(s,walk,move,enabled,land,seed){
    const scale=size*(move?.scale||1)
    const dt=clamp(s.dt||0,0,.08333),t=s.t+seed
    const yaw=move?.yaw??0,delta=wave(yaw-(lastYaw??yaw))
    lastYaw=yaw
    const c=cos(yaw),d=sin(yaw),wx=move?.gaitVx??-d*walk,wz=move?.gaitVz??-c*walk
    const onAir=hero&&enabled&&s.onFoot===false
    const xvel=(c*wx-d*wz)/scale,zvel=(d*wx+c*wz)/scale
    const speed=enabled?clamp(Math.hypot(xvel,zvel),0,9.5):0
    const spin=enabled&&dt>0&&abs(delta)<.72?delta/dt:0
    const stepSpeed=Math.max(speed,Math.min(.67,abs(spin)*.256))
    const previous=pace
    pace+=(stepSpeed-pace)*(1-Math.exp(-dt*(stepSpeed>pace?17:12)))
    turn+=(clamp(spin*.39,-1,1)-turn)*(1-Math.exp(-dt*8))
    drive+=(clamp((pace-previous)/Math.max(dt,.001)*.052,-1,1)-drive)*(1-Math.exp(-dt*11))
    airtime=onAir?airtime+dt:0
    if(!enabled){pace=0;turn=0;drive=0;phase=.362;stop=Infinity;warm=0}
    const jump=onAir?smooth(airtime,0,.112)*smooth(s.vy??0,-5.8,-1.1):0
    const run=smooth(pace,1.48,3.84),sprint=smooth(pace,3.94,6.75)
    const effort=smooth(pace,.018,.87),idle=pace<.017
    const hz=(.685+.251*Math.min(2.22,pace)+.134*Math.max(0,pace-2.22))*(1+.035*sin(seed*11.16))
    const frequency=hz*smooth(pace,.006,.441)
    const cycle=frequency>.08?clamp(pace/frequency,.36,4.8):.41
    const duty=Math.min(.611-.191*run,(.673-.021*run+.053*sprint)/cycle)
    if(idle)phase=.362
    else phase=(phase+dt*frequency*(1-.54*jump))%1
    if(enabled&&stepSpeed<.21&&pace<.42&&stop===0){
      let wait=0
      for(const f of feet){
        f.setX=f.x;f.setZ=f.z;f.setYaw=f.yaw
        f.delay=wait
        if(Math.hypot(f.x,f.z)>.037)wait+=.205
      }
    }
    if((stepSpeed>=.21||pace>=.42)&&enabled)stop=0
    else if(enabled)stop+=dt
    if(idle)warm=0
    else warm=Math.min(1,warm+dt*6.9)
    if(speed>.026){
      const blend=1-Math.exp(-dt*21)
      side+=(xvel/speed-side)*blend;front+=(-zvel/speed-front)*blend
    }else if(idle){front=1;side=0}
    const reach=cycle*duty*.5*clamp(speed/Math.max(stepSpeed,.08))*smooth(pace,.005,.27)*smooth(warm,0,1)
    const centerZ=.064*run+.016*sprint
    const beat=TAU*(phase-.5*duty),step=-sin(beat)*effort
    const sway=.023*effort*(1-.69*run)*cos(beat)
    const impact=(.5+.5*cos(2*beat))**1.24
    const hips=J[0],stance=kind===3?.004:.0046
    let hipY=stance-.067*land-.016*abs(drive)
      -.012*effort-.055*effort*(1-impact)*(1-run)-run*(.007+.066*impact)
    let drape=0,grade=0
    const ground=move?.floor,origin=move?.pos
    function height(x,z){
      if(!ground||!origin||onAir)return 0
      const h=ground(origin.x+scale*(x*width*c+z*d),origin.z+scale*(z*c-x*width*d),origin.y+.04)-origin.y
      return abs(h)<.323?h/scale:0
    }
    const heel=.186-.094*run-.073*sprint,toe=.361+.141*run+.093*sprint
    const backward=front<-.17
    for(const f of feet){
      const {a,L}=f,q=(phase+(a<0?.5:0))%1,stancePhase=q/duty
      let planted=q<duty&&!idle&&!onAir
      const u=clamp((q-duty)/(1-duty)),v=clamp(stancePhase)
      const flight=sin(PI*u),lift=flight**1.59
      // Late swing is a quick backward sweep under the hip. Match stance
      // speed at heel strike, without overextending the leading knee.
      const arc=u*(1-u)**(2+3*run)-u**(3+9*run)*(1-u)
      const travel=centerZ+reach*(u>0?1-2*smooth(u,0,1)+Math.min(10,cycle*(1-duty)/Math.max(.02,reach))*arc:2*v-1)
      const spinStep=clamp(spin,-3.28,3.28)*.058*a*(speed<.45?1:.42)
      const inward=effort*clamp(abs(L.center??.104)-.101,-.012,.071)*(1-.5*abs(side))
      // Aim the arriving toe at the heading halfway through its coming
      // contact. On a bend the outside foot has a longer arc to traverse.
      const prediction=clamp(spin*duty*.5/Math.max(.565,frequency),-.72,.72)*effort
      const arcPhase=u>0?2*smooth(u,0,1)-1:1-2*v
      const radial=-Math.tan(prediction*.5)*reach*front+a*.104*(cos(prediction)-1)
      let x=-side*travel-a*inward+radial*(1-flight)
      let z=front*travel+sin(beat)*spinStep-a*.104*sin(prediction)*arcPhase
      let yawOffset=prediction*arcPhase
      let pitch=u>0?
        -toe-(.21+.19*run+.117*sprint)*sin(PI*clamp(u/.715))+(toe+heel)*smooth(u,.32,.91):
        heel*smooth(v,.283,0)-toe*smooth(v,.62,1)
      let bend=u>0?toe*smooth(u,.24,0):toe*smooth(v,.62,1)
      const tilt=effort*(backward?-.41:1)*(.43+.57*abs(front))
      pitch*=tilt;bend*=Math.max(0,tilt)
      const prevX=f.x+a*.104,prevZ=f.z
      const heldX=prevX*cos(delta)-(prevZ*sin(delta)+xvel*dt)/width-a*.104
      const heldZ=prevZ*cos(delta)+width*prevX*sin(delta)-zvel*dt
      if(planted&&(f.planted||previous<.017)&&abs(delta)<.72){
        x=heldX;z=heldZ
        yawOffset=clamp(f.yaw-delta,-1.2,1.2)
      }else if(!planted&&!idle){
        if(f.planted){
          f.offX=heldX+side*reach+a*inward+xvel*dt-radial
          f.offZ=heldZ-front*(reach+centerZ)+zvel*dt-a*.104*sin(prediction)
          f.offYaw=f.yaw+prediction
        }
        const release=smooth(u,.65,0)*effort
        x+=(f.offX||0)*release;z+=(f.offZ||0)*release;yawOffset+=(f.offYaw||0)*release
      }
      if(idle){x=0;z=0;yawOffset=0;f.offX=f.offZ=f.offYaw=0}
      let closing=0
      if(stop>0&&stop<.466&&f.setX!==undefined){
        const u=clamp((stop-f.delay)/.223),remain=1-smooth(u,0,1)
        closing=Math.min(.054,Math.hypot(f.setX,f.setZ)*.48)*sin(PI*u)**2
        x=f.setX*remain;z=f.setZ*remain;yawOffset=f.setYaw*remain
        planted=u===0||u===1
      }else if(stop>=.466)f.setX=undefined
      x=clamp(x,-.316,.316)
      x=a*Math.max(-.087-.041*abs(turn),x*a)
      z=clamp(z,-.488,.492)
      f.planted=planted;f.x=x;f.z=z;f.yaw=yawOffset;f.q=q
      const footX=x+(L.center??.104*a)
      const h=height(footX,z)
      const gradient=ground&&origin?clamp((height(footX,z-.093)-h)/.093,-.76,.76):0
      const cross=ground&&origin?clamp((height(footX+.081,z)-h)/.081,-.76,.76):0
      const slope=Math.atan(gradient),camber=Math.atan(cross)
      drape=Math.max(drape,(kind<0?.057:.245)*Math.hypot(gradient,cross))
      grade=Math.max(grade,abs(gradient)*.333+abs(cross)*.13)
      const footLift=closing+effort*lift*(.104+.187*run+.114*sprint)*(.99+.37*cos(PI*u))
      const rock=pitch>0?L.heel:L.ball
      const up=.102*cos(pitch)+rock*sin(pitch)
      const along=rock*(1-cos(pitch))+.102*sin(pitch)
      const takeoff=smooth(s.vy??0,-2,4.8)
      const hang=(a===1?.237+.069*takeoff:.162-.072*takeoff)*jump
      const center=(L.center??.104*a)-.104*a
      f.dx=x-sway+along*sin(yawOffset)-up*sin(camber)
      f.dy=stance-(L.sole||0)+h-center*sin(camber)+footLift+up*cos(slope)*cos(camber)-along*sin(slope)+hang
      f.dz=z+along*cos(slope)*cos(yawOffset)+up*sin(slope)
      f.dz+=jump*((a===1?-.269:.227)-f.dz)
      f.pitch=pitch+slope-jump*(a===1?.22:.64)
      f.roll=camber;f.bend=bend;f.lift=footLift+hang
      f.limit=f.dy+Math.sqrt(Math.max(0,(.79799-.004*effort)**2-f.dx**2-f.dz**2))-.9
      f.unloaded=onAir?1:planted?0:smooth(Math.min(u,1-u),0,.022)
    }
    hipY-=grade*(.47+.53*effort)
    for(const f of feet){
      const deficit=Math.max(0,hipY-f.limit)
      hipY-=deficit*(1-f.unloaded)
      // Never drag the pelvis down with a fully extended swinging leg.
      // The loaded foot wins and the free shoe clears the floor earlier.
      f.dy+=f.unloaded*deficit
    }
    if(!enabled)hipY=0
    hips.position.set(sway,hipY,0);hips.rotation.set(0,0,0)
    let forwardKnee=0
    for(const f of feet){
      const {L,a}=f,thigh=J[L.thigh],knee=J[L.knee],ankle=J[L.ankle]
      const low=.9+hipY-f.dy,D=Math.hypot(f.dx,low)
      const beta=Math.acos(clamp((D*D+f.dz*f.dz-.43**2-.368**2)/(2*.43*.368),-1,1))
      const hip=Math.atan2(-f.dz,D)+Math.atan2(.368*sin(beta),.43+.368*cos(beta))
      forwardKnee=Math.max(forwardKnee,.43*sin(hip))
      thigh.rotation.set(enabled?hip:0,0,enabled?Math.atan2(f.dx,low):0,'ZXY')
      knee.rotation.set(enabled?-beta:0,0,0)
      if(enabled){
        quat.copy(thigh.quaternion).multiply(knee.quaternion).invert()
        ankle.quaternion.setFromEuler(rot.set(f.pitch,f.yaw,f.roll,'YZX')).premultiply(quat)
      }else ankle.rotation.set(0,0,0)
      J[L.toe].rotation.x=enabled?f.bend:0
      const panel=J[L.panel]
      const clothLift=.37*f.lift+.073*effort+.072*run+.041*sprint+(kind===3?.009:0)
      panel.position.set(.104*a+.44*f.dx,.38-hipY+drape+clothLift,
        .704*f.dz+.021*effort+.018*run+.029*sprint)
      panel.rotation.x=enabled?-.066*run-.083*sprint+.217*f.dz:0
    }
    const kneeReach=enabled?Math.max(0,forwardKnee-.054):0
    J[B.front].rotation.x=clamp(kneeReach*(kind<0?.52:.65),0,.31)
    J[B.front].position.y=.953+.068*run+.045*sprint+.62*(drape-hipY)
    J[B.front].position.z=hero?-.535*kneeReach:-.112*kneeReach
    Object.assign(result,{run,sprint,effort,phase,step,turn,drive,jump,beat,drape,hipY,frequency,duty,pace})
    return result
  }
  return {advance,result}
}
export function makeHuman(id,source,wardrobe={},hand,body=id){
  const crowd=id[0]==='R',k=crowd?-1:Number(id.slice(1))-1,hero=k===0
  const cfg=crowd?villagers[Number(id.slice(1))-1]:null
  const r=new Rig(id),B=bones(r),J=r.joints
  const asset=fromAsset(source),long=crowd?['R01','R04','R05','R07','R10','R14','R16'].includes(body):k>=0&&k<4
  const bone=B.arms[-1].elbow
  const [coat,skirt,trim,sash,hair,skin,height,width]=crowd?[
    wardrobe.color||cfg.color,cfg.skirt,0xd1ad7d,0x654735,
    cfg.hair===7?0xb2a599:hairBlack,wardrobe.skin||0xe1ab82,cfg.height,cfg.width
  ]:robes[k]
  const extra=!crowd,style=wardrobe.hair??cfg?.hair??(hero?2:1),hat=wardrobe.hat??cfg?.hat
  const tailors={coat,trim,skirt,sash,hair,skin,height,width,kind:k,hat,style,extra,long,face:wardrobe.face||1,skirted:crowd&&[1,4,5,6,7].includes(style)}
  let tails=[],bottom=null,riding=[],cuts=[]
  const veilLight=hero?{value:0}:null,trainLight=hero?{value:0}:null
  let tailor,fit
  if(asset){
    if(cfg){
      const pigments={coatTone:{value:new T.Color(coat)},skirtTone:{value:new T.Color(skirt)},
        skinTone:{value:new T.Color(skin)},dyeStrength:{value:0},skinStrength:{value:0},
        sleeve:{value:body==='R07'?.305:body==='R01'?.271:.208},
        seam:{value:body==='R05'||body==='R01'?1.042:body==='R07'?.557:.879}}
      for(const [,m] of asset.parts)for(const mat of [m].flat())clothDye(mat,pigments)
      let lastCoat,lastSkin
      tailor=v=>{
        const c=v.color||cfg.color,f=v.skin||'#e1ab82'
        if(c!==lastCoat){
          pigments.coatTone.value.set(c)
          pigments.dyeStrength.value=c!==cfg.color?.931:body!==id?.889:.088
          lastCoat=c
        }
        if(f!==lastSkin){
          pigments.skinTone.value.set(f)
          pigments.skinStrength.value=f==='#e1ab82'?0:.747
          lastSkin=f
        }
        J[B.head].scale.x=clamp(v.face??1,.86,1.16)
      }
      tailor(wardrobe)
    }
    const garment=cfg||long&&!hero?new Form():null
    for(const [g,mat] of asset.parts){
      g.scale(1.8/asset.h,1.8/asset.h,1.8/asset.h)
      if(!cfg){refineForm(g,k);finishSurface(g,mat,0,0,k)}
      const boots=fitBoots(B,r,g,body)
      if(garment&&long)releaseBoots(g,boots,B,r,garment,body)
      const bind=gownWeight(B,long,hero,cfg?body:null,cfg||k>=4?cuffs(source,body,g):null,k,boots,hero)
      if(!cfg)fit=releaseHands(g,k)
      const full=r.mesh(g,mat,bind)
      linkCuffs(g,B,fit)
      if(hero){
        const cropped=trimTunic(g)
        const seated=r.mesh(cropped,mat,gownWeight(B,long,hero,null,null,k,null))
        linkCuffs(cropped,B,fit)
        seated.visible=false
        cuts.push([full,seated])
        bottom=releaseBoots(g,boots,B,r)
        if(bottom){
          const ids=g.attributes.skinIndex,weights=g.attributes.skinWeight,p=g.attributes.position
          for(let i=0;i<p.count;i++)if(boots.mask[i]){
            const w=bind(p.getX(i),p.getY(i),p.getZ(i),i)
            ids.setXYZW(i,w[0],w[2],w[4],w[6]);weights.setXYZW(i,w[1],w[3],w[5],w[7])
          }
        }
      }
    }
    if(garment){
      if(cfg)residentGoods(garment,B,r,body,asset,hat,style,wardrobe.item??cfg.item,style!==cfg.hair||body!==id)
      garment.bake(r)
    }
  }else{
    const d=new Form()
    hairAndFace(d,B,tailors);upperTunic(d,B,tailors)
    if(!hero)lowerTunic(d,B,tailors)
    if(cfg)wares(d,B,wardrobe.item??cfg.item)
    d.bake(r)
    if(hero){
      const lower=new Form();lowerTunic(lower,B,tailors);bottom=lower.bake(r)
    }
  }
  if(hero){
    const d=new Form()
    tails=streamers(d,r,B,asset)
    if(!asset)for(let j=0;j<8;j++){
      const x=(j-3.5)*.015
      d.path(j%2?0x18151d:0x292129,B.hair,[
        [x*.68,1.714,.079,.026,B.head],[x,1.578,.111,.037,B.head],
        [x*1.3,1.398,.172,.031],[x*1.13,1.22,.175,.02],[x*.92,1.058+abs(x),.164,.001]
      ],8,14)
    }
    saddleSilk(d.bake(r),true,veilLight)
    riding=[ridingDress(r,B,false),ridingDress(r,B,true)]
    riding.forEach(m=>{m.visible=false;saddleSilk(m,false,trainLight)})
  }
  if(hand){
    J[bone].add(hand);hand.position.set(-.049,-.286,-.069)
  }
  const hands=crowd?null:articulatedHands(r,B,{k,asset,fit,skin,hand})
  const natural=characterMotion(r,B,k)
  const cloth=garmentMotion(r,B,{hero,k,asset,body,cuts,riding})
  const study=hero&&hands?readerGesture(r,B,hands,cuts):null
  r.finish()
  const scale=height/1.8
  r.group.scale.set(scale*(!asset?width:cfg?clamp(width/villagers[Number(body.slice(1))-1].width,.92,1.106):1),scale,scale)
  let wasSeated=false,salute=0,stream=0,hairDrift=.18,silkPhase=0
  // Filter in saddle space. The seat and grip remain fixed. The chest
  // absorbs the short stroke, and the free tresses follow the longer arc.
  let mounted=0,slipPhase=0,prevPressure=0,lastRide=0,pace=0,coast=0,eddy=0,aim=0,surge=0,seatMean=0,seatLoad=0
  const cruise=[0,28,22,23,25,33]
  const steps=makeSteps(B,J,scale,hero,k,r.group.scale.x/scale)
  const gripFrame=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.229)
  const lock=new T.Quaternion()
  function update(s,walk=0,ride=0,flying=0,pose='idle',look=0,seed=0,pitch=0,bank=0,move=hero?s:null,bob=0){
    const spine=J[B.spine],head=J[B.head],t=s.t+seed
    const meet=hero&&s.encounter?.ready?s.encounter:null
    const receive=hero&&!ride&&!flying&&!meet?s.receiveLamp:null
    const reach=meet?.reach??receive?.reach??0,procession=pose==='procession'
    const sitting=hero&&!ride&&['sit','倚窗','boat'].includes(pose)
    const seated=ride||sitting
    if(hero&&!!seated!==wasSeated){
      wasSeated=!!seated
      if(bottom)bottom.visible=!seated
      for(const [whole,cut] of cuts){whole.visible=!seated;cut.visible=!!seated}
    }
    if(hero){
      const sun=ride?clamp(1-.89*(s.night||0)-.4*(s.overcast||0)):0
      veilLight.value=.54*sun;trainLight.value=.18*sun
      riding[0].visible=ride>=3
      riding[1].visible=ride===1||ride===2||!!sitting
    }
    const land=hero&&!seated&&!flying?clamp(s.touchdown||0):0
    const gait=steps.advance(s,walk,move,!seated&&!flying,land,seed)
    const {run,sprint,step,effort,turn,drive,jump,beat,drape,hipY}=gait
    const glide=flying&&!ride?1:0
    const air=flying?clamp((s.speed||0)/19):0
    const breeze=.12+(s.wind||0)*.22+air*.39+effort*.13+run*.107+sprint*.147+jump*.089
    const welcome=id==='C05'&&pose==='wave'&&!ride&&walk<.2
    salute=clamp(salute+(welcome?1.56:-1.4)*clamp(s.dt||1/60,0,.075))
    const greet=salute*salute*(3-2*salute)
    const wave=(pose==='wave'&&id!=='C05')||pose==='回袖',dance=pose==='dance',lamp=pose==='lamp'||pose==='执灯'
    const lean=(pose==='负手'?-.08:0)+(pose==='拈纸'?.16:0)+(dance?.097:0)
    const swell=sin(2.4*t)
    J[B.hem].position.y=.94-hipY+drape+.044*effort+.049*run+.075*sprint
    const leanRun=.037*effort+.092*run+.107*sprint+.081*drive+.055*jump
    spine.rotation.set(-.027-leanRun-(ride?.147+air*.062+pitch*.117:glide?.19+air*.35:lean)+.009*swell-.149*land,
      -(.083+.036*run)*step+.171*turn+(dance&&!ride?.5*sin(t*1.57):0),.033*step+.154*turn*effort+(ride?-bank*.091:dance?.12*cos(t*1.57):0))
    head.rotation.set(.009*sin(2*t)+.053*(pose==='拈纸'?-3:1)+glide*.21+(ride?.14:0)+.67*leanRun,
      .066*step+clamp(look+.239*turn,-.69,.69)+(pose==='回眸'?.94:.041*sin(t)),.021*cos(t*1.17)-.083*turn)
    if(hero&&s.previewWalk&&!s.previewArc&&s.walkScene===0){
      const h=s.rideTime%24, lift=smooth(h,.96,2.24), turn=smooth(h,2.32,4.08)
      head.rotation.x+=-.142+.103*lift-.012*turn
      head.rotation.y+=-.207+.121*lift+.216*turn
      head.rotation.z+=.045-.062*lift
    }
    const astride=hero&&ride
    if(astride){
      const dt=clamp(s.dt||0,0,.083),reset=ride!==mounted||t<lastRide||t-lastRide>.27
      const pressure=flying?clamp((s.speed||0)/(cruise[ride]||25),0,2.18):0
      const steer=flying?clamp(s.bank??bank,-.48,.48):0
      const fast=1-Math.exp(-9*dt),slow=1-Math.exp(-4.7*dt)
      if(reset){
        pace=coast=pressure;aim=eddy=steer
        seatMean=bob;seatLoad=surge=0;slipPhase=3.06*(t-dt);prevPressure=pressure
      }else{
        pace+=(pressure-pace)*fast
        coast+=(pace-coast)*slow
        aim+=(steer-aim)*fast
        eddy+=(bank-eddy)*slow
        seatMean+=(bob-seatMean)*slow
        seatLoad+=(clamp(bob-seatMean,-.076,.076)-seatLoad)*fast
        surge+=(clamp(pressure-coast,-.82,.82)-surge)*fast
      }
      // Advect one shared gust along both layers. A bank changes the
      // lateral flow but cannot flip one tail over the rider's back.
      slipPhase+=dt*(3.06+.87*(pressure+prevPressure)+.57*(s.wind||0))
      prevPressure=pressure
      // A single forward fold about the belt. Small compression on the
      // rising stroke depends on this mount's actual lift, not a free sine.
      const fold=clamp(.069*pace+.024*surge-.048*pitch+.155*seatLoad,0,.173)
      spine.rotation.set(-.176-fold+.006*swell,.103*aim,.079*bank)
      // Look into the bend without letting the horizon roll with the tack.
      head.rotation.set(.184+.71*fold-.153*pitch+.005*sin(2*t),
        .363*aim+.012*sin(t)+(pose==='回眸'?.76:0),-.39*bank+.006*cos(1.17*t))
      lastRide=t
    }
    mounted=astride||0
    if(meet){
      spine.rotation.y=-.149*reach;spine.rotation.x-=.059*reach
      head.rotation.x+=meet.gaze+.064*reach
      head.rotation.y+=.185*reach
      head.rotation.z-=.064*meet.attention
    }else if(receive){
      spine.rotation.y-=.099*reach
      head.rotation.x+=.22*reach
      head.rotation.y+=.147*reach
    }else if(procession){
      head.rotation.x+=.314+.071*sin(t*1.71)
      spine.rotation.x+=.035+.015*cos(t*2)
    }
    J[B.hair].rotation.set(-breeze*.51-.04*sin(t*2.31),0,.05*sin(t*1.84)+breeze*.06)
    if(astride)J[B.hair].rotation.set(-.097-.159*coast-.026*sin(t*2.31),-.21*aim,.075*eddy+.024*sin(t*1.84))
    J[B.hem].rotation.set(-.018-breeze*(k===3?.132:.37)-run*.155-sprint*.216+.042*effort*sin(2*beat-.64),
      .06*sin(t*2.74)+.09*step-.14*turn,.037*step+.023*sin(t*2.1)-.078*turn)
    J[B.ride].rotation.set(-.046*sin(t*4.2)-.04,.045*cos(t*3.7),.036*sin(t*3.2))
    if(astride)J[B.ride].rotation.set(-.018-.022*sin(slipPhase),.029*cos(slipPhase*.74),.017*sin(slipPhase*.61))
    for(const a of both){
      if(sitting&&s.lampStudy){
        const [,,mid,tip]=B.cloak[a]
        J[B.ride].rotation.set(.119,0,.015)
        J[mid].rotation.set(.29+.018*sin(t*1.77+a),.013*a,.02*a)
        J[tip].rotation.set(-.357+.014*sin(t*1.77-1.28+a),.013*a,.013*a)
      }else if(astride){
        const [,,mid,tip]=B.cloak[a],power=.52+.29*clamp(coast)+.15*clamp(coast-1)
        const swell=slipPhase+a*.47
        J[mid].rotation.set(-power*.073*sin(swell-1.39),.033*cos(slipPhase*.72-.6),a*.035*sin(swell*.69))
        J[tip].rotation.set(-power*.134*sin(swell-2.78)+.048,.045*cos(slipPhase*.72-1.15),a*.057*sin(swell*.69-.79))
      }else if(hero&&seated){
        const [, ,mid,tip]=B.cloak[a],wind=(ride?.74:.18)+.43*air
        J[mid].rotation.set(wind*.081*sin(t*4.2-.97+a*.65),.061*cos(t*3.7-.37),.074*a*sin(t*3.11))
        J[tip].rotation.set(wind*.131*sin(t*4.2-1.94+a*.65),.078*cos(t*3.7-1.2),.099*a*sin(t*3.11-.69))
      }else if(hero){
        // A cut back to walking must not retain the hidden train pose.
        const [,,mid,tip]=B.cloak[a]
        J[mid].rotation.set(0,0,0);J[tip].rotation.set(0,0,0)
      }
      const A=B.arms[a],L=B.legs[a],phase=step*a,up=J[A.upper],elbow=J[A.elbow]
      const amp=asset?(ride?.92:k===5?.385:crowd?.68+.081*sin(seed*2.6):.55+.068*run):1
      const counter=-a*effort*sin(beat-.184-(crowd?.136*sin(seed*3):0))
      let spread=.026+effort*.067+.011*sin(2*t+a)+.24*jump+.071*land+.065*abs(turn)
      let forward=-counter*(.44+.369*run+.166*sprint)-.118*run+.241*a*jump
      let fore=.107+run*.794+.267*sprint+.137*effort-.168*counter+.094*jump
      if(glide){
        spread=.79+air*.21;forward=-.28-air*.71;fore=.09
      }else if(ride){
        spread=.04495;forward=.17214;fore=.67047
      }else if(sitting){forward=.35;fore=.57}
      else if(dance||wave){
        spread=.78+.48*sin(t*2+a);forward=.27+.42*cos(t*2+a);fore=.573
      }else if((lamp||pose==='拈纸')&&a===-1){forward=.47;fore=.98}
      else if(pose==='负手'){forward=-.5;fore=.11;spread=-.244}
      if(cfg&&asset){
        const item=wardrobe.item??cfg.item
        if(a===-1&&['bowl','cups','fan','pole','umbrella','knocker','scroll','basket','flowers'].includes(item)){
          const cup=item==='bowl'||item==='cups'
          forward=(cup?.194:.106)-phase*.046;fore=cup?.924:item==='fan'?.619:.289
          spread=cup?.075:.047
        }
        if(a===1&&s.weather===3&&J[B.canopy]?.children.length){forward=.073;fore=.46}
      }
      up.rotation.set(amp*forward,0,a*amp*spread)
      elbow.rotation.set(fore*amp,-a*(ride?.30911:0),a*(wave&&!ride?.44:0))
      if(greet>0&&a===-1){
        const sway=sin(t*6.1)
        up.rotation.x+=(.838+.034*sway-up.rotation.x)*greet
        up.rotation.z+=(-.489-.063*sin(t*3.05)-up.rotation.z)*greet
        elbow.rotation.x+=(1.879+.08*cos(t*6.1)-elbow.rotation.x)*greet
        elbow.rotation.z-=greet*(.369+.113*sway)
        elbow.rotation.y+=greet*.127
      }
      if(procession&&a===-1){
        up.rotation.set(.857+.046*cos(beat)+.065*sin(t),.08,-.082)
        elbow.rotation.set(1.08+.064*sin(t*1.63),.087,0)
      }else if(reach&&a===-1){
        const extend=meet?1.278:1.09,flex=meet?.541:.773
        up.rotation.x+=(extend-up.rotation.x)*reach
        up.rotation.z-=.033*reach
        elbow.rotation.x+=(flex-elbow.rotation.x)*reach
        elbow.rotation.y=.077*reach
      }
      if(hero){
        up.position.copy(r.start[A.upper]).sub(r.start[B.spine])
        if(ride){
          // Compensate the small clavicle excursion while banking. Grip,
          // cuff and forearm stay in a single saddle-space reference frame.
          lock.copy(spine.quaternion).invert().multiply(gripFrame)
          up.position.applyQuaternion(lock)
          up.quaternion.premultiply(lock)
        }
      }
      if(cfg&&asset){
        const anchor=J[a<0?B.grip:B.canopy]
        anchor.rotation.x=-up.rotation.x-elbow.rotation.x-spine.rotation.x
        anchor.rotation.z=-up.rotation.z-elbow.rotation.z
      }
      if(glide){
        J[L.thigh].rotation.x=-.35-a*.13
        J[L.knee].rotation.x=-.146+a*.081
        J[L.ankle].rotation.x=-.086
      }
    }
    // Running lifts the free tips last. A sash tied at the waist keeps its
    // weight at the knot; airborne and seated poses have their own bias.
    const ribbonWind=.23+.104*(s.wind||0)+.092*effort+.168*run+.073*sprint+.045*jump
    stream+=(ribbonWind-stream)*(1-Math.exp(-clamp(s.dt||1/60,0,.083)*7.5))
    if(hero)silkPhase+=clamp(s.dt??1/60,0,.083)*(2.38+1.28*effort+1.03*run+.37*sprint)
    // The nape stays close to the crown. The wind catches the middle
    // length first, with a slower arc at the tips when the runner stops.
    hairDrift+=(breeze-hairDrift)*(1-Math.exp(-clamp(s.dt||0,0,.083)*5.8))
    for(const {ids,s:a,hair} of tails){
      let lastAngle=0
      for(let i=0;i<ids.length;i++){
        const p=J[ids[i]],q=3.9*t-.76*i+a*.58
        if(hair){
          if(astride){
            // Share the bend among the nape and mids. Pass a slower wave
            // along the last locks instead of swinging the whole length.
            const flow=pace+(coast-pace)*i/6
            const pull=.604+.308*clamp(flow)+.188*clamp(flow-1)+.065*(s.wind||0)
            const bend=i===0?-.62*pull:i<=3?-.178*pull:.073*pull
            const ripple=(.014+.007*i)*sin(slipPhase*.77-.86*i+a*.49)+.012*cos(q*.53+a)
            p.rotation.set(bend+ripple,i===0?-.35*aim:.033*eddy+.018*sin(q),
              i===0?a*.069+.12*eddy:.023*cos(q)+.029*eddy)
            continue
          }
          const draw=hairDrift*(1+.07*a)
          const bow=i===0?-.044-.41*draw:i<4?-.38*draw:.19*draw
          const airborne=i===0?-.044-breeze*1.47:.093*sin(.7*q)
          const arc=bow+(.026+.062*draw)*sin(.79*q-.28*i)+.019*cos(.62*q+.96*i)
          p.rotation.set(flying||seated?airborne:arc,.024*sin(q),i===0?a*.073:.037*cos(q))
          continue
        }
        if(astride){
          // Animate absolute tangents: summing per-bone angles sent a
          // trough through the cloak when the two waves went out of phase.
          const u=i/(ids.length-1),flow=clamp(coast)+.39*clamp(coast-1)
          const ripple=slipPhase-.78*i+a*.87
          const arc=.156+.091*flow-.071*pitch+.23*seatLoad-.086*u
          const wave=(.098+.039*flow)*(.3+1.36*u)*sin(ripple)+.052*u*cos(ripple*.67+.52*a)
          const tangent=-PI*.5-arc-wave
          p.rotation.set(i===0?tangent-spine.rotation.x:tangent-lastAngle,
            i===0?.13*eddy:.021*cos(ripple*.71)+.017*eddy,
            i===0?a*.286-.16*eddy:.036*sin(ripple*.82)-.018*eddy)
          lastAngle=tangent
          continue
        }
        if(seated&&s.lampStudy){
          // Draped sash running down the back of the bench, behind the desk.
          const bow=i<2?-.89:.015+.052*sin(q*.44)
          p.rotation.set(bow-lastAngle,.014*cos(q),i===0?a*.158:.017*sin(q*.42))
          lastAngle=bow
          continue
        }
        if(seated||glide){
          p.rotation.set(i===0?(seated?-1.53:-.19-breeze*1.41):.11*sin(q),
            .062*cos(q*.57),i===0?a*(seated?.27:.25):.087*sin(q*.73))
          continue
        }
        // Set the tangent at each rib, then take its difference from
        // the preceding rib. This keeps the sash anchored and allows a
        // moving trough to pass through the silk without tilting it all.
        const u=i/(ids.length-1),flow=clamp((stream-.23)*2.94)
        const wave=silkPhase+a*1.23-.89*i
        const arch=(.173+.188*flow)*cos(TAU*(u+.057))
        const ripple=(.089+.167*flow)*(.26+.95*u)*sin(wave)
        const tail=u*u*(.074+.182*flow)*sin(.71*wave-.38*i+.91*a)
        const angle=-stream-arch+ripple+tail+.077*a*flow
        const twist=.068*cos(wave*.72)+(.035+.099*u)*sin(wave+.63*a)
        p.rotation.set(angle-lastAngle,twist,i===0?a*.187-.071*turn:.048*sin(.68*wave+.93))
        lastAngle=angle
      }
    }
    if(hand)hand.rotation.x=-J[bone].rotation.x-J[B.arms[-1].upper].rotation.x-spine.rotation.x
    hands?.update({t,dt:s.dt,beat,drive,sprint,greet,reach,meet,receive,ride,glide,effort,run,pose,prop:hero?s.prop:0})
    natural(s,gait,{t,pose,ride,seated,glide,reach,land,meet,receive,procession,look,greet})
    const cue=study&&s.lampStudy&&!ride&&!flying&&!meet&&!receive?s.lampStudy:null
    if(cue)study.update(cue)
    cloth?.update(s,gait,{ride,seated,glide,air,pitch,bank,reach,land,breeze,t})
    if(study&&(cue||study.active))study.drape(sitting?cue:null)
    const sitY=sitting?-.625:0
    return sitY
  }
  return {group:r.group,hands,lampPalm:study?.marker,cloth,update,dispose:()=>r.dispose(),height,source:!!asset,joints:J,tailor,body,canopy:J[B.canopy],gait:steps.result}
}
