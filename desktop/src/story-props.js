import * as T from 'three'
import {Form} from './actors-rig.js'
import {things} from './story-text.js'

// A small atelier. Each shell/fitting is batched by material, with a shared mesh
// for each repeat. All lengths are metres, the socket is at the right palm.
const {sin,cos,PI}=Math, TAU=2*PI, pair=[-1,1]
const wood=0x683729,gold=0xe9b568,copper=0xb47034,jade=0xa6d4ad,silk=0xffe4be,ink=0x312027,scarlet=0xb84529,cobalt=0x415474
class Ware extends Form{
 bead(c,x,y,z,w,h=w,d=w){this.oval(c,0,x,y,z,w,h,d,9,6)}
 ribbon(c,points,r=.004,n=6,flat=1){this.path(c,0,points.map(([x,y,z,h])=>[x,y,z,h??r]),n,Math.max(4,points.length*2),flat)}
 ring(c,x,y,z,r,wire=.006,face=false,n=28){
  const points=[]
  for(let i=0;i<=n;i++){
   const a=TAU*i/n
   points.push([x+r*cos(a),y+(face?r*sin(a):0),z+(face?0:r*sin(a)),wire])
  }
  this.path(c,0,points,6)
 }
 flower(c,x,y,z,r,dir=1){
  for(let n=0;n<5;n++){
   const a=TAU*n/5
   this.bead(c,x+sin(a)*r*.57,y+cos(a)*r*.57,z,r*.42,r*.42,r*.23)
  }
  this.bead(gold,x,y,z+.21*r*dir,r*.33)
 }
 drop(x,y,z,h=.15,col=cobalt){
  this.ribbon(gold,[[x,y,z],[x-.004,y-h*.4,z]])
  this.bead(jade,x,y-h*.24,z,h*.1)
  this.bead(copper,x,y-h*.41,z,h*.085)
  this.ribbon(col,[[x,y-h*.45,z,.007],[x+.007,y-h*.8,z+.009,h*.105],[x+.016,y-h,z+.012,h*.16]],0,10)
 }
 block(c,x,y,z,w,h,d){
  const a=this.w.length,g=new T.BoxGeometry(w,h,d),p=g.attributes.position
  for(let i=0;i<p.count;i++)this.point(c,x+p.getX(i),y+p.getY(i),z+p.getZ(i),0,.92+p.getY(i)*.12/h)
  for(let i=0;i<g.index.count;i++)this.i.push(g.index.getX(i)+a)
  g.dispose()
 }
 form(c,rows,n=18){
  this.lathe(c,0,rows.map(([h,r,color=c])=>[h,r,r,0,0,color]),n)
 }
 mesh(mat){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.x,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere()
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=!mat.transparent
  return m
 }
}
function fixture(n,mats){
 const r=new T.Group(),w=new Ware(),l=new Ware(),v=new Ware()
 r.name=things[n-1]?.[0]||['梨花团扇','舞袖花枝','司镜','风轮','半月木架'][n-31]||'手灯'
 switch(n){
  case 1:{
   w.form(silk,[[-.19,.007],[-.18,.02,ink],[-.17,.016,gold],[-.153,.016,ink],[-.15,.036,gold],[-.14,.035],[.14,.035],[.15,.036,gold],[.153,.016,ink],[.17,.016,gold],[.18,.02,ink],[.19,.007]])
   w.form(ink,[[-.115,.036],[-.11,.037,gold],[.11,.037],[.116,.036]])
   w.ring(gold,0,.015,0,.037,.003);w.drop(.032,.02,0,.19)
   for(let i=0;i<5;i++)w.flower(silk,.026,.04+i*.013,.028,.009)
   break
  }
  case 2:{
   w.block(wood,0,0,0,.26,.145,.18);w.block(gold,0,.047,0,.265,.01,.185)
   w.block(wood,0,.062,0,.256,.025,.174)
   w.flower(silk,0,0,-.095,.033,-1);w.drop(.098,.03,-.092,.14)
   break
  }
  case 3:{
   w.form(0x527570,[[-.144,.073,gold],[-.136,.067],[-.11,.046],[-.052,.032],[-.044,.015,gold],[-.04,.015]])
   w.ring(gold,0,-.11,0,.047,.004);w.ribbon(gold,[[0,.01,0],[0,-.16,0]]);w.drop(0,-.148,0)
   break
  }
  case 4:case 33:{
   w.ribbon(wood,[[0,-.085,0],[0,.17,0]],.011)
   w.bead(0xacd2d2,0,.212,0,.1,.1,.011)
   w.ring(gold,0,.212,0,.102,.008,true)
   w.drop(0,-.055,0,.123)
   for(const side of pair){
    w.ribbon(gold,[[.013,.292,side*.013,.002],[-.061,.248,side*.013,.017],[-.057,.18,side*.013,.013],[.023,.137,side*.013,.002]])
    w.flower(silk,.057,.142,side*.012,.02,side)
   }
   break
  }
  case 5:case 6:case 10:case 11:case 12:{
   if(n===6){
    v.bead(0xf2ae61,0,.08,0,.124,.124,.005)
    w.ring(gold,0,.08,0,.124,.003,true)
    w.flower(scarlet,0,.08,0,.069)
    break
   }
   const c=[0xf2d49f,0xc8c3b5,0xfceacd][(n-10+6)%3]
   w.block(c,0,.02,0,.19,.20,.012)
   for(const i of pair)w.block(scarlet,i*.044,.02,.001,.008,.2,.014)
   if(n===5)for(let i=0;i<4;i++)w.ring(copper,0,.02,-.007,.016+i*.015,.001,true,16)
   break
  }
  case 7:case 8:case 9:case 36:{
   const k=n===8?6:n===9?12:10
   const h=n===9?.34:.265
   w.ribbon(wood,[[0,0,0],[-.004,-.108,0]],.008)
   for(let i=0;i<k;i++){
    const a=i*TAU/k,x=.089*cos(a),z=.089*sin(a),r=n===8?1.1:n===9?1.02:1.5
    w.ribbon(wood,[[0,-.051,0],[x,-.11,z],[x*r,-.108-h*.5,z*r],[x,-.11-h,z]],.004,5)
   }
   for(const y of [-.11,-.11-h])w.ring(gold,0,y,0,.089,.013,false,k)
   w.drop(0,-.11-h,0,.13,scarlet)
   if(n===36)l.bead(0xffb75c,0,-.105-h/2,0,.134,h/2,.134)
   break
  }
  case 13:case 19:case 21:case 32:{
   if(n===19){
    v.lathe(0xe7e3d7,0,[[.115,.37,.245],[.128,.371,.243,0,0,gold],[.315,.297,.202],[.449,.196,.125],[.503,.102,.11]],54,14,.085)
    w.flower(silk,0,.386,-.174,.04,-1);w.drop(0,.35,-.184,.19)
   }
   if(n===32){
    w.ribbon(gold,[[.07,.018,-.01],[.005,.012,0],[-.04,.026,.002]],.016)
    w.flower(scarlet,0,.01,.004,.038)
   }
   const c=n===19||n===13?0xe5f1fc:0x8298ac
   for(const a of pair){
    v.grid(12,32,(u,t,i,j)=>{
     const x=a*(.08+t*.22+(u-.5)*.125+.027*sin(8*t)),y=(n===19?.4:.003)-t*.66+.03*sin(15*t+u)
     const spread=n===32?Math.min(1,t*3.45):1
     v.point(i===0||i===12?gold:c,x*spread,y,.112*spread+t*.47+.018*cos(8*u+5*t),0,.87+.12*sin(u*TAU))
    },false)
    if(n===21)w.flower(scarlet,.181*a,-.2,.28,.027)
   }
   break
  }
  case 14:{
   w.bead(0x314c54,0,-.028,-.049,.073,.049,.141)
   w.bead(0x826e5d,0,-.06,-.049,.076,.018,.153)
   w.bead(0x314c54,0,.038,0,.075,.082,.093)
   w.flower(gold,0,-.007,-.172,.027,-1)
   break
  }
  case 15:{
   const hi=1.132
   w.form(copper,[[-.153,.013],[-.139,.021,gold],[-.12,.018,wood],[.033,.018],[.038,.019,gold],[.044,.012],[hi,.012],[hi+.022,.01,gold]])
   w.drop(0,-.15,0,.16)
   v.lathe(0xc2d5c2,0,[[hi-.189,.774,.774],[hi-.179,.77,.77,0,0,gold],[hi-.062,.412,.412],[hi-.006,.112,.112],[hi,.02,.02]],72,24,.009)
   w.form(gold,[[hi-.34,.018],[hi-.3,.028],[hi-.264,.014]])
   for(let i=0;i<24;i++){
    const a=i*TAU/24,x=cos(a),z=sin(a)
    w.ribbon(gold,[[.023*x,hi,.023*z],[.42*x,hi-.062,.42*z],[.783*x,hi-.19,.783*z]],.003)
    w.ribbon(0xa67e4d,[[.023*x,hi-.293,.023*z],[.36*x,hi-.071,.36*z]],.003)
    w.bead(gold,x*.784,hi-.19,z*.784,.009)
    if(i%2===0){
     for(const k of [-1,0,1])w.bead(k===0?0x355443:0x889977,x*.56-.058*z*k,hi-.103,z*.56+.058*x*k,.034,.009,.025)
    }
   }
   break
  }
  case 16:case 27:{
   w.form(n===27?0x255b43:0x292326,[[0,.033],[.012,.058,copper],[.065,.084],[.132,.067],[.17,.033],[.193,.032,gold],[.202,.027,wood],[.222,.027]])
   if(n===27){
    w.drop(.049,.186,0,.11,0x6c895a)
    for(let i=0;i<6;i++)l.bead(0xffdb49,.078*cos(i),.086+.026*sin(1.2*i),.078*sin(i),.006)
   }else for(let i=0;i<5;i++)w.bead(0x140f12,.058*cos(1.1*i),.113,.058*sin(1.1*i),.013)
   break
  }
  case 17:{
   w.form(0x45434b,[[0,.078],[.025,.088,gold],[.08,.089],[.092,.09,copper],[.093,.065],[.153,.087],[.183,.064],[.187,.037],[.21,.012,gold]])
   w.ribbon(wood,[[-.066,.169,0],[-.04,.281,0],[.04,.281,0],[.066,.169,0]],.009)
   w.ribbon(0x483237,[[0,.125,-.051,.022],[0,.136,-.098,.019],[0,.184,-.139,.008]])
   break
  }
  case 18:case 28:{
   w.form(wood,[[-.055,.018],[-.041,.022,copper],[.031,.026],[.059,.011],[.077,.014,gold]])
   w.ring(silk,0,.019,0,.026,.002);w.drop(0,-.042,0,.084,jade)
   break
  }
  case 20:{
   w.bead(scarlet,0,.193,.117,.067,.036,.055)
   for(let a of pair)w.ribbon(scarlet,[[0,.18,.138],[.049*a,.103,.196],[.035*a,-.059,.24],[.089*a,-.136,.263]],.015,7,.4)
   w.bead(silk,0,.189,.173,.019)
   break
  }
  case 22:{
   w.ribbon(gold,[[.102,.102,.008],[.133,.071,.008],[.121,.042,.015]],.0025)
   w.ribbon(0xe6eff9,[[.13,.042,.018,.001],[.142,.009,.015,.009],[.105,-.012,.017,.002]],0,7)
   w.bead(silk,.106,-.012,.012,.007)
   break
  }
  case 23:{
   w.ring(gold,0,.073,.024,.094,.011,false,20)
   w.flower(silk,-.091,.073,.024,.031)
   break
  }
  case 24:{
   w.ribbon(0x687451,[[-.173,.419,.068],[-.1,.315,.185],[.148,.117,.192],[.235,.034,.111]],.016,7,.36)
   w.block(0x737444,.194,.043,.158,.241,.19,.092)
   w.block(0x888e65,.194,.099,.202,.235,.085,.035)
   w.ribbon(gold,[[.075,.131,.22],[.092,.071,.229],[.191,.062,.232],[.301,.08,.223],[.314,.131,.218]],.004)
   w.flower(copper,.19,.06,.23,.031);w.drop(.19,.04,.228,.143)
   break
  }
  case 25:{
   // Swallow paper kite. The tips and tails cast sharp, legible silhouettes.
   for(const a of pair){
    const edge=[[.026,.22,.007],[.328,.29,.012],[.83,.381,.058],[1.106,.211,.115],[1.28,.056,.106]]
    const under=[[.063,-.193,-.012],[.339,-.232,.014],[.737,-.143,.087],[1.054,.017,.103],[1.28,.056,.106]]
    for(const p of [edge,under])w.ribbon(gold,p.map(([x,y,z])=>[x*a,y,z]),.012)
    w.grid(20,8,(u,t,i,j)=>{
     const ix=Math.min(3,Math.floor(u*4)),f=u*4-ix
     const interp=(p,q)=>p[ix][q]*(1-f)+p[ix+1][q]*f
     const xy=q=>interp(edge,q)*(1-t)+interp(under,q)*t
     w.point(i%4===0?gold:j<5?ink:silk,a*xy(0),xy(1),xy(2)-.07*sin(t*PI),0)
    },false)
    w.ribbon(ink,[[0,.01,0,.197],[.164*a,-.37,.035,.138],[.347*a,-.735,.11,.111],[.453*a,-.909,.161,.01]],.09,10,.37)
    w.ribbon(scarlet,[[.452*a,-.88,.158],[.361*a,-1.18,.46],[.246*a,-1.46,.843],[.307*a,-1.777,1.25]],.024,6,.3)
    for(const sign of pair)w.flower(scarlet,.46*a,.071,sign*.06,.145,sign)
   }
   w.bead(ink,0,.086,.005,.188,.372,.117)
   w.bead(ink,.042,.472,.035,.129,.129,.144)
   w.ribbon(gold,[[.097,.49,.025,.056],[.234,.577,.025,.002]])
   for(const side of pair){w.bead(gold,.079,.516,.17*side,.031);w.flower(silk,0,.04,.125*side,.162,side)}
   break
  }
  case 26:{
   w.form(0x488061,[[0,.092],[.02,.169],[.04,.174,gold],[.048,.089]])
   for(let i=0;i<9;i++){
    const x=cos(i*TAU/9),z=sin(i*TAU/9)
    w.bead(0x588e74,.143*x,.049,.143*z,.076,.014,.076)
    l.bead(0xffcd70,.077*x,.093,.077*z,.04,.066,.036)
   }
   w.ring(gold,0,.294,0,.241,.008,true)
   for(const a of pair){
    const c=a===1?0xea7325:0xffd88e
    l.ribbon(c,[[.037*a,.342+.078*a,0,.018],[.137*a,.327+.057*a,0,.072],[.144*a,.278-.024*a,0,.048],[.083*a,.255-.085*a,0,.013]],0,12,.52)
    for(const z of pair){
     w.bead(ink,.065*a,.344+.078*a,z*.035,.01)
     l.ribbon(c,[[.083*a,.255-.085*a,0,.013],[.049*a,.197-.084*a,.047*z,.038],[.019*a,.132-.09*a,.052*z,.006]],0,10,.34)
    }
   }
   break
  }
  case 29:{
   w.block(wood,0,.333,0,2.09,.081,.548)
   w.block(gold,0,.365,0,2.101,.011,.551)
   for(const a of pair){
    w.block(silk,a*.483,.405,0,.879,.092,.482)
    w.block(wood,a*.945,.187,0,.087,.334,.377)
    w.block(wood,a*.945,.04,0,.187,.08,.515)
    w.block(gold,a*.945,.062,0,.19,.012,.517)
    w.ribbon(wood,[[1.036*a,.357,-.27],[1.036*a,.357,.27]],.049,12)
    for(const z of pair){
     w.ribbon(gold,[[1.043*a,.358,.285*z],[.926*a,.32,.285*z],[.726*a,.306,.285*z],[.026*a,.316,.285*z]],.006)
     w.flower(silk,0,.287,.28*z,.051,z)
    }
   }
   break
  }
  case 30:{
   for(let i=0;i<5;i++){
    const x=.09*cos(i*TAU/5),z=.09*sin(i*TAU/5)
    w.bead(gold,x,0,z,.091,.025,.091)
    w.bead(jade,x,.02,z,.044,.035,.047)
   }
   l.bead(0xffb64f,0,.029,0,.043)
   break
  }
  case 31:{
   w.ribbon(gold,[[0,-.127,0],[0,.214,0]],.007);w.drop(0,-.116,0,.106,scarlet)
   w.ring(gold,0,.241,0,.154,.005,true)
   v.bead(silk,0,.241,0,.154,.154,.004)
   for(let i=0;i<5;i++)w.flower(i%2?0xf5e3ca:0xdc9266,.104*cos(.492*i),.235+.097*sin(.492*i),-.006,.022,-1)
   r.rotation.z=.35;r.rotation.y=-.41
   break
  }
  case 34:{
   w.ribbon(wood,[[.153,.34,.1],[.306,.69,.118]],.012)
   w.bead(gold,.306,.69,.118,.023)
   break
  }
  case 35:{
   const p=Array.from({length:22},(_,i)=>[.29*cos(i*.16),.208+.29*sin(i*.16),.203])
   w.ribbon(wood,p,.021)
   for(let i=0;i<6;i++){
    const x=.082*i-.21
    w.ribbon(gold,[[x,.192,.21],[x,.208+Math.sqrt(.084-x*x),.204]],.003)
    w.block(i%2?0x876243:0xc5905c,x,.187,.23,.068,.203,.019)
   }
   w.ribbon(wood,[[-.284,.193,.21],[.284,.193,.21]],.012)
   break
  }
 }
 if(w.i.length)r.add(w.mesh(mats.clay))
 if(l.i.length)r.add(l.mesh(mats.light))
 if(v.i.length)r.add(v.mesh(mats.silk))
 if(n===34){
  const rotor=new Ware()
  for(let k=0;k<5;k++){
   const a=k*TAU/5
   rotor.ribbon(k%2?gold:scarlet,[[0,0,0,.009],[.079*cos(a),.079*sin(a),.011,.027],[.134*cos(a+.29),.134*sin(a+.29),.027,.002]],0,7,.38)
  }
  const obj=rotor.mesh(mats.clay);obj.position.set(.306,.69,.152);obj.name='转叶';r.add(obj)
 }
 return r
}


