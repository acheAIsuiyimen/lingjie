import {stabilizer} from './tracking.js'
import * as T from 'three'
import {createCollision} from './collision.js'
import {npcs,sites,mounts} from './sites.js'
const V=T.Vector3, {sin,cos,atan2,abs,hypot,PI,max,min}=Math, {clamp,damp,lerp}=T.MathUtils
const angle=t=>atan2(sin(t),cos(t))
export function createMotion(s,actors,world,arch,cabin,sound,art){
 const track=stabilizer()
 const key=new Set(),vel=new V(),collision=createCollision(s,actors,arch,cabin,art)
 // The library gallery is a fixed live scene. A per-vista shot may override
 // this default without affecting any orbit or photo camera elsewhere.
 const bookShot={eye:[-30,652,-605],look:[0,655,-581],fov:55}
 function releaseShot(){if(s.view?.shot||s.view?.index===7)s.view=null}
 let jump=0,camYaw=PI,camPitch=-.064,camZoom=1.2,hanging=false,canJump=true
 let rkey=0,drag=null,auto=false,hold=0,story
 let skill=0,leap=0,arc=0,coast=0,boatTime=-1,skillLock=0,join=null,landed=-4,impact=0,stepClock=0
 const ability=['','借风盘旋','收波贴水','望脊跃','踏空双跃','盘云而上']
 function beginSkill(){
  const n=s.mount
  if(!n||skillLock>0||skill)return
  skill=n;s.skill=n;arc=0;auto=hanging=false;leap=coast=0;s.pose='idle';s.flying=true
  sound(n===2?'chime':'wind')
  story.toast(ability[n]+(n===3?'　·　松开跃出':''),1200)
 }
 function endSkill(){
  if(!skill)return
  if(skill===3)leap=.83
  if(skill===1||skill===5)coast=1.05
  skill=s.skill=0;skillLock=.19;s.landing=null
 }
 function boat(){
  setCamera(-Math.PI*.5,-.08,1.39)
  boatTime=0;s.pos.set(-32,.48,2.35);s.flying=false;s.mount=0;s.pose='boat';s.boat=true
  story.toast('乘舟过桥　·　按方向键或空格离船',3000)
 }
 const axes=[0,0,0,0],buttons=[]
 function down(e){
  if(!story||e.metaKey||e.altKey||e.isComposing)return
  if(!e.target.matches?.('input,textarea,select')&&
      ((!story.paused||story.photo)&&e.code.startsWith('Arrow')||!story.paused&&['KeyW','KeyA','KeyS','KeyD','KeyG','KeyQ','Space'].includes(e.code)))releaseShot()
  if(story.keyDown(e)){e.preventDefault();return}
  if(e.target.matches?.('input,textarea,select'))return
  let c=e.code
  if(story.paused){
   if(story.photo)key.add(c)
   if(c==='Tab')e.preventDefault()
   return
  }
  if(c==='Tab'||c==='Space'||c.includes('Control')||c.includes('Arrow'))e.preventDefault()
  if(e.repeat)return
  key.add(c)
  if(s.boat&&['Space','KeyW','KeyA','KeyS','KeyD','KeyG'].includes(c)){
   s.boat=false;boatTime=-1;s.flying=true;s.pose='idle';vel.y=c==='Space'?6.8:2.7;canJump=false
  }
  if(c==='Space'&&!s.flying&&canJump){
   vel.y=5.62;canJump=false;jump=.001;s.pose='idle'
  }
  if(c==='KeyZ')beginSkill()
  else if(c==='KeyR')rkey=performance.now()
  else if(c==='Escape')story.action('settings')
  else if(c==='KeyF')story.action('photo')
  else if(c==='Tab')story.open('journey')
  else if(c==='KeyE')story.action('interact')
  else if(c==='KeyM')story.action('map')
  else if(c==='KeyQ')s.shoulder*=-1
  else if(c==='KeyX'){hanging=!hanging;if(hanging)vel.set(0,0,0)}
  else if(c==='KeyG')auto=!auto
  else if(c==='KeyP')story.action('album')
  else if(c==='KeyV')story.action('mounts')
  else if(c==='KeyB')reset()
  else if(/^Digit[1-4]$/.test(c))story.action('item',+c.slice(-1))
 }
 function up(e){key.delete(e.code)
  if(e.code==='KeyZ')endSkill()
  if(e.code==='KeyR'&&rkey){if(!story.paused)story.action('mount');rkey=0}
 }
 function bind(book,canvas){
  story=book
  addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',()=>{key.clear();drag=null;rkey=0;auto=false;skill=s.skill=leap=coast=0;s.landing=null})
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
   if(!s.started)return
   if(e.button===2&&!story.paused){hanging=!hanging;vel.set(0,0,0);return}
   if(e.button!==0||story.paused&&!story.photo)return
   canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.clientX,e.clientY,0]
  }
  canvas.onpointermove=e=>{
   if(!drag)return
   let dx=e.clientX-drag[0],dy=e.clientY-drag[1],k=.004*(s.settings.sensitivity||1)
   if(drag[4]+abs(dx)+abs(dy)>3)releaseShot()
   drag[0]=e.clientX;drag[1]=e.clientY;drag[4]+=abs(dx)+abs(dy)
   camYaw-=dx*k;camPitch=clamp(camPitch-dy*k,-1.32,1.552)
  }
  canvas.onpointerup=()=>{if(drag&&drag[4]<4&&story.photo)story.action('capture');drag=null}
  canvas.onpointercancel=()=>drag=null
  canvas.addEventListener('wheel',e=>{releaseShot();camZoom=clamp(camZoom*Math.exp(e.deltaY*.0014),.55,2.46)},{passive:true})
 }
 function samplePad(){
  const pad=navigator.getGamepads?.()?.[0];if(!pad){axes.fill(0);return}
  for(let i=0;i<4;i++)axes[i]=abs(pad.axes[i])>.16?pad.axes[i]:0
  for(const [i,c] of [[0,'Space'],[1,'ControlLeft'],[2,'KeyE'],[3,'KeyF'],[4,'KeyR'],[6,'KeyX'],[7,'ShiftLeft'],[8,'KeyM'],[9,'Tab'],[12,'Digit1'],[13,'Digit2'],[14,'Digit3'],[15,'Digit4']]){
   let b=pad.buttons[i]?.pressed
   if(!buttons[i]===!b)continue
   buttons[i]=b
   const ev={code:c,target:document.body,preventDefault(){}}
   if(b&&i===0&&story.paused)story.action(story.photo?'capture':'escape')
   else if(b)down(ev);else up(ev)
  }
 }
 function floor(x,z,y=Infinity){return max(0,world.floor(x,z,y),arch.floor(x,z,y),cabin.floor(x,z,y))}
 function setCamera(yaw,pitch,zoom=1){
  track.reset();s.view=null;join=null;s.summon=0;landed=-4;impact=0;s.touchdown=0;camYaw=yaw;camPitch=pitch;camZoom=zoom;s.yaw=yaw;s.pitch=pitch;s.bank=0;s.speed=0;s.vy=0
  skill=s.skill=leap=coast=skillLock=0;s.landing=null;boatTime=-1;s.boat=false
  destination=0;hanging=false;vel.set(0,0,0);auto=false;key.clear();canJump=true;jump=0;hold=0;s.pose='idle'
 }
 function travel(id){
  const site=sites[id-1];if(!site)return
  s.pos.copy(site);s.mount=0;s.flying=false
  let yaw=[0,PI,PI,0,-.45,1.9,-PI/2,-1.7,0,PI,0,-.49,-1.72,.45,.5,1.55][id]
  setCamera(yaw,(id===1?.052:id===3?.06:id===11?.11:id===12?.07:-.175),id===1?1.2:id===3?1.1:1.04)
  if(id===6){s.pos.x=-.75; s.pos.z=-.6; yaw=-2.32;camYaw=yaw;s.yaw=yaw;s.pos.y=9}
  if(id===15)s.flying=true
  if(id===9||id===3)s.pos.y=max(site.y,floor(site.x,site.z)+.06)
  if(id===9)s.flying=true
  s.ground=floor(s.pos.x,s.pos.z,s.pos.y)
  recover(true);updateProximity()
 }
 function reset(){travel(s.pos.y>300?1:s.pos.x>802?11:6);story.toast('已回到最近的歇脚地')}
 function frameBridge(){
  s.pos.set(-14,.57,1.55);s.flying=true;s.mount=0
  setCamera(-PI*.5+.032,-.108,5.72);s.ground=0
  recover(true);updateProximity()
 }
 function restore(p){
  if(!Array.isArray(p.pos)||!p.pos.every(Number.isFinite))return
  s.pos.fromArray(p.pos);setCamera(p.camYaw??p.yaw,p.camPitch??p.pitch,p.zoom||1)
  s.yaw=p.yaw;s.pitch=p.pitch;s.hour=p.hour;s.weather=p.weather;s.mount=p.mount||0
  s.ground=floor(s.pos.x,s.pos.z,s.pos.y);s.flying=!!s.mount||s.pos.y>s.ground+.01
  recover(true);updateProximity()
 }
 function snapshot(){return {pos:s.pos.toArray(),yaw:s.yaw,pitch:s.pitch,camYaw,camPitch,zoom:camZoom,hour:s.hour,weather:s.weather,mount:s.mount}}
 function openAir(k){
  const p=s.pos,minY=max(p.y,s.ground+(k?1.9:0))
  // Unfold in clear space, without pulling the rider through a wall.
  for(const d of [0,1.65,3.3,5.25,7.3,9.6,12.4,15.1]){
   for(const t of d===0?[0]:[0,.68,-.68,1.34,-1.34,2.18,-2.18,PI]){
    const x=p.x-d*sin(s.yaw+t),z=p.z-d*cos(s.yaw+t)
    const y=minY
    if(floor(x,z,y)>y+.13||bodyHit(x,y,z,k)||k&&bodyHit(x,y+1.2,z,k))continue
    let clear=true
    if(k)for(let h=1.35;h<10;h+=.19)if(bodyHit(x,y+h,z,k)){clear=false;break}
    if(!clear)continue
    const count=Math.ceil(hypot(d,y-p.y)/.165)
    for(let i=1;i<=count;i++){
     const u=i/count
     if(bodyHit(lerp(p.x,x,u),lerp(p.y,y,u),lerp(p.z,z,u),s.mount)){clear=false;break}
    }
    if(!clear)continue
    p.set(x,y,z);s.ground=floor(x,z,y);remember();return true
   }
  }
  story.toast('这里施展不开，请先移到开阔处')
  return false
 }
 function mount(n){
  if(n===s.mount)return
  if(!openAir(n))return false
  if(n)actors.mountReady(n)
  if(s.started&&!s.photo&&s.camera?.position.distanceTo(s.pos)<32)join={born:s.t,eye:s.camera.position.clone(),q:s.camera.quaternion.clone(),arrive:!!n}
  skill=s.skill=leap=coast=0;s.landing=null;s.boat=false;boatTime=-1
  s.mount=n;camZoom=n===1?1.19:1.06;camPitch=clamp(camPitch,-.38,.03)
  if(n){s.flying=true;vel.y=2.7;canJump=false;hanging=false;s.pose='idle';sound('flute')}
  else {s.flying=s.pos.y>s.ground+.37;vel.y=0;sound('chime')}
 }
 function updateProximity(){
  const p=s.pos;let dist=1e6
  for(const goal of sites){let d=p.distanceTo(goal);if(d<dist){s.site=goal.id;dist=d}}
  s.distance=dist;s.npc=null;let minD=5.9
  for(const person of npcs){
   const o=actors.people[person.id]
   let near=p.distanceTo(s.finale||s.invite===person.id?o?.position||person:o?.visible?o.position:person)
   if(near<minD){minD=near;s.npc=person.id}
  }
 }
 const {bodyHit,canStand}=collision
 s.canStand=canStand
 // A saved position can be embedded in a newly loaded mesh. Resolve that
 // overlap only once and independently of the movement the user requests.
 const safe=new V(),oldPeople=new WeakMap()
 let haveSafe=false,route=[],destination=0
 function remember(){
  safe.copy(s.pos);haveSafe=true
 }
 function recover(reset=false){
  const p=s.pos
  if(reset){haveSafe=false;collision.update()}
  if(!bodyHit(p.x,p.y,p.z)){remember();return true}
  if(haveSafe&&p.distanceToSquared(safe)<6&&!bodyHit(safe.x,safe.y,safe.z)){
   p.copy(safe);vel.set(0,0,0);return true
  }
  const angles=[0,PI/2,-PI/2,PI,PI/4,-PI/4,PI*.75,-PI*.75]
  for(const d of [.08,.18,.34,.55,.8,1.08,1.4,1.8,2.2,2.8,3.4,4.5,6,8,12,17,24]){
   for(const a of [null,...angles]){
    const x=a===null?p.x:p.x+d*sin(a+s.yaw),z=a===null?p.z:p.z+d*cos(a+s.yaw)
    const y=a===null?p.y+d:max(p.y,floor(x,z,p.y))
    if(y>p.y+d+.01||bodyHit(x,y,z))continue
    p.set(x,y,z);vel.set(0,0,0);s.ground=floor(x,z,y)
    if(y>s.ground+.45)s.flying=true
    remember();return true
   }
  }
  vel.set(0,0,0);return false
 }
 function resolvePerson(root){
  if(!root?.visible)return
  const v=root.position,sc=root.scale?.y||1
  let old=oldPeople.get(root)
  if(!old){old=new V(Infinity,0,0);oldPeople.set(root,old)}
  if(canStand(v.x,v.y,v.z,sc,root)){old.copy(v);return}
  if(old.distanceToSquared(v)<2.25&&canStand(old.x,old.y,old.z,sc,root)){v.copy(old);return}
  const a=atan2(v.x-s.pos.x,v.z-s.pos.z)
  for(const d of [.11,.23,.42,.62,.85,1.16,1.6,2.1,2.8,3.7,5,6.5,8])for(let i=0;i<12;i++){
   const t=a+i*PI/6,x=v.x+d*sin(t),z=v.z+d*cos(t)
   const h=floor(x,z,v.y),y=abs(h-v.y)<max(.4,d*.8)?h:v.y
   if(abs(h-v.y)>.95&&v.y<floor(v.x,v.z,v.y)+.5||!canStand(x,y,z,sc,root))continue
   v.set(x,y,z);old.copy(v);return
  }
 }
 function resolvePeople(){
  // The camera can retract into the avatar at a wall. Show a clear first-
  // person view there. Actor visibility resets each time the camera clears.
  if(actors.player&&s.started)actors.player.visible=!s.hidePlayer&&(!!story.photo||!collision.insideActor(s.camera.position))
  for(const id in actors.people)resolvePerson(actors.people[id])
  if(actors.crowd)for(const e of actors.crowd)resolvePerson(e.root)
 }
 // Follow a sequence of open corridors. The same collision checks are used
 // for player and guide, including vertical flight. No teleport out of a wall.
 const approach=[
  [],[[0,663,-554],[0,658,-597]],[[0,657,-428],[0,648,-459]],
  [[0,566,-345],[0,537,-383]],[[85,642,-444],[85,630,-480]],
  [[-87,649,-418],[-87,580,-418]],
  // Land from the eastern rail, clear of the moving fish and bearers.
  [[10,42,0],[10,11.7,0],[.8,11.7,0]],
  [[-25,32,-14],[-25,7,-16]],[[52,24,8],[52,4.6,9],[52,4.6,21]],
  [[25,42,-51]],[[107,35,-10],[107,6,-13]],
  [[1168,47,14]],[[1210,56,-32],[1210,8.6,-32],[1246,8.6,-32]],
  [[1460,175,60],[1384,59,39],[1351,49,21]],[[1318,90,-81],[1318,77,-43],[1318,55,-43]],
  [[1250,281,61],[1293,240,5]]
 ]
 function guide(p,k,dt){
  const to=s.target,goal=sites[to-1]
  if(to!==destination){
   destination=to;route=[];hold=0
   const from=s.distance<12?s.site:0
   if(from!==to){
    if(from===6&&k){
     const riverX=p.x>0?14:-14
     route.push([riverX,max(p.y,11),p.z],[riverX,42,0])
    }else if(from)route.push(...approach[from].slice().reverse())
    if(from===1&&to!==2)route.push([0,661,-455])
    if((from===4||from===5)&&to>=6&&to<=10||(to===4||to===5)&&from>=6&&from<=10)route.push([0,633,-333])
    if(from===13)route.push([1450,280,60])
    if(from>=11&&to>=11&&(from>=13||to>=13)){
     if(from===11)route.push([1160,153,-146])
     route.push([1295,(from===12&&to===14||from===14&&to===12)?105:281,-143])
     if(to===11)route.push([1160,153,-146])
    }
    if((from>=11)!==(to>=11))route.push([780,235,25])
    if(to===13)route.push([1450,280,60])
    if(to===1&&from!==2)route.push([0,661,-455])
    route.push(...approach[to])
   }
   route.push(to===6?[-.75,9,-.6]:to===9?[25,16.5,-51]:[goal.x,goal.y,goal.z])
  }
  if(to===6&&(k===1||k===5)&&p.y<13&&hypot(p.x,p.z)<14){
   mount(0);story.toast('红桥收翼　·　轻身过灯')
  }
  const D=new V()
  while(route.length){
   D.fromArray(route[0]).sub(p)
   const end=route.length===1
   if(D.length()>(end?(k?3.6:1.1):1.55))break
   route.shift()
  }
  if(!route.length||s.site===to&&s.distance<(k?4:1.2)){
   auto=false;destination=0;hold=0;vel.set(0,0,0)
   if(!k&&to!==9&&to!==15&&p.y-s.ground<1.55)s.flying=false
   return D.set(0,0,0)
  }
  s.flying=true
  if(vel.length()<.3)hold+=dt;else hold=0
  if(hold>1.4){
   auto=false;destination=0;hold=0;story.toast('前方有遮挡，移到开阔处再按 G 领航')
   return D.set(0,0,0)
  }
  const pace=min(54,max(3.5,D.length()*1.55))
  if(hypot(D.x,D.z)>.5)camYaw+=angle(atan2(-D.x,-D.z)-camYaw)*min(1,dt*2.9)
  camPitch=damp(camPitch,clamp(atan2(D.y,hypot(D.x,D.z)),-.91,.36),3.6,dt)
  return D.normalize().multiplyScalar(pace)
 }
 function side(x,z,grounded){
  const p=s.pos
  let y=p.y
  const h=floor(x,z,y+.06)
  const step=x>1223&&x<1246&&abs(z+32)<3.8?.67:.32
  if(h>y+(grounded?step:.065))return false
  if(grounded&&h>y-max(.42,step)||h>y)y=h
  if(bodyHit(x,y,z,s.mount,s.yaw))return false
  p.set(x,y,z)
  return true
 }
 function stepBody(dt,go){
  const p=s.pos,k=s.mount,grounded=!s.flying&&canJump
  const count=max(1,Math.ceil(max(abs(vel.x),abs(vel.z),abs(vel.y))*dt/.16))
  let support=false
  const before=vel.y
  for(let i=0;i<count;i++){
   const x=clamp(p.x+vel.x*dt/count,-920,1690),z=clamp(p.z+vel.z*dt/count,-850,835)
   if((x!==p.x||z!==p.z)&&!side(x,z,grounded)){
    if(x!==p.x&&!side(x,p.z,grounded))vel.x=0
    if(z!==p.z&&!side(p.x,z,grounded))vel.z=0
   }
   const h=floor(p.x,p.z,p.y+.06),floorY=h>.001?h:k===2?.18:.065
   s.ground=h
   let y=min(1040,max(floorY,p.y+vel.y*dt/count))
   if(grounded&&p.y-h<.42)y=h
   if(y>p.y+.32&&h>p.y+.32)y=p.y
   if(y!==p.y&&bodyHit(p.x,y,p.z,k,s.yaw,grounded?.038:.018)){
    let a=p.y,b=y
    for(let j=0;j<5;j++){
     const t=(a+b)*.5
     if(bodyHit(p.x,t,p.z,k,s.yaw,grounded?.038:.018))b=t;else a=t
    }
    if(y<p.y&&!collision.occupied(p.x,y,p.z,.36,y+1.83))support=true
    y=a;vel.y=0
   }
   p.y=y
   if(p.y<=floorY+.002&&before<=0){support=true;vel.y=0}
  }
  if(support){
   if(p.y>s.ground+.015&&p.y>.19)s.ground=p.y
   if(before< -1.2&&s.ground>0){
    if(s.flying)sound('land')
    landed=s.t;impact=clamp(-before*.095,.32,1)
   }
   canJump=true
   if(!go&&s.ground>0){s.flying=false;if(k===1||k===2||k===5)mount(0)}
   if(s.ground<=.001)s.flying=true
  }else{
   if(!s.flying&&canJump&&p.y-s.ground>2.3){s.flying=true;sound('wind')}
   canJump=false
  }
  s.speed=hypot(vel.x,vel.z);s.vy=vel.y
 }
 function stepPhysics(dt){
  if(camZoom>2.5&&!s.view&&s.started&&!story.photo&&!s.finale)camZoom=1.04
  const p=s.pos
  const fast=key.has('ShiftLeft')||key.has('ShiftRight'),go=key.has('Space'),drop=key.has('ControlLeft')||key.has('ControlRight')||key.has('KeyC')
  let dx=(+key.has('KeyD'))-(+key.has('KeyA'))+axes[0],dz=(+key.has('KeyW'))-(+key.has('KeyS'))-axes[1]
  if(boatTime>=0){
   boatTime+=dt
   if(!dx&&!dz&&!go&&!drop&&!auto&&boatTime<18){
    const x=-32+boatTime*3.7,y=.5+.06*sin(s.t*1.2),z=2.35+1.4*sin(.045*x)
    if(!bodyHit(x,y,z)){
     s.pos.set(x,y,z);s.ground=0;s.speed=0;s.vy=0;s.pose='boat';s.boat=true
     return
    }
   }
   s.pose='idle';s.boat=false;boatTime=-1;s.flying=true
   if(!dx&&!dz&&!go&&!auto&&!drop){story.toast('小舟已过桥，展袖近岸');vel.y=3.2}
  }
  if(dx||dz||go||drop)hanging=false
  if(dz||dx||drop)auto=false
  if(hanging){dx=0;dz=0}
  const mag=max(1,hypot(dx,dz));dx/=mag;dz/=mag
  const moving=!!(dx||dz)
  if(moving)s.pose='idle'
  const k=s.mount
  if(!s.flying){
   if(go)jump+=dt;else jump=0
   if(jump>.21||k&&go){s.flying=true;vel.y=7.3;jump=0;sound('takeoff')}
  }
  const fly=s.flying
  const speed=fly?[21,28,22,23,25,33][k]:drop?1.35:fast?6.8:4.4
  const town=abs(p.x)<180&&abs(p.z)<135&&p.y<27
  let v=speed*(fast&&fly?2.18:1)
  if(fly&&town)v*=.53
  if(fly&&p.y<6&&k===2)v*=.88
  if(k===3&&town)v*=1.24
  if(s.settings.wind&&s.weather===4&&fly)v*=1-.115*sin(camYaw)
  if(fast&&camPitch<-.18&&fly)v*=1+abs(camPitch)*.39
  let aimX=(-sin(camYaw)*dz+cos(camYaw)*dx)*v,aimZ=(-cos(camYaw)*dz-sin(camYaw)*dx)*v
  let aimY=go?v*.86:drop?-v*(s.prop===15?.18:.89):fly&&fast&&dz>0?Math.sin(camPitch)*v:0
  if(go&&fly)aimY=max(9,aimY)
  if(fly&&fast&&dz>0&&!drop&&!go){aimX*=cos(camPitch);aimZ*=cos(camPitch)}
  skillLock=max(0,skillLock-dt)
  if(skill&&(!key.has('KeyZ')||auto||hanging||skill!==k))endSkill()
  if(k&&skill){
   arc+=dt
   if(k===1||k===5){
    const lift=k===5?1.51:.69,rate=k===5?25:18
    camYaw-=lift*dt;camPitch=damp(camPitch,-.06,2.5,dt)
    aimX=-sin(camYaw)*rate;aimZ=-cos(camYaw)*rate;aimY=k===5?24:11
   }else if(k===2){
    const d=moving?1:0
    aimY=clamp((.28+s.ground-p.y)*3.9,-16,7);aimX*=d*.74;aimZ*=d*.74
   }else if(k===3){
    const reach=9+min(1,arc)*9
    aimX=aimZ=aimY=0
    let x=p.x-sin(camYaw)*reach,z=p.z-cos(camYaw)*reach
    s.landing=[x,max(p.y,floor(x,z,p.y+5)+.13),z]
    s.jumpReach=reach
   }else if(k===4){
    const a=arc%1.
    aimY=a<.45?17:-8;aimX=-sin(camYaw)*15;aimZ=-cos(camYaw)*15
    if(arc>1.92)endSkill()
   }
  }else if(leap>0&&k===3){
    aimY=(leap-.41)*38;aimX=-sin(camYaw)*s.jumpReach/.83;aimZ=-cos(camYaw)*s.jumpReach/.83;leap-=dt
  }else if(coast>0&&!moving&&!go&&!drop&&!hanging&&!auto){
    aimX=-sin(camYaw)*22*coast;aimZ=-cos(camYaw)*22*coast;aimY=coast*2.2;coast-=dt
  }else coast=0
  if(auto&&s.target){
   const path=guide(p,k,dt)
   aimX=path.x;aimY=path.y;aimZ=path.z
  }else destination=0
  const response=fly?moving?4.3:hanging?16:5.7:14
  vel.x=damp(vel.x,aimX,response,dt);vel.z=damp(vel.z,aimZ,response,dt)
  if(s.flying)vel.y=damp(vel.y,aimY,go||drop?6.3:5.7,dt)
  else vel.y=max(-29,vel.y-dt*18.6)
  const desired=(!moving||dz<0&&!dx)&&!auto&&!skill&&leap<=0?s.yaw:atan2(-aimX,-aimZ)
  const yawdiff=angle(desired-s.yaw)
  const turn=clamp(yawdiff*(1-Math.exp(-(fly?6.1:12)*dt)),-8*dt,8*dt)
  if(k&&turn){
   const steps=Math.ceil(abs(turn)*(k===5?7.4:3.5)/.16)
   for(let i=0;i<steps;i++){
    if(bodyHit(p.x,p.y,p.z,k,s.yaw+turn/steps))break
    s.yaw+=turn/steps
   }
  }else s.yaw+=turn
  s.bank=damp(s.bank,s.flying?clamp(yawdiff*.51,-.48,.48):0,4.7,dt)
  s.pitch=damp(s.pitch,fly?atan2(vel.y,hypot(vel.x,vel.z)+4):0,3,dt)
  stepBody(dt,go)
 }
 function tick(frame){
  if(s.previewWalk)axes.fill(0);else samplePad()
  collision.update();s.storyPage=story.page
  if(axes[2]||axes[3]||!story.paused&&(axes[0]||axes[1]||s.mount||auto))releaseShot()
  const duration=(s.t-landed)/.43
  s.touchdown=duration>=0&&duration<1?impact*sin(PI*duration)*(1-duration)*1.62:0
  if(!story.paused)stepClock+=min(s.speed,8)*frame
  s.summon=join&&join.arrive?clamp(1-(s.t-join.born)/.72,0,1):0
  const f=story.photo
  if(rkey&&performance.now()-rkey>350){rkey=0;story.action('mounts')}
  if(!story.paused||f){
   camYaw+=(+key.has('ArrowLeft')-key.has('ArrowRight')-axes[2])*frame*1.76
   camPitch=clamp(camPitch+(+key.has('ArrowUp')-key.has('ArrowDown')-axes[3])*frame*1.17,-1.32,1.552)
  }
  if(!story.paused){
   s.gaitVx=s.gaitVz=0
   if((s.started||s.previewWalk)&&recover()){
    const x=s.pos.x,z=s.pos.z
    for(let left=frame;left>1e-8;left-=.011)stepPhysics(min(.011,left))
    s.onFoot=!s.flying&&!s.mount&&canJump&&!s.boat
    if(frame>0){
     if((s.view?.shot||s.view?.index===7)&&hypot(s.pos.x-x,s.pos.z-z)>.0001)releaseShot()
     s.gaitVx=(s.pos.x-x)/frame;s.gaitVz=(s.pos.z-z)/frame
     if(s.onFoot)s.speed=hypot(s.gaitVx,s.gaitVz)
    }
   }
   updateProximity()
  }else{key.clear();rkey=0}
  s.camYaw=camYaw;s.camPitch=camPitch;s.zoom=camZoom;s.auto=auto
 }
 function trimView(a,b){
  const n=max(1,Math.ceil(a.distanceTo(b)/.21))
  for(let i=1;i<=n;i++){
   const t=i/n
   if(collision.camera(lerp(a.x,b.x,t),lerp(a.y,b.y,t),lerp(a.z,b.z,t))){
    b.lerp(a,1-(i-1)/n);return true
   }
  }
  return false
 }
 function positionCamera(force=false){
  const f=story.photo,p=s.pos,cam=s.camera,fly=s.flying,k=s.mount
  if((s.started||s.previewZenith)&&(s.view?.shot||s.view?.index===7)){
   track.reset()
   const shot=s.view.shot||bookShot,look=new V().fromArray(f&&shot.photoLook||shot.look)
   cam.position.fromArray(f&&shot.photoEye||shot.eye)
   if(f?.distance&&f.distance!==1)cam.position.lerp(look,1-f.distance)
   cam.up.set(0,1,0)
   cam.lookAt(look)
   cam.fov=f?.fov||shot.fov||55
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   s.stableReflection=false
   if(f&&s.view.index===3){
    const eye=cam.position
    for(const z of [-9,9]){
     const a=new V(-3.92,9,z),b=a.clone();b.y*=-1
     const f0=eye.y/(eye.y-b.y),q=eye.clone().lerp(b,f0)
     const on=p=>{const v=p.project(cam);return abs(v.x)<.985&&abs(v.y)<.985&&abs(v.z)<1}
     if(q.x< -4&&Math.abs(q.z)<17.9&&on(a)&&on(b))s.stableReflection=true
    }
   }
   return
  }
  let dist=(actors.distances[k]||5)*camZoom*(f?.distance||1)
  let targetHeight=actors.heights[k]+(k===5?.86:fly?.46:.08)
  const defaultFov=!s.started?61:61+(s.settings.dynamicFov?min(15,s.speed*.315):0)
  const offset=s.shoulder*(k===5?1.46:k?.34:.43)
  const mode=s.started&&!f?track.frame(s,camYaw,camPitch,camZoom,k,dist,targetHeight,defaultFov,offset):null
  if(!mode)track.reset()
  else {dist=mode.dist;targetHeight=mode.height}
  let pitch=mode?.pitch??camPitch,yaw=mode?.yaw??camYaw
  let center=p.clone().add(new V(0,targetHeight,0))
  const direction=new V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
  if(!f&&!s.started){
   const t=s.t*.085
   center.set(2.28+sin(t)*.21,651.48,-601.4)
   direction.set(.545+sin(t)*.02,.124,1).normalize();dist=7.45
  }
  if(f){center.y+=s.view?.index===4?.12:.07}
  if(!f&&s.started)center.add(new V(cos(yaw),0,-sin(yaw)).multiplyScalar(mode.offset))
  const eye=center.clone().addScaledVector(direction,-dist)
  if(s.started){
   // The center follows the shoulder unless it is already on the far
   // side of a nearby post. Sweep from the player's chest in either mode.
   const pivot=p.clone();pivot.y+=min(k?3.35:1.35,targetHeight)
   if(trimView(pivot,center))center.copy(pivot)
   eye.copy(center).addScaledVector(direction,-dist);eye.y=max(eye.y,.38)
   if(trimView(center,eye))dist=max(.01,eye.distanceTo(center))
   const resolved=track.limit(s,dist)
   if(resolved<dist){eye.lerp(center,1-resolved/dist);dist=resolved}
  }
  eye.y=max(eye.y,.38)
  cam.position.copy(eye);cam.up.set(0,1,0)
  let look=center.clone()
  if(s.started)look.y+=dist*(mode?.rise??(fly?.07:.047))
  if(s.started&&s.settings.shake&&fly&&!f){
   const force=Math.min(.055,s.speed*.001)*mode.shake
   cam.position.y+=Math.sin(s.t*3.84)*force
   look.y+=Math.sin(s.t*3.84+.22)*force
  }
  if(s.settings.shake&&!fly&&!f&&s.started){
   const stride=clamp(s.speed*.15,0,1)
   cam.position.y+=(.021*stride*sin(stepClock*3.87)-s.touchdown*.085)*mode.shake
  }
  if(s.started&&dist<.8){
   look.copy(cam.position).add(direction)
   look.y+=fly?.07:.047
  }
  if(s.started&&s.settings.shake&&!f&&collision.camera(cam.position.x,cam.position.y,cam.position.z,.184))cam.position.copy(eye)
  cam.lookAt(look)
  if(join&&!f){
    const ease=T.MathUtils.smootherstep(s.t-join.born,0,.69)
    if(ease>.999)join=null
    else{
     // Arc over the saddle, never drag the eye through the horse or rider.
     const candidate=cam.position.clone().lerp(join.eye,1-ease)
     candidate.y+=sin(ease*PI)*1.21
     if(candidate.distanceTo(center)>2.5&&!trimView(center,candidate)){
      cam.position.copy(candidate)
      cam.quaternion.slerp(join.q,(1-ease)*.84)
     }
    }
  }
  if(s.settings.tilt&&!f&&fly)cam.rotateZ(s.bank*(.069+.211*(mode?.shake??1)))
  cam.fov=f?.fov||mode?.fov||defaultFov
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const visible=v=>{let uv=v.project(cam);return abs(uv.x)<.975*min(1,(f?.aspect||cam.aspect)/cam.aspect)&&abs(uv.y)<.975*min(1,cam.aspect/(f?.aspect||cam.aspect))&&abs(uv.z)<1}
  s.stableReflection=false
  if(f&&abs(p.x)<100&&abs(eye.z)<18&&eye.y<30){
   for(let x of [-3.92,3.92])for(let z of [-9,9]){
    let y=9
    if(eye.x*x<0)continue
    const intersection=eye.clone().lerp(new V(x,-y,z),eye.y/(eye.y+y))
    if(abs(intersection.x)>4&&abs(intersection.z)<17.9&&visible(new V(x,y,z))&&visible(new V(x,-y,z)))s.stableReflection=true
   }
  }
  if(f&&s.stableReflection&&hypot(eye.x,eye.z)<5)s.stableReflection=false
 }
 return {bookShot,collision,resolvePeople,bodyHit,boat,tick,positionCamera,mount,frameBridge,travel,reset,restore,snapshot,bind,setCamera,key,look:(a,b,z)=>{releaseShot();camYaw=a;camPitch=b;camZoom=z||1}}
}
