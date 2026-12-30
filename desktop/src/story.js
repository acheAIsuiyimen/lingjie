import './story.css'
import {Vector3} from 'three'
import {villagers as wardrobe} from './actors-tailor.js'
import {sites as points,npcs,weatherNames} from './sites.js'
import {sites,people,regions,things,mounts,routes} from './story-text.js'
import {puzzleState,solve} from './story-puzzles.js'
import {decode,develop,getPhoto,storePhoto,discardPhoto,lanternSurface} from './story-photos.js'
import {b,k,book,conversation,special,cameraView,clock,timeName} from './story-book.js'

const saveSlot='lingjie.journal.1'
const defaults={quality:'auto',dynamicFov:true,tilt:true,wind:true,shake:true,guidance:true,audio:.65,ambient:.8,volume:.75,sensitivity:1,subtitles:true,large:false,lowFlash:false,visibility:false}
function read(){
 let data={}
 try{data=JSON.parse(localStorage.getItem(saveSlot))||{}}catch{}
 return {
  stage:0,name:'执卷人',seen:[1],owned:[1],rel:[0,0,0,0,0],bond:[],heard:[],track:0,photos:[],lamps:[],celebration:false,finished:false,
  gear:0,guest:null,invited:[],accessories:[],mountSteps:[0,0,0,0,0],villagers:[],quick:[1,0,0,0],
  path:[0,0,0],course:-1,courses:[false,false,false],favorite:1,roof:[],stamps:[],windGuide:false,kite:false,activeMount:0,...data,
  settings:{...defaults,...data.settings}}
}
const tree='<svg viewBox="0 0 40 40" width="39" height="39" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="18" stroke-dasharray="34 3 54 22"/><circle cx="25" cy="13" r="4" fill="currentColor" opacity=".9" stroke="none"/><path d="M2 26 15 12 27 27M21 22 27 19 37 27M7 29Q18 25 29 31M12 32Q18 31 22 34M12 21 16 18 19 21"/></svg>'
const label=t=>`<span>${t}</span>`
const newOpt=()=>({exposure:1,fov:45,focus:6,aperture:0,distance:1,hidePlayer:false,aspect:16/9,blossom:0})
const contains=(arr,id)=>arr.includes(id)
const add=(arr,id)=>contains(arr,id)?false:!!arr.push(id)
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const isDark=h=>h>18||h<6
const siteName=id=>points[id-1]?.name||''
export function createStory(api){
 let s=api.state
 const d=read()
 const u={page:null,friend:0,dialogue:'greeting',site:1,spin:0,elevation:1,villager:0,item:1,route:0,mount:d.favorite-1,
          key:null,give:null,grid:false,tools:false,draft:null,reply:'',confirmDelete:false,confirmReplace:false}
 let started=false,hidden=false,film=null,capturing=false,origin=null,hudTime=0,toastHandle,previousUI=''
 let lastPhoto=0,photoStability=0,visitedRoof=false
 const root=document.createElement('div')
 root.id='lj-story'
 root.hidden=true
 root.innerHTML=`<button hidden type="button" id="lj-skip" data-cmd="skip" style="position:absolute;right:3.8vw;bottom:5vh;letter-spacing:.12em;font-size:.96em;color:#fff4dc;text-shadow:0 2px 5px #1d0d0a;padding:.44em .92em;border:1px solid #edddbe64;border-radius:2em;background:#1b171447">跳过　Esc</button><div id="lj-hud"><div id="lj-place"></div><div id="lj-goal"></div><div id="lj-marker"></div><div id="lj-controls"></div><div id="lj-quick"></div></div><div id="lj-modal"></div><output id="lj-toast" aria-live="polite"></output>`
 const $=id=>root.querySelector('#lj-'+id)
 const hud=$('hud'),modal=$('modal'),note=$('toast'),marker=$('marker')
 document.body.append(root)
 const sound=t=>api.sound?.(t)
 function toast(msg,delay=3200){
  note.textContent=msg;note.classList.add('is-visible');clearTimeout(toastHandle);toastHandle=setTimeout(()=>note.classList.remove('is-visible'),delay)
 }
 function save(){
  try{
   localStorage.setItem(saveSlot,JSON.stringify(d))
   return true
  }catch{
   toast('本机存档空间不足。请先将照片另存。',8000);return false
  }
 }
 function grant(...ids){
  const fresh=ids.filter(id=>id&&add(d.owned,id))
  if(!fresh.length)return false
  for(const id of fresh){
   const slot=d.quick.indexOf(0)
   if(slot>0&&[2,3,4,17,18].includes(id))d.quick[slot]=id
  }
  save();toast('收入山河卷　'+fresh.map(id=>things[id-1][0]).join(' · '))
  return true
 }
 function campaign(){
  if(d.stage===0)return 1
  if(d.stage===1)return s.site<=3&&s.pos.y>440?(!d.seen.includes(2)?2:!d.seen.includes(3)?3:6):6
  if(d.stage===2||d.stage===3||d.stage===5)return 6
  if(d.stage===4){
   const goal=people.filter((p,i)=>d.rel[i]<2).sort((a,b)=>dist(points[a.site],s.pos)-dist(points[b.site],s.pos))[0]
   return goal?goal.site+1:6
  }
  return null
 }
 function target(){
  if(d.track)return d.track
  if(d.course>=0)return routes[d.course][1][d.path[d.course]]+1
  if(d.activeMount){
   const j=d.activeMount-1,pt=mounts[j][5][d.mountSteps[j]]
   if(pt!==undefined)return pt+1
  }
  return campaign()
 }
 function hint(){
  const id=target()
  if(d.track)return '前往'+siteName(id)
  if(d.course>=0)return routes[d.course][0]+'　·　'+siteName(id)
  if(d.activeMount)return mounts[d.activeMount-1][0]+'　·　'+siteName(id)
  return ['在窗边接住旧灯',s.pos.y>440?'向'+siteName(id)+'飞去':'到红桥找唐梨','让灯与倒影同框','把桥影做成灯，挂回檐下','寻访'+(people.find(p=>p.site+1===id)?.name||'故人')+'　·　'+d.rel.filter(r=>r>=2).length+' / 5','回红桥，点亮总灯',d.celebration?'再看一眼这满城灯火':''][d.stage]
 }
 function refresh(){
  hudTime=-1;previousUI=''
  root.hidden=!started
  $('skip').hidden=!s.receiveLamp
  note.hidden=!!s.cinema&&!u.page
  hud.hidden=!!s.cinema||hidden||!!u.page||!!s.receiveLamp
  root.classList.toggle('lj-large',d.settings.large)
  if(!u.page){modal.replaceChildren();return}
  const ctx={d,u,s,target:target(),next:hint(),photo:film,villager:personValue()}
  const scroll=modal.querySelector('.lj-sheet')?.scrollTop||0
  if(u.page==='photo')modal.innerHTML=cameraView(ctx)
  else if(u.page==='talk')modal.innerHTML=conversation(ctx)
  else if(['intro','end','afterglow','nearby'].includes(u.page))modal.innerHTML=special(ctx)
  else modal.innerHTML=book(ctx)
  if(scroll)modal.querySelector('.lj-sheet')?.scrollTo(0,scroll)
  if(u.page==='detail'){
   const el=modal.querySelector('[data-full]')
   getPhoto(u.key).then(url=>{if(el&&el.isConnected&&url)el.src=url})
  }
 }
 function open(page){
  if(!u.page)sound('open')
  if(u.page==='photo'&&page!=='photo'){film=null;api.pose?.('idle')}
  if(!['album','detail','talk'].includes(page))u.give=null
  if(page==='photo'&&!film){film={...newOpt(),...s.view?.lens};if(d.celebration&&s.site===6)film.fov=62;photoStability=0;u.tools=false}
  if(page==='map'&&u.page!=='map')u.site=target()||s.site||1
  if(page==='mounts'&&u.page!=='mounts')u.mount=(s.mount||d.favorite)-1
  if(page==='mounts'&&u.mount<0)u.mount=0
  if(page!=='talk')u.puzzle=null
  if(page!=='craft'){origin=null;u.draft=null}
  u.page=page;u.confirmDelete=false;u.confirmReplace=false;u.assign=false
  refresh()
  modal.querySelector('.lj-sheet')?.scrollTo(0,0)
 }
 function close(){
  if(u.page)sound('close')
  if(film)api.pose?.('idle')
  u.page=null;u.give=null;film=null;origin=null;u.draft=null;refresh()
 }
 function stopLamp(){
  if(!s.receiveLamp)return
  s.receiveLamp=null;refresh()
 }
 function receive(){
  if(!d.stage){
   d.stage=1;d.track=0;d.seen=[...new Set([1,...d.seen])]
   api.equip?.(1);sound('chime');save()
   if(s.site===1&&s.pos.y>649&&!s.mount&&!s.flying){
    api.pose?.('idle')
    s.receiveLamp={start:s.t,at:s.pos.clone(),progress:0,reach:0}
   }
  }
  close()
  if(!s.receiveLamp)toast('旧灯入卷　·　按住空格升空，向云门飞去')
  else note.classList.remove('is-visible')
 }
 function visit(i){
  if(i<0||i>4)return
  if(!d.stage)receive()
  if(d.rel[i]===0)d.rel[i]=1
  u.friend=i;u.dialogue=d.rel[i]<2?'greeting':'visit';save();open('talk')
 }
 function gainTrust(i){
  const e=people[i]
  d.rel[i]=Math.max(2,d.rel[i])
  if(i===0&&d.stage<=1){d.stage=2;grant(2,7,10)}
  if(d.stage===4&&d.rel.every(n=>n>=2))d.stage=5
  grant(e.gift)
  sound('chime');u.dialogue='after';d.track=0;save();refresh()
 }
 function deliver(i){
  const clip=d.photos.find(p=>p.key===u.key)
  if(!clip||d.rel[i]<2)return
  const ok=[clip.site===6&&isDark(clip.hour)&&!clip.hidePlayer,clip.site===8&&clip.hidePlayer,clip.site===1&&clip.weather<2,clip.kite&&clip.weather===4,clip.mount===4&&[11,13].includes(clip.site)&&!clip.hidePlayer][i]
  const p=people[i]
  u.friend=i;u.dialogue='thanks';u.give=null;u.reply=p.reply[clip.weather===3||isDark(clip.hour)?1:0]
  if(ok){d.rel[i]=3;grant(20+i)}
  if(d.owned.includes(2))hangPicture(clip,p.site+1).catch(()=>toast('景已寄出，原画暂无法挂灯'))
  save();open('talk')
 }
 function nearNpc(){
  const id=npcs.findIndex(n=>n.id===s.npc)
  return id!==-1?id:npcs.findIndex(n=>dist(n,s.pos)<6)
 }
 function interact(){
  if(!d.stage&&s.site===1){open('intro');return}
  if(s.site===6&&s.distance<18){
   if(d.celebration){open('afterglow');return}
   if(d.stage===5){open('end');return}
   if(d.stage===2){frame();return}
   if(d.stage===3){firstLamp();return}
  }
  const p=nearNpc()
  if(p!==-1){visit(p);return}
  if(s.distance<18){open('nearby');return}
  const id=target()||s.site
  u.site=id;open('map');u.site=id;refresh()
 }
 function nearby(){
  const where=s.site
  if(s.distance>20){toast('靠近景点再试');return}
  close()
  switch(where){
   case 1:api.pose?.('sit');grant(11,19);break
   case 2:api.setTime?.(5.5);sound('bell');break
   case 3:api.setWeather?.(4);sound('wind');break
   case 4:api.pose?.('sit');grant(17);open('tea');break
   case 5:sound('bell');break
   case 6:api.pose?.('boat');grant(9);break
   case 7:grant(10);if(d.owned.includes(2))open('album');break
   case 8:sound('chime');api.pose?.('dance');break
   case 9:registerRoof();break
   case 10:grant(15);break
   case 11:api.equip?.(5);sound('water');break
   case 12:sound('flute');grant(16);break
   case 13:api.setTime?.(22);sound('water');break
   case 14:api.pose?.('sit');open('tea');break
   case 15:d.track=6;toast('转身向西，寻找红桥');break
  }
  save()
 }
 function registerRoof(){
  const here=[Math.round(s.pos.x),Math.round(s.pos.z)]
  if(d.roof.every(p=>Math.hypot(here[0]-p[0],here[1]-p[1])>=5)){
   d.roof.push(here);save()
   if(d.roof.length>=3)grant(14)
   else toast('轻落瓦面　'+d.roof.length+' / 3')
  }else if(d.roof.length<3)toast('换一处屋脊落脚')
 }
 function ride(n,guide=false){
  // Only an explicit false means the rider has no room. Keep the collision
  // hint and the previous route, including when an attempted dismount fails.
  if(api.mount(n)===false){close();return false}
  if(guide){d.track=0;d.course=-1;api.route?.(3+n)}
  else if(d.activeMount)api.route?.(0)
  d.activeMount=guide?n:0
  if(n>0)d.favorite=n
  close();save()
  toast(n>0?(d.bond.includes(n)?'结伴　':'试骑　')+mounts[n-1][0]+'　·　空格升空':'展袖御风')
  return true
 }
 function runRoute(i){
  if(i<0){d.course=-1;api.route?.(0);save();close();return}
  d.track=0;d.course=i;d.path[i]=0;d.activeMount=0;api.route?.(i+1)
  if(d.seen.includes(routes[i][1][0]+1))api.travel?.(routes[i][1][0]+1)
  save();close();toast('御风试飞　·　'+routes[i][0])
 }
 function routeStep(id){
  routes.forEach(([name,p],j)=>{
   if(d.courses[j]&&d.course!==j)return
   if(p[d.path[j]]===id-1){
    d.path[j]++
    if(d.path[j]===p.length){
     d.courses[j]=true
     if(d.course===j){d.course=-1;api.route?.(0)}
     grant(25+j);sound('chime')
    }
    save()
   }
  })
  const j=s.mount-1,m=mounts[j]
  if(!m||!d.bond.includes(s.mount)||d.mountSteps[j]>=3)return
  if(id===m[5][d.mountSteps[j]]+1){
   d.mountSteps[j]++
   if(d.mountSteps[j]===3){
    if(d.activeMount===s.mount){d.activeMount=0;api.route?.(0)}
    sound('chime');toast(m[0]+'　·　已学会'+m[6])
   }
   save()
  }
 }
 function use(n){
  if(!d.owned.includes(n)){toast('暂未收入卷中');return}
  close()
  if(n!==d.gear&&n!==15)api.equip?.(n)
  if([1,2,4,17,18].includes(n)){
   if(n===1||n===2||n===4)open(n===1?'photo':'album')
   if(n===17)open('tea')
   if(n===18)open('mounts')
   return
  }
  if(n>=7&&n<=12){
   if(!d.owned.includes(2))return toast('先去红桥寻唐梨')
   if(n<=9)d.shape=n-7;else d.paper=n-10
   if(d.photos.length){u.key=d.photos[0].key;craft()}else open('photo')
  }else if(n===5){
   add(d.stamps,s.site);toast('拓印入卷　·　'+siteName(s.site)+'　'+d.stamps.length+' / 15')
  }else if(n===6){open('photo');film.blossom=1;u.tools=true;refresh()}
  else if(n===3||n===13){
   d.windGuide=!d.windGuide
   if(d.windGuide)d.track=dist(s.pos,points[2])<dist(s.pos,points[14])?3:15
   else d.track=0
   sound('bell');toast(d.windGuide?'听风引路　·　'+siteName(d.track):'收起引路')
  }else if(n===16||n===28){
   sound(n===16?'flute':['bell','water','wind'][Math.floor((s.site-1)/5)])
   toast(n===16?'埙声在盘根间回响':'竹筒中的'+points[s.site-1].zone)
  }else if([25,26,27,29].includes(n)){
   if(n===25)d.kite=true
   api.equip?.(d.gear)
   api.place?.(n);if(n===29)api.pose?.('sit')
   toast('放下　·　'+things[n-1][0])
  }else if(n===30){api.travel(6);open('end')}
  else{
   d.gear=d.gear===n?0:n;api.equip?.(d.gear)
   toast((d.gear?'戴上　·　':'收起　·　')+things[n-1][0])
  }
  save()
 }
 function frame(){
  api.frameBridge?.();open('photo');film.fov=62;u.tools=false;photoStability=0;refresh()
  toast('水面平静半秒后，按下快门')
 }
 function firstLamp(){
  const p=d.photos.find(a=>a.reflection)
  if(!p){d.stage=2;save();frame();return}
  u.key=p.key;craft()
 }
 async function capture(){
  if(!film||capturing)return
  capturing=true
  const options={...film}
  const key=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)
  const reflection=!!s.stableReflection&&photoStability>=.48&&s.site>=6&&s.site<=10
  const clip={key,site:s.site||1,hour:s.hour,weather:s.weather,mount:s.mount||0,hidePlayer:!!options.hidePlayer,
    pos:[s.pos.x,s.pos.y,s.pos.z],yaw:s.yaw,pitch:s.pitch,camYaw:s.camYaw,camPitch:s.camPitch,zoom:s.zoom,options,reflection,festival:d.celebration,kite:d.kite,
    date:new Date().toLocaleDateString('zh-CN')}
  try{
   const source=await api.capture(options)
   const img=await decode(source)
   const {full,thumb}=develop(img,options)
   const durable=await storePhoto(key,full)
   clip.thumb=thumb
   const j=clip.mount-1
   if(j>=0&&d.mountSteps[j]===3&&[clip.weather===0,clip.weather===3,isDark(clip.hour),clip.weather===2,clip.weather===1][j]&&!clip.hidePlayer)
    add(d.accessories,j+1)
   if(clip.site===13)grant(12)
   if(clip.festival&&!d.photos.some(p=>p.keepsake))clip.keepsake=true
   d.photos.unshift(clip)
   if(d.stage===2&&reflection)d.stage=3
   sound('capture');const saved=save()
   if(film){u.key=key;open('detail')}
   if(!durable||!saved)toast('存储空间受限，请先保存原景。',8000)
   else toast(reflection?'映水灯影已入卷　·　选「做一盏灯」':d.stage===2?'已留景。回桥边等候灯影同框，再留一幅。':'山河入卷')
  }catch(e){
   console.warn('留景未完成',e?.message)
   toast('留景未成，请稍后再试')
  }finally{capturing=false}
 }
 async function craft(){
  const clip=d.photos.find(p=>p.key===u.key)
  if(!clip)return
  if(!d.owned.includes(2)){toast('请先到红桥结识唐梨');return}
  const key=u.key
  const source=await getPhoto(key)
  if(u.key!==key)return
  origin=await decode(source||clip.thumb)
  const site=d.stage===3&&clip.reflection?7:sites[(s.site||1)-1][4]?s.site:7
  u.draft={site,shape:d.shape||0,paper:d.paper||0,zoom:1,seam:0,tilt:50,key}
  updateLamp();open('craft')
 }
 function updateLamp(){
  if(!u.draft||!origin)return
  u.draft.image=lanternSurface(origin,u.draft)
  const img=root.querySelector('[data-lamp]')
  if(img)img.src=u.draft.image
 }
 function replaceLamp(lamp){
  d.lamps=d.lamps.filter(l=>l.site!==lamp.site).concat({...lamp})
  save()
 }
 function hang(){
  const o=u.draft
  if(!o?.image)return
  if(d.lamps.some(l=>l.site===o.site)&&!u.confirmReplace){u.confirmReplace=true;refresh();return}
  const p=d.photos.find(a=>a.key===o.key)
  const complete=d.stage===3&&p?.reflection
  replaceLamp(o)
  d.shape=o.shape;d.paper=o.paper
  if(complete){d.stage=d.rel.every(q=>q>=2)?5:4;d.track=0}
  save();close();sound('lamp');toast('灯已亮在'+sites[o.site-1][4]+(complete?(d.stage===5?'　·　去红桥点灯':d.rel.filter(n=>n>=2).length===1?'　·　再去听四位故人的故事':'　·　别忘了还有故人之约'):''))
 }
 async function hangPicture(p,site){
  if(!sites[site-1][4]||d.lamps.some(l=>l.site===site))return
  const shot=await decode(await getPhoto(p.key)||p.thumb)
  if(d.lamps.some(l=>l.site===site))return
  const config={shape:0,paper:0,tilt:50,zoom:1,seam:0,site,key:p.key}
  replaceLamp({...config,image:lanternSurface(shot,config)})
 }
 async function download(){
  const photo=d.photos.find(p=>p.key===u.key)
  if(!photo)return
  const image=await getPhoto(u.key)
  if(!image){toast('原景暂时读不到，请勿删除图卷');return}
  const a=document.createElement('a')
  a.download='灵界-'+siteName(photo.site)+'-'+u.key+'.jpg'
  a.href=image
  a.click()
 }

 function personValue(){
  const v=d.villagers[u.villager]
  return v||{scale:1,color:wardrobe[u.villager].color,hat:wardrobe[u.villager].hat,hair:wardrobe[u.villager].hair,skin:'#e1ab82',face:1}
 }
 function editPerson(key,value){
  const vv=d.villagers.slice()
  vv[u.villager]={...personValue(),[key]:value};d.villagers=vv;save()
 }
 function listen(){
  const zone=Math.floor((s.site-1)/5)
  sound(['bell','water','wind'][zone])
  add(d.heard,zone)
  close()
  if(d.heard.length===3&&!d.owned.includes(28))grant(28)
  else toast('静听　·　'+regions[zone]+'　'+d.heard.length+' / 3')
  save()
 }
 function celebrate(){
  d.celebration=true;d.stage=6;d.track=0;u.give=null
  api.setTime(20.8);api.setWeather(0);api.miracle?.(2);api.frameBridge?.()
  sound('lamp');close();save();toast('万灯齐明　·　按 F 留景，回桥边按 E 收卷',7000)
 }
 function finish(){
  d.celebration=false;d.finished=true
  grant(30);api.miracle?.(0);close();save()
  toast('她也在桥上　·　归灯盘可重约灯会',6000)
 }
 function changeSite(id){
  d.track=id
  if(id&&d.course>=0)d.course=-1
  d.activeMount=0;api.route?.(0);save();close()
  if(id)toast('向着'+siteName(id)+'飞去')
 }
 function pinPoint(id){
  const q=target()
  if(q===id&&d.track===id)d.track=0
  else changeSite(id)
  close();save()
 }
 async function run(cmd){
  const [action,a]=cmd.split(' '),n=+a
  switch(action){
   case 'close':close();return
   case 'goto':open(a);return
   case 'nearby':open('nearby');return
   case 'local':nearby();return
   case 'receive':receive();return
   case 'skip':stopLamp();return
   case 'encounter':{
    close();root.hidden=true
    try{await api.encounter?.()}finally{if(!s.encounter)refresh()}
    return
   }
   case 'speak':visit(n);return
   case 'begin':u.dialogue='task';u.puzzle=puzzleState(u.friend);break
   case 'solve':
    if(!u.puzzle)return
    sound(['bell','water','chime'][n])
    if(solve(u.puzzle,n)){gainTrust(u.friend);return}
    break
   case 'vista':close();toast(api.vista(n)+'　·　按 F 取景',2100);return
   case 'frame':frame();return
   case 'finish':finish();return
   case 'finale':celebrate();return
   case 'friend':u.friend=n;break
   case 'invite':
    d.guest=d.guest===n?null:n
    if(d.guest!==null){add(d.invited,n);if(d.invited.length>=3)grant(29)}
    api.invite?.(d.guest===null?null:npcs[n].id);save();close();return
   case 'gift':open('album');u.give=n;break
   case 'deliver':deliver(n);return
   case 'cancelGift':u.give=null;break
   case 'showSite':open('map');u.site=n;break
   case 'selectSite':u.site=n;break
   case 'pin':pinPoint(n);return
   case 'travel':
    if(d.seen.includes(n)){close();d.track=0;api.travel(n);save()}return
   case 'spin':u.spin=(u.spin+n)%360;break
   case 'elevation':u.elevation=u.elevation===1?1.72:1;break
   case 'mapHome':u.spin=0;u.elevation=1;break
   case 'route':runRoute(n);return
   case 'routePick':u.route=n;break
   case 'favorite':d.favorite=n;save();break
   case 'mountPick':if(u.page!=='mounts')open('mounts');u.mount=n;break
   case 'ride':ride(n);return
   case 'toggleRide':ride(s.mount?0:d.favorite);return
   case 'bond':
    if(d.rel[people.findIndex(p=>p.mount===n)]<2)return
    add(d.bond,n+1);grant(18)
    if(ride(n+1))sound('flute');else save()
    return
   case 'mountRoute':ride(n+1,true);return
   case 'collect':api.clearPlaced?.();d.kite=false;save();toast('摆件已收回');return
   case 'itemPick':u.item=n;u.assign=false;break
   case 'assignToggle':u.assign=!u.assign;break
   case 'assign':
    d.quick=d.quick.map(id=>id===u.item?0:id)
    d.quick[n]=u.item;u.assign=false;save();toast('快用 '+(n+1)+'　·　'+things[u.item-1][0]);break
   case 'use':use(n);return
   case 'photo':open('photo');return
   case 'capture':await capture();return
   case 'tools':u.tools=!u.tools;break
   case 'hidePlayer':film.hidePlayer=!film.hidePlayer;break
   case 'grid':u.grid=!u.grid;break
   case 'pose':api.pose?.(a);break
   case 'aspect':film.aspect=[16/9,1,9/16][n];break
   case 'blossom':film.blossom=film.blossom?0:1;break
   case 'detail':u.key=a;open('detail');return
   case 'recall':{
    const p=d.photos.find(p=>p.key===u.key)
    if(p){close();api.restore?.(p);open('photo');film={...newOpt(),...p.options};refresh()}return
   }
   case 'download':await download();return
   case 'discard':u.confirmDelete=!u.confirmDelete;break
   case 'delete':
    if(!u.confirmDelete)return
    try{await discardPhoto(u.key)}catch{}
    d.photos=d.photos.filter(p=>p.key!==u.key)
    if(d.stage===3&&!d.photos.some(p=>p.reflection))d.stage=2
    save();open('album');return
   case 'firstLamp':firstLamp();return
   case 'craft':await craft();return
   case 'setshape':case 'setpaper':u.draft[action.slice(3)]=n;u.confirmReplace=false;updateLamp();break
   case 'hang':hang();return
   case 'weather':api.setWeather(n);break
   case 'hour':api.setTime(n);break
   case 'miracle':close();api.travel([0,3,6,15][n]);api.miracle(n);toast(['','月过天门','万灯倒悬','树上星河'][n]);return
   case 'listen':listen();return
   case 'rescue':close();api.reset();return
   case 'rename':{
    const val=root.querySelector('[data-rename]').value.trim().replace(/[<>]/g,'')
    if(val){d.name=val;api.name?.(val);save();toast('题名入卷　·　'+val)}
    break
   }
   case 'toggle':d.settings[a]=!d.settings[a];save();break
   case 'quality':d.settings.quality=['auto','high','low','native'][n];save();break
   case 'default':Object.assign(d.settings,defaults);save();break
   case 'villager':u.villager=n;break
   case 'hat':editPerson('hat',!personValue().hat);break
   case 'personReset':d.villagers=d.villagers.map((v,i)=>u.villager===i?null:v);save();break
   case 'interact':interact();return
  }
  refresh()
 }
 root.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-cmd]')
  if(!el)return
  ev.stopPropagation();ev.preventDefault()
  run(el.dataset.cmd).catch(e=>{console.error(e);toast('未能完成，请重试')})
 })
 root.addEventListener('input',ev=>{
  const t=ev.target
  if(!t.dataset.tune)return
  const [kind,key]=t.dataset.tune.split(' ')
  const val=t.type==='color'?t.value:+t.value
  if(kind==='opt'){d.settings[key]=val;save()}
  if(kind==='photo'&&film)film[key]=val
  if(kind==='draft'&&u.draft){u.draft[key]=val;updateLamp()}
  if(kind==='villager')editPerson(key,val)
  const out=t.parentElement.querySelector('output')
  if(out)out.value=t.value
 })
 root.addEventListener('change',ev=>{
  if(ev.target.dataset.pick==='ware'){editPerson('item',ev.target.value);return}
  if(ev.target.dataset.pick==='hang'){u.draft.site=+ev.target.value;u.confirmReplace=false;refresh()}
 })
 function escape(){
  if(!u.page){open('settings');return}
  const dest={detail:'album',craft:'detail',guide:'settings',people:'settings',routes:'map',tally:'album'}[u.page]
  if(dest)open(dest);else close()
 }
 function action(name,arg){
  if(!started)return false
  switch(name){
   case 'escape':escape();return true
   case 'settings':if(u.page==='settings')close();else open('settings');return true
   case 'photo':if(film)close();else open('photo');return true
   case 'capture':capture();return true
   case 'map':case 'album':case 'mounts':case 'tea':
    if(u.page===name)close();else open(name);return true
   case 'interact':if(!u.page)interact();return true
   case 'mount':if(!u.page)ride(s.mount?0:d.favorite);return true
   case 'item':if(!u.page){const id=d.quick[arg-1];if(id)use(id);else open('items')}return true
  }
  return false
 }
 function keyDown(e){
  if(!started||e.isComposing||e.metaKey||e.altKey)return false
  if(e.target?.matches?.('input,select,textarea')){
   if(e.code==='Escape'){e.target.blur();escape();return true}
   if(e.code==='Enter'&&e.target.dataset.rename!==undefined){run('rename');return true}
   return false // keep native editing/selection
  }
  const code=e.code
  if(s.receiveLamp){
   stopLamp()
   if(['Escape','Enter','KeyE'].includes(code))return true
  }
  if(e.repeat&&['KeyK','KeyL','Tab','KeyH','KeyT','KeyV','KeyM','KeyP','KeyJ','KeyI','KeyE','KeyF','Enter','Escape','KeyR'].includes(code))return true
  if(!u.page&&(code==='KeyK'||code==='KeyL')){
   if(code==='KeyL'){
    s.sideView=!(s.cinema&&s.sideView);s.cinema=true
   }else{s.cinema=!s.cinema;s.sideView=false}
   note.classList.remove('is-visible')
   refresh();return true
  }
  if(!u.page&&code==='KeyH'){
   if(s.cinema){s.cinema=s.sideView=false;hidden=false}
   else hidden=!hidden
   refresh();return true
  }
  if(!u.page&&code==='KeyT'){open('tea');return true}
  if(!u.page&&code==='KeyI'){open('items');return true}
  if(!u.page&&code==='KeyJ'){open('journey');return true}
  if(!u.page)return false
  if(code==='Escape'){escape();return true}
  if(film){
   if(code==='KeyF'){close();return true}
   if(code==='Enter'||code==='Space'){capture();return true}
   return false
  }
  if(code==='Tab'||(code==='KeyT'&&u.page==='tea')||(code==='KeyM'&&u.page==='map')||(['KeyR','KeyV'].includes(code)&&u.page==='mounts')||(code==='KeyP'&&u.page==='album')||(code==='KeyI'&&u.page==='items')||(code==='KeyJ'&&u.page==='journey')){close();return true}
  if(code==='KeyF'){open('photo');return true}
  if(code==='KeyM'){open('map');return true}
  const keyboard={'Digit1':0,'Digit2':1,'Digit3':2}
  if(code in keyboard&&u.page==='talk'&&u.dialogue==='task'){
   const choices=modal.querySelectorAll('[data-cmd^="solve"]')
   choices[keyboard[code]]?.click();return true
  }
  if(code==='Enter'||code==='KeyE'||code==='Space'){
   const el=modal.querySelector('.lj-ink:not([disabled])')
   if(el&&u.page!=='detail'&&u.page!=='settings'&&u.page!=='craft')el.click()
   return true
  }
  return false
 }
 function advance(){
  const id=s.site||1
  // A map jump may arrive before the next animation frame. Release the
  // opening shot now so it never steals the first interaction at the bridge.
  if(s.receiveLamp&&(id!==1||dist(s.pos,s.receiveLamp.at)>.32))stopLamp()
  if(d.stage===0&&(id!==1||s.distance>29)){d.stage=1;save()}
  const radii=[28,26,69,23,26,19,15,18,22,17,24,31,24,19,54]
  if(s.distance<radii[id-1]){
   if(d.track===id&&!s.auto){d.track=0;d.windGuide=false;save()}
   if(add(d.seen,id)){
    save();toast('卷中添景　·　'+siteName(id))
    if(id===2)grant(13)
   }
   routeStep(id)
  }
  if(!s.flying&&id===9&&!visitedRoof&&s.distance<21){visitedRoof=true;registerRoof()}
  if(s.flying||id!==9)visitedRoof=false
 }
 function interaction(){
  if(d.stage===0)return '接住旧灯'
  if(s.site===6&&s.distance<18){
   if(d.celebration)return '收下一夜灯火'
   if(d.stage===5)return '点亮总灯'
   if(d.stage===2)return '到水边取景'
   if(d.stage===3)return '裁景做灯'
  }
  const i=nearNpc()
  if(i!==-1)return '与'+people[i].name+'交谈'
  if(s.distance<18)return sites[s.site-1][3]+' · 互动'
  return ''
 }
 const proj=new Vector3()
 function project(){
  const id=target(),p=points[id-1]
  if(!d.settings.guidance||!p||!s.camera||dist(p,s.pos)<7){
   marker.hidden=true
   return
  }
  marker.hidden=false
  proj.set(p.x,p.y+2,p.z).project(s.camera)
  let x=proj.x,y=proj.y
  const off=proj.z>1||proj.z< -1||x<-.8||x>.8||y<-.68||y>.72
  if(proj.z>1||proj.z< -1){x=x>0?-1:1;y=-.13}
  x=Math.min(.86,Math.max(-.86,x));y=Math.min(.65,Math.max(-.6,y))
  marker.style.transform='translate3d('+((x+1)*innerWidth/2).toFixed(1)+'px,'+((1-y)*innerHeight/2).toFixed(1)+'px,0) translate(-50%,-100%)'
  const text=(off?(x<-.79?'‹　':x>.79?'›　':y<-.53?'↓　':'↑　'):'')+p.name+'　'+Math.round(dist(p,s.pos))+' m'
  if(marker.textContent!==text)marker.textContent=text
 }
 function syncHud(){
  const id=s.site||1,p=points[id-1]
  const intro=d.stage===0,inter=interaction()
  const inRing=s.pos.x< -352&&s.pos.y>120
  const key=[id,inRing,s.auto,s.weather,Math.floor(s.hour*60),s.mount,s.flying,d.stage,d.celebration,d.settings.guidance,hint(),inter,s.miracle].join()
  if(key===previousUI)return
  previousUI=key
  const h=hint()
  $('place').innerHTML=b('goto map',tree+`<span><strong>${inRing?'回天廊':p.name}</strong><small>${inRing?'云外':p.zone}　·　${weatherNames[s.weather]}　${clock(s.hour)}</small></span>`)
  const frameLink=d.stage===2&&s.site>=6&&s.site<=10
  $('goal').innerHTML=d.settings.guidance&&h?b(frameLink?'frame':d.stage===3?'firstLamp':'goto journey',`<i></i>${label(h)}${frameLink?'<em>水边取景 ›</em>':''}`):''
  $('controls').innerHTML=inter?b('interact',k('E')+inter):''
  const travel=s.flying?'升高':'升空'
  $('quick').innerHTML=(intro?label(k('WASD')+' 移动　拖动环顾'):target()&&dist(s.pos,points[target()-1])>12?label(k('G')+(s.auto?'停止领航':'循迹飞行')+'　'+k('Shift')+'疾行'):label(s.mount?mounts[s.mount-1][0]:k('M')+'地图'))+(s.mount?label(k('Z')+['','盘旋','收波','跃出','双跃','盘云'][s.mount]):'')+label(k('空格')+travel)+(s.flying?label(k('Ctrl')+'下降'):'')+
    b('toggleRide',k('R')+(s.mount?'下骑':'唤骑'))+b('photo',k('F')+'留景')+b('goto journey',k('Tab')+'山河卷')+b('goto settings',k('Esc')+'偏好')
 }
 function update(state){
  if(state&&typeof state==='object')s=state
  if(!started)return
  if(root.hidden||!$('skip').hidden&&!s.receiveLamp)refresh()
  if(s.receiveLamp){
   const cue=s.receiveLamp
   cue.progress=Math.min(1,(s.t-cue.start)/3.45)
   const arm=Math.min(1,Math.max(0,(cue.progress-.04)*2.13))*Math.min(1,(1-cue.progress)*6)
   cue.reach=arm*arm*(3-2*arm)
   if(cue.progress>=.52&&!cue.rang){cue.rang=true;sound('dew')}
   if(cue.progress<1)return
   stopLamp()
   toast('旧灯入卷　·　按住空格升空，向云门飞去')
  }
  const now=performance.now()*.001
  if(film){
   if(!s.stableReflection)photoStability=0
   else photoStability+=Math.max(0,Math.min(.08,now-lastPhoto))
   lastPhoto=now
   const light=$('light')
   if(light){const caption=photoStability>.48?'灯与水影同框　·　可制映水灯':s.stableReflection?'等水静下来…':d.stage===2?'请将灯与水中倒影一同入画':s.view?.name||siteName(s.site)
    if(light.textContent!==caption)light.textContent=caption
   }
   return
  }
  if(u.page)return
  if(!hidden&&!s.cinema)project()
  advance()
  if(now>hudTime){
   hudTime=now+.12
   if(!hidden&&!s.cinema)syncHud()
  }
 }
 function start(){
  if(started)return
  started=true;api.name?.(d.name)
  if(d.gear)api.equip?.(d.gear)
  if(d.guest!==null)api.invite?.(npcs[d.guest].id)
  refresh();update(s)
 }
 return {start,update,reached:advance,action,keyDown,open,toast,state:d,
  get paused(){return !!u.page},get photo(){return film},get hidePlayer(){return !!film?.hidePlayer},
  get lamps(){return d.lamps},get finale(){return !!d.celebration},get villagers(){return d.villagers},
  get settings(){return d.settings}, get target(){return target()},get page(){return u.page},get hidden(){return hidden},
  get stage(){return d.stage}}
}