// Small metal emblems are attached to the animated skeleton, not to world positions.
function emblem(k,mats){
 const w=new Ware(),a=new Ware(),r=new T.Group()
 switch(k){
  case 1:
   w.ring(jade,.106,0,0,.064,.014);w.drop(.158,0,0,.103)
   break
  case 2:
   w.ribbon(gold,[[0,0,0],[0,-.137,.094]])
   w.ring(gold,0,-.19,.094,.087,.008,true)
   a.bead(0xffb94a,0,-.19,.094,.074)
   break
  case 3:
   w.ring(scarlet,0,.013,0,.224,.024)
   w.drop(0,-.044,-.24,.17,scarlet)
   w.bead(gold,0,-.083,-.24,.066)
   break
  case 4:
   w.ribbon(0x8f9355,[[.117,.182,-.063],[.181,.276,-.118],[.225,.325,-.176]],.008)
   for(const s of pair)w.bead(jade,.215+s*.021,.307+s*.049,-.143,.049,.033,.029)
   break
  case 5:
   w.ring(gold,0,.113,0,.269,.019,true)
   w.flower(gold,0,.406,0,.083)
   break
 }
 if(w.i.length)r.add(w.mesh(mats.clay))
 if(a.i.length)r.add(a.mesh(mats.light))
 return r
}
function fireflies(){
 const geo=new T.BufferGeometry(),xyz=new Float32Array(36*3)
 geo.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
 const m=new T.ShaderMaterial({
  uniforms:{hue:{value:new T.Color(0xffea86)}},
  vertexShader:`void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(77./max(.2,-mv.z),1.0,16.);}`,
  fragmentShader:`uniform vec3 hue; void main(){float f=length(gl_PointCoord-.5);gl_FragColor=vec4(hue,max(0.,1.-f*2.)*.75+(1.-smoothstep(.0,.12,f))*.25);}`,
  transparent:true,blending:T.AdditiveBlending,depthWrite:false
 })
 const dots=new T.Points(geo,m)
 dots.frustumCulled=false
 dots.userData.run=t=>{
  for(let i=0;i<36;i++){
   const a=t*(.365+.013*i)+i*2.366,q=i*3
   xyz[q]=sin(a)*(1.025+cos(i*1.34)+.052*i)
   xyz[q+1]=.38+1.081*(1+sin(t*.28+16.843*i))+.19*sin(a*2.1)
   xyz[q+2]=cos(a)*(1.074+.036*i)
  }
  geo.attributes.position.needsUpdate=true
 }
 return dots
}
const boxKey='lingjie-placed-1'
export function buildProps(scene,actors){
 const mats={
  clay:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.54,metalness:.12}),
  light:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),
  silk:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72,transparent:true,opacity:.84,depthWrite:false})
 }
 const templates=new Map(),models=new Map()
 const get=n=>{
  if(!templates.has(n))templates.set(n,fixture(n,mats))
  return templates.get(n).clone()
 }
 const flowers=new T.Group()
 flowers.name='执卷人的小景';scene.add(flowers)
 const held=[],tokens=[],custom=[]
 const identity=new T.Quaternion()
 let gear=-1,lastToken=0,rotor
 function refreshAttachments(s){
  let n=s.receiveLamp||s.encounter?0:s.pose==='lamp'?36:s.prop||0
  if(s.mount&&![19,20,21,22,24].includes(n))n=0
  if(gear!==n){
   gear=n
   for(const m of held)m.removeFromParent()
   held.length=0
   if(n>=1&&n<=36){
    const m=get(n);held.push(m)
    if(n===14||n===23)held.push(m.clone())
   }
  }
  const actor=actors.models.C01
  for(let j=0;j<held.length;j++){
   const obj=held[j]
   const joint=n===14?(j?'ankle.1':'ankle.-1'):[19,21,24].includes(n)?'spine':[20,22].includes(n)?'head':null
   let p=joint?actor.group.getObjectByName(joint):actors.player.userData.hand
   if(n===23&&j){
    p=actor.group.getObjectByName('elbow.1')
    obj.position.set(.049,-.286,-.069);obj.scale.x=-1
   }
   if(n===21)obj.position.set(0,.423,.007)
   if(n===14)obj.visible=!s.mount
   if(p&&obj.parent!==p)p.add(obj)
   // A wrist may turn as the sleeve opens. Gravity keeps the canopy and
   // lantern upright instead of sweeping the paper through the face.
   if(n===15||n===36){
    const hand=actors.player.userData.hand
    hand.getWorldQuaternion(identity)
    obj.quaternion.copy(identity).invert()
    obj.rotateY(s.yaw||0);obj.rotateZ(n===15?-.184:.043*sin(s.t*1.7));obj.rotateX(n===15?.13:0)
   }
  }
  for(let i=0;i<5;i++){
   const id='C0'+(2+i),person=actors.people[id]
   if(!person?.visible)continue
   const owner=i>2?actors.models[id]?.group.getObjectByName('spine'):person.userData.hand
   const prop=custom[i]??=get(31+i)
   if(owner&&owner!==prop.parent)owner.add(prop)
   if(i===3){rotor=rotor||prop.getObjectByName('转叶');rotor.rotation.z=s.t*(.91+(s.wind||0)*3)}
  }
  const k=s.mount&&s.accessories?.includes(s.mount)?s.mount:0
  if(lastToken!==k){
   if(tokens[lastToken])tokens[lastToken].removeFromParent()
   lastToken=k
  }
  if(k>0){
   const bone=['','feet','tail.4','neck','head','muzzle'][k]
   const parent=actors.models['M0'+k]?.group.getObjectByName(bone)
   const t=tokens[k]??=emblem(k,mats)
   if(parent&&t.parent!==parent)parent.add(t)
  }
 }
 function buildPlaced(entry){
  const {n,x,y,z,yaw}=entry
  const root=new T.Group()
  root.position.set(x,y,z);root.rotation.y=yaw
  const kind=get(n);root.add(kind)
  let tick,cleanup
  if(n===25){
   const reel=new Ware()
   reel.ribbon(wood,[[0,0,0],[0,.497,0]],.024)
   reel.ring(gold,0,.37,0,.027,.009)
   root.add(reel.mesh(mats.clay))
   const vertices=new Float32Array(19*3)
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage))
   const line=new T.Line(geo,new T.LineBasicMaterial({color:0xe4bc79,transparent:true,opacity:.74}))
   line.frustumCulled=false;root.add(line)
   tick=(t,s)=>{
    kind.position.set(1.84*sin(t*.63),8.05+.74*cos(.67*t),-4.35-s.wind*2.46+.57*sin(.77*t))
    kind.rotation.set(.33+.147*sin(t*.72),-.32+.31*cos(t*.95),.37*sin(t*.61))
    for(let j=0;j<19;j++){
     const i=j*3,x=j/18
     vertices[i]=x*kind.position.x+.26*sin(t*.89)*sin(x*PI)
     vertices[i+1]=x*kind.position.y+.48*(1-x)-.67*sin(x*PI)
     vertices[i+2]=x*kind.position.z+.035*sin(t*.96+x*1.43)*sin(x*PI)
    }
    geo.attributes.position.needsUpdate=true
   }
   cleanup=()=>{geo.dispose();line.material.dispose();root.children[1].geometry.dispose()}
  }else if(n===26){
   tick=t=>{
    kind.position.set(.68*sin(.49*t),.04+.029*cos(t*1.295),.73*cos(.41*t))
    kind.rotation.set(.052*sin(1.3*t),.68*sin(.84*t),.085*cos(.61*t))
   }
  }else if(n===27){
   const glow=fireflies();root.add(glow);tick=glow.userData.run
   cleanup=()=>{glow.material.dispose();glow.geometry.dispose()}
  }
  flowers.add(root)
  models.set(n,{root,entry,tick,cleanup})
 }
 function remember(){
  try{localStorage.setItem(boxKey,JSON.stringify(Array.from(models.values(),r=>r.entry)))}catch{}
 }
 function remove(n){
  const old=models.get(n)
  if(!old)return
  old.root.removeFromParent();old.cleanup?.();models.delete(n)
 }
 function clearPlaced(){for(const n of [...models.keys()])remove(n);remember()}
 function place(n,s){
  if(![25,26,27,29].includes(n)||!s?.pos)return
  remove(n)
  while(models.size>=3)remove(models.keys().next().value)
  const yaw=s.yaw||0
  let {x,y,z}=s.pos
  if(n===29){
   // Right cushion is reserved for the invited visitor.
   x+=.51*cos(yaw);z-=.51*sin(yaw)
   y=s.ground??y
  }else{
   x-=sin(yaw)*1.55;z-=cos(yaw)*1.55;y=s.ground??y
   if(n===26){
    y=.018;z=T.MathUtils.clamp(z,-13.7,13.7)
    if(Math.abs(x)<6)x=x<0?-7:7
   }
  }
  buildPlaced({n,x,y,z,yaw});remember()
 }
 try{
  const loaded=JSON.parse(localStorage.getItem(boxKey)||'[]')
  for(const entry of loaded.slice(-3)){
   if([25,26,27,29].includes(entry.n)&&[entry.x,entry.y,entry.z,entry.yaw].every(Number.isFinite))buildPlaced(entry)
  }
 }catch{}
 function update(s){
  refreshAttachments(s);flowers.visible=!s.finale
  for(const {root,tick} of models.values()){
   root.visible=s.pos.distanceToSquared(root.position)<36000
   if(root.visible&&tick)tick(s.t,s)
  }
 }
 function dispose(){
  for(const n of [...models.keys()])remove(n)
  for(const obj of [...held,...custom,...tokens])obj?.removeFromParent()
  for(const obj of [...templates.values(),...tokens])obj?.traverse(node=>node.geometry?.dispose())
  Object.values(mats).forEach(m=>m.dispose());flowers.removeFromParent()
 }
 return {update,place,clearPlaced,models,dispose}
}
