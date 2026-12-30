(function(){
'use strict';
const $=id=>document.getElementById(id),world=$('world'),air=$('air'),land=$('land'),fire=$('fire'),g=land.getContext('2d'),h=fire.getContext('2d');
const sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,pi=Math.PI,clamp=(v,l,r)=>min(r,max(l,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
const routes=['回天廊','悬霄宫','抱月门'],sources=['./valley.jpg','./assets/sunset.jpg','./assets/moon.jpg'];
let gl,render,failures=0,level=1,frames=0,spent=0,last=0,raf=0;
let w=1,H=1,D=1,loaded=false,playing=false,view=false,photo=false,end=false,shifting=false,origin=0,progress=0,collected=false,count=0,puzzle,step=0,veil=0;
let aimX=0,aimY=0,touching=false,lx=0,ly=0,blink=0,pan=0,zoom=0,portrait=0;
const s={t:1,zone:0,z:3,cx:0,cy:.1,archYaw:-.1,px:-.07,py:-.18,bank:0,width:.54,yaw:-.38,tilt:.36,clean:false,bridge:true};
const back=[],light=[-.405,.398,-.36],bearing=[-.14,.12,-.04],times=Array.from($('times').children),marks=Array.from($('count').children);
function on(id,f){$(id).addEventListener('click',f)}
function show(id,v){$(id).hidden=!v}
function text(id,v){if($(id).textContent!==v)$(id).textContent=v}
function picture(url){return new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=url})}
let manual=false,rotated=false;
function size(){
 const iw=document.documentElement.clientWidth||window.innerWidth,ih=document.documentElement.clientHeight||window.innerHeight;
 rotated=manual&&ih>iw;
 const style=world.style;
 style.transform=rotated?'translateX('+iw+'px) rotate(90deg)':'';
 style.width=rotated?ih+'px':'';style.height=rotated?iw+'px':'';
 world.classList.toggle('side',rotated);
 show('rotate',ih>iw);text('rotate',rotated?'竖屏':'横屏');
 $('rotate').setAttribute('aria-pressed',String(rotated));
 w=world.clientWidth||320;H=world.clientHeight||540;
 world.classList.toggle('wide',w>H);
 world.classList.toggle('short',w>H&&H<=560);world.classList.toggle('mini',w>H&&w<720);
 world.classList.toggle('narrow',w<=H&&w<=400);world.classList.toggle('tiny',H<=610);
 if(menu)chart.refresh();
 D=min(level>0?1.5:1,window.devicePixelRatio||1,Math.sqrt((level>0?1950000:980000)/(w*H)));
 [air,land,fire].forEach(el=>{el.width=Math.floor(w*D);el.height=Math.floor(H*D)});
 g.setTransform(D,0,0,D,0,0);h.setTransform(D,0,0,D,0,0);
 last=frames=spent=0;
}

const controller=window.LJMotion(),p=controller.p,sites=window.LJValley.sites;
const imgs={},pairs=[['./assets/pano0a.jpg','./assets/pano0b.jpg'],['./assets/pano1a.jpg','./assets/pano1b.jpg'],['./assets/pano2a.jpg','./assets/pano2b.jpg']];
const ids=['crane','rider','long','gate','stone','cloud','lotus','vigil','tiers'],files=['./crane.jpg','./rider.jpg','./assets/long.jpg','./assets/gate.jpg','./assets/vow.jpg','./assets/vapor.jpg','./assets/lotus.jpg','./assets/vigil.jpg','./assets/tiers.png'];
let requestShot=false,current=null,pending=0,zoneRequest=0,free=false,menu=false,dragon=true,cruise=false,notice=0,zoomIndex=0,soar;
let lateral=0,thrust=0,rise=0,fall=0,boost=0,target=-1;
const input={turn:0,strafe:0,throttle:0,rise:0,boost:0,liftBoost:false,pitch:0,dragon:true};
const keys={},pad=$('steer'),stops=[1,1.38,1.9,.78];
const mountButtons=Array.from(document.querySelectorAll('[data-mount]'));
const lesson=window.LJLesson($,controller,()=>{
   release();controller.orbit(false);controller.jump(0,false);locate()
 });
function setZone(i){
 s.zone=i;text('place',routes[i]);times.forEach((v,j)=>v.setAttribute('aria-pressed',String(j===i)));
 $('hour').textContent='';$('hour').appendChild(times[i].firstElementChild.cloneNode(true));
 $('hour').setAttribute('aria-label',times[i].textContent+'，切换时辰');
 if(!render){
   if(!back[i])picture(sources[i]).then(img=>{back[i]=img});return
 }
 const req=++zoneRequest;
 if(current&&current.id===i){pending=0;if(requestShot&&view){requestShot=false;$('shutter').click()}return}
 pending=1;
 Promise.all(pairs[i].map(picture)).then(images=>{
   if(req!==zoneRequest||!render)return;
   if(!images[0]||!images[1])throw Error('全景未就绪');
   render.setZone(i,images);current={id:i,images:images};pending=0;last=0;if(requestShot&&view){requestShot=false;$('shutter').click()}
   if(!loaded)ready()
 }).catch(e=>{console.warn('全景',e.message);flat();if(!loaded)ready()})
}
function choose(m){
 dragon=m>0;input.dragon=dragon;
 if(render)render.setMount(m);
 text('ride',dragon?'换鹤':'换龙');$('ride').setAttribute('aria-label',dragon?'换乘裁云鹤':'换乘青螭');
 mountButtons.forEach(b=>b.setAttribute('aria-pressed',String(+b.getAttribute('data-mount')===m)))
}
function reduce(){
 if(level===0)return;
 level=0;
 if(render)render.release();
 render=null;size();attach()
}
function flat(){
 zoneRequest++;pending=0;
 if(render&&!gl.isContextLost())render.release();
 if(!soar)picture('./assets/soar.png').then(img=>{soar=img});
 render=null;level=0;air.hidden=true;world.setAttribute('data-engine','canvas');size();
 if(free){if(view)finder(false);journey(false)}
 show('mounts',false);show('start',false);show('tip',true);show('zoom',false);
 $('classic').className='gold';setZone(s.zone);
 if(!back[0])picture(sources[0]).then(img=>{back[0]=img})
}
function attach(){
 try{
   if(!gl||ids.some(k=>!imgs[k]))return flat();
   render=window.LJFlight(gl,imgs,!level);choose(+dragon);
   if(current)render.setZone(current.id,current.images);
   if(!current||current.id!==s.zone)setZone(s.zone);
   air.hidden=false;world.setAttribute('data-engine','webgl');
   show('mounts',true);show('start',true);show('tip',false);show('zoom',true);$('classic').className='';
 }catch(e){console.warn('3D',e.message);flat()}
}
air.addEventListener('webglcontextlost',e=>{e.preventDefault();failures++;flat();if(loaded)once()});
air.addEventListener('webglcontextrestored',()=>{if(failures===1&&loaded){attach()}});
const dust=[];
let seed=57291;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
for(let i=0;i<52;i++)dust.push([rand(),rand(),rand(),rand()]);
// Small, reusable mist field with a contoured upper edge. Generated once.
function cloud(){
 const c=document.createElement('canvas');c.width=384;c.height=160;
 const f=c.getContext('2d');
 for(let j=0;j<78;j++){
  let x=rand()*290+47,p=(x-192)/144,r=12+22*rand()+(1-p*p)*12,y=95-(1-p*p)*rand()*46;
  const q=f.createRadialGradient(x,y,0,x,y,r);
  q.addColorStop(0,'rgba(255,253,250,.43)');q.addColorStop(.45,'rgba(245,248,255,.26)');q.addColorStop(1,'rgba(222,233,253,0)');
  f.fillStyle=q;f.fillRect(x-r,y-r,2*r,2*r)
 }
 return c
}
const mist=cloud();
function sky(){
 const img=back[s.zone]||back[0];let dim=max(w,H)*(1.09+.04*progress+.08*zoom);
 if(img){
   let x=(w-dim)*(.5+s.px*.08+.02*sin(s.t*.07)+pan*.4),y=(H-dim)*(.5-.21*s.py);
   if(s.zone===2)y=H>1.2*w?-.008*H:-.013*H;
   g.drawImage(img,x,y,dim,dim)
 }else {g.fillStyle='#34516c';g.fillRect(0,0,w,H)}
}
function softer(){
 // Fallback keeps the same touch targets and location changes.
 if(s.bridge&&s.z>.3){
   g.save();g.translate(w*.5,H*.55);const R=.62*w*startZ()/s.z;
   if(R<w*1.6){
    g.strokeStyle=s.zone===2?'#485875':'#c5b49d';g.lineWidth=R*.095;g.beginPath();g.arc(0,0,R,pi,pi*2);g.stroke();
    g.strokeStyle='#f5d9ab';g.lineWidth=R*.011;g.beginPath();g.arc(0,0,R*1.044,pi,pi*2);g.stroke();
    for(let a=-1.43;a<1.44;a+=.11){g.save();g.rotate(a);g.fillStyle='#d9c7aa';g.fillRect(-.017*R,-1.078*R,.034*R,.043*R);g.fillStyle='#4b4041';g.fillRect(-.026*R,-1.08*R,.052*R,.009*R);g.restore()}
   }
   g.restore()
 }
 if(s.clean)return;
 const u=s.width*.5*min(w,H*1.16);
 g.save();g.translate((1+s.px)*w*.5,(1-s.py)*H*.5);g.rotate(-s.bank);
 if(soar){g.drawImage(soar,-u,-u*.68,2*u,u*1.36)}
 else for(let k=-1;k<=1;k+=2){
  g.save();g.scale(u*k,u);g.fillStyle='#f3f1e6';g.beginPath();g.moveTo(0,-.18);g.quadraticCurveTo(.42,-.34,1,-.02-.16*sin(s.t*2.7));g.quadraticCurveTo(.46,-.11,.035,.21);g.lineTo(0,.36);g.fill();g.restore()
 }
 g.restore()
}
function lamp(x,y,r,hot){
 h.save();h.translate(x,y);
 const m=h.createRadialGradient(0,0,0,0,0,3.2*r);
 m.addColorStop(0,'rgba(255,250,157,.94)');m.addColorStop(.29,'rgba(255,172,57,.68)');m.addColorStop(1,'rgba(255,173,72,0)');
 h.fillStyle=m;h.fillRect(-3.2*r,-3.2*r,r*6.4,r*6.4);
 h.rotate(.115*sin(2.5*s.t));h.scale(r,r);
 if(hot){
   h.strokeStyle='#ffeca5';h.lineWidth=.044;h.beginPath();h.arc(0,0,1.7+.08*sin(s.t*4),0,pi*2);h.stroke()
 }
 h.fillStyle='#b33c1a';h.fillRect(-.53,-1.02,1.06,2.04);
 h.strokeStyle='#ffce72';h.lineWidth=.065;h.beginPath();h.moveTo(0,-1.49);h.lineTo(0,1.68);h.stroke();
 h.fillStyle='#ffc04b';h.beginPath();h.ellipse(0,0,.81,.94,0,0,2*pi);h.fill();
 h.fillStyle='#fffaaf';h.beginPath();h.ellipse(0,-.03,.47,.91,0,0,2*pi);h.fill();
 h.fillStyle='#fffdeb';h.fillRect(-.14,-.63,.28,1.1);h.restore();
}
function haze(){
 h.clearRect(0,0,w,H);
 let t=s.t,night=s.zone===2;
 if(!render){
  for(let j=0;j<6;j++){
   let v=(t*(playing?.034:.012)+j*.313)%1,m=min(H,w*1.42),r=(.6+v*.7)*m;
   h.globalAlpha=(night?.095:.28)*sin(pi*v);
   h.drawImage(mist,(j%2===0?w*(.11-.28*v):w*(.89+.33*v))-.5*r,H*(.423+.04*sin(j*78)+.18*v)-r*.14,r,r*.34)
  }
 }
 h.globalAlpha=1;
 if(s.clean||free)return;
 if(level||night){
  h.fillStyle=night?'#ffcd88':'#fff7cb';
  for(let j=0;j<(level?46:15);j++){
   const p=dust[j],q=(t*(playing?.11:.033)+p[1])%1;
   let x=w*(.5+(p[0]-.5)*(.4+q*1.35)),y=H*(.44+(p[2]-.43)*q);
   h.globalAlpha=sin(q*pi)*(.24+p[3]*.57);
   h.beginPath();h.arc(x,y,(.6+1.4*p[3])*q+.23,0,pi*2);h.fill()
  }
  h.globalAlpha=1
 }
 if(playing&&!view&&!end&&!collected&&!shifting){
   const r=min(24,min(w,H)*(.024+.026*progress));
   lamp((1+lx)*w/2,(1-ly)*H/2,r,true)
 }
 if(blink>0&&!view){
   const u=1-blink;
   for(let j=0;j<24;j++){let p=dust[j],a=j*pi*.776,r=(12+p[0]*86)*u;
    h.globalAlpha=blink;h.fillStyle='#ffdc81';h.beginPath();h.arc((1+lx)*w/2+r*cos(a),(1-ly)*H/2+r*sin(a)-u*u*57,1.2+p[3]*1.7,0,2*pi);h.fill()
   }
   h.globalAlpha=1
 }
}
function startZ(){return Math.max(1.67*H/w,1.34)/(.66*min(1,1.15*H/w))}
function routePose(dt){
 let k=1-Math.exp(-dt*7),t=s.t,b=s.zone;
 let q=playing?progress:0,approach=smooth((q-.39)/.61),home=!playing&&!view;
 s.z=mix(startZ(),-.44,approach);
 s.bridge=b!==1;
 s.cx=clamp(.19*s.px+.052*sin(t*.23)+pan*.26,-.46,.46);
 s.cy=.118+.09*s.py+.016*sin(t*.42);
 s.archYaw=bearing[b]+.036*sin(t*.28);
 s.width=home?(w>H?.44:.525):playing?.395:.465;
 s.tilt=home?.32:.43+.083*sin(t*1.3);
 s.yaw=mix(s.yaw,home?-.62+.13*sin(t*.43):-.135+.088*sin(t*.61)+pan*.7,k);
 let xx=home?-.056+.056*sin(.64*t):aimX;
 let yy=home?(w>H?.014:-.109):(view?-.16:aimY-.255);
 s.bank=mix(s.bank,clamp((s.px-xx)*1.3,-.44,.44),k);
 s.px=mix(s.px,xx,k);s.py=mix(s.py,yy+.018*sin(t*3.08-1.4),k);
}

function toast(message,seconds){
 text('guide',message);notice=s.t+(seconds||1.32)
}
function locate(){
 const x=p.x,y=p.y,z=p.z;
 let best=Infinity,id=0;
 sites.forEach((q,i)=>{
   const d=Math.hypot(x-q[2],y-q[3],z-q[4]);
   if(d<best){best=d;id=i}
 });
 // The viewing terrace sits well above the bridge. Stay on the bridge label
 // while flying through the opening, even when its entrance is farther away.
 if(y<1.03&&abs(z)<.78&&abs(x)<1.04)id=0;
 const name=sites[id][0];
 text('where',name);
 $('map').setAttribute('aria-label','打开山河图，附近是'+name);
 if(target<0)return;
 const q=sites[target],dx=q[2]-x,dz=q[4]-z,dy=q[3]-y,d=Math.hypot(dx,dy,dz);
 if(d<.11){target=-1;show('way',false);toast('已到达 · '+q[0],2.4);return}
 const a=Math.atan2(dx,-dz)-p.heading;
 $('way').firstElementChild.style.transform='rotate('+a+'rad)';
 $('way').querySelector('span').textContent=q[0]+'  '+Math.round(d*307)+' 米'+(abs(dy)>max(.09,d*.18)?(dy>0?' · 升高':' · 下降'):'')
}
function pose(dt){
 if(!free)routePose(dt);
 p.t=s.t;p.clean=s.clean;
 controller.pose({home:!free&&!playing&&!end,route:!free&&(playing||end),view:view,dragon:dragon,progress:progress,px:s.px,py:s.py,zone:s.zone,bank:s.bank},w/H,dt);
}
function update(dt){
 s.t+=dt;updateOrbit(dt);blink=max(0,blink-dt*1.25);
 if(free){
   p.t=s.t;
   if(view||menu)return;
   const key=k=>keys[k]?1:0;
   input.turn=key('KeyD')-key('KeyA');
   input.strafe=lateral+key('ArrowRight')-key('ArrowLeft');
   input.throttle=clamp(thrust+key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')+(cruise?.88:0),-1,1);
   input.liftBoost=!!(keys.ShiftLeft||keys.ShiftRight);
   input.boost=input.liftBoost?1:boost;
   input.rise=clamp(rise-fall+key('KeyE')+key('Space')-key('KeyQ'),-1,1);input.pitch=0;
   controller.fly(dt,input,block);lesson.tick(dt,input);
   locate();if(s.t>notice)text('guide','');
   return
 }
 if(!playing||view||end)return;
 if(shifting){
   veil+=dt;const a=sin(min(1,veil/1.3)*pi);
   $('veil').style.opacity=String(min(1,a*1.1));
   if(veil>.65&&progress>0){
     if(count===3){finish();return}
     setZone((origin+count)%3);progress=0;aimX=aimY=0;collected=false;
   }
   if(veil>1.3){shifting=false;veil=0;$('veil').style.opacity='0'}
   return;
 }
 progress=min(collected?1:.53,progress+dt*.122);
 lx=light[s.zone]+.044*sin(s.t*1.32);
 ly=mix(.127,-.25,smooth(progress/.54))+.038*sin(s.t*1.86);
 if(!collected){
   const dx=lx-s.px,dy=ly-s.py;
   if(progress>.22&&Math.hypot(dx,dy*min(1.4,H/w))<.232){
     collected=true;blink=1;marks[count++].className='on';
     text('guide','接住第'+['','一','二','三'][count]+'盏灯');
   }else text('guide',progress<.38?'滑动靠近天灯':abs(dx)>.16?(dx<0?'向左滑动':'向右滑动'):abs(dy)>.12?(dy>0?'向上滑动':'向下滑动'):'靠近天灯')
 }else if(blink<=0)text('guide','');
 if(progress>=1){shifting=true;veil=0}
}

function once(){
 if(render&&current){render.draw(p,air.width,air.height)}
 else{sky();softer()}
 haze();if(free&&!view&&!menu&&lesson.active())lesson.marker(w,H);
}
function tick(now){
 raf=0;if(document.hidden||photo||!loaded)return;
 const delta=last?now-last:0;
 if(delta<(level?31:39)&&last){plan();return}
 last=now;
 if(delta<220&&delta>0&&render&&!end&&!pending){
   frames++;spent+=delta;
   if(frames>=45){
    if(spent/frames>(level?53:79)){if(level)reduce();else if(!free&&!view)flat()}
    frames=spent=0
   }
 }
 let dt=min(.072,delta*.001);
 update(dt);pose(dt);once();plan()
}
function plan(){if(!raf&&!document.hidden&&loaded&&!photo)raf=requestAnimationFrame(tick)}

function stopCruise(){
 cruise=false;text('cruise','巡航');$('cruise').setAttribute('aria-pressed','false')
}
function block(msg){stopCruise();toast(msg,.86)}
function release(){
 for(const k in keys)delete keys[k];
 rise=fall=0;touching=false;stopCruise();resetStick();resetOrbit();
 for(const f of cancels)f();fingers.clear();
 $('up').className=$('down').className=''
}
function pause(){cancelAnimationFrame(raf);raf=0;last=0;release()}
function toggleCruise(){
 if(cruise)return stopCruise();
 cruise=true;text('cruise','悬停');$('cruise').setAttribute('aria-pressed','true')
}
function routesUI(){
 const go=free||playing;
 world.classList.toggle('playing',go);world.classList.toggle('roaming',free);
 show('run',go);show('brand',!go);show('hint',go);show('landing',!go);
 show('pilot',free);show('map',free);show('count',playing);show('place',playing);
 show('hour',free);show('ride',free);show('ending',false);show('dest',false)
}
function journey(go,roam,teach){
 release();controller.orbit(false);
 progress=0;end=shifting=collected=menu=false;veil=count=blink=0;aimX=aimY=pan=zoom=0;
 target=-1;show('way',false);world.classList.remove('mapping');free=!!roam&&!!render;playing=go&&!free;
 const learning=lesson.begin(free,teach);notice=0;text('guide','');
 marks.forEach(m=>m.className='');$('veil').style.opacity='0';routesUI();
 if(go){
  origin=s.zone;
  if(free){
    controller.jump(0,false);locate();
    if(!learning)toast(w>820&&!rotated?'W 前飞，M 打开山河图':'推杆移动，按住空白处再推可转向',2.4);
  }else{controller.reset();text('guide','滑动靠近天灯')}
 }else{controller.jump(0,true);setZone(origin)}
}
on('learn',()=>journey(true,true,true));on('start',()=>journey(true,true));on('classic',()=>journey(true,false));
on('home',()=>journey(false));on('replay',()=>journey(false));on('cruise',toggleCruise);
on('ride',()=>{choose(+!dragon);toast(dragon?'已换乘青螭':'已换乘裁云鹤')});
on('hour',()=>setZone((s.zone+1)%3));
times.forEach((b,j)=>b.addEventListener('click',()=>{if(!playing&&!free)setZone(j)}));
mountButtons.forEach(b=>b.addEventListener('click',()=>choose(+b.getAttribute('data-mount'))));
const chart=window.LJChart($,p,sites,(id,lead)=>{
 destinations(false);lesson.selected(id,lead);target=lead?id:-1;show('way',lead);
 if(!lead){
   controller.orbit(false);controller.jump(id,false);locate();toast(sites[id][1],2.8)
 }else{
   locate();if(target>=0)toast('让箭头朝上，沿途避开山石',2.4)
 }
});
function destinations(go){
 if(go)text('guide','');
 menu=go;release();show('dest',go);world.classList.toggle('mapping',go);
 if(go)chart.show(lesson.choosing())
}
on('way',()=>{target=-1;show('way',false)});
on('map',()=>destinations(true));on('close',()=>destinations(false));
$('dest').addEventListener('click',e=>{if(e.target===$('dest'))destinations(false)});
function finish(){
 end=true;playing=false;shifting=false;progress=0;aimX=aimY=0;setZone(2);$('veil').style.opacity='0';
 puzzle=puzzleState(2);show('riddle',true);show('reward',false);show('ending',true);show('hint',false);text('verse','双镜引月');
 turnMirror()
}
const mirrors=Array.from(document.querySelectorAll('.pair button'));
function turnMirror(){mirrors.forEach((b,j)=>{b.firstElementChild.style.transform='rotate('+90*puzzle.angle[j]+'deg)';b.setAttribute('aria-label',(j?'右':'左')+'镜朝'+['上','右','下','左'][puzzle.angle[j]])})}
mirrors.forEach((b,j)=>b.addEventListener('click',()=>{
 if(!puzzle||puzzle.complete)return;
 const done=solve(puzzle,j);turnMirror();
 if(done){
  show('riddle',false);show('reward',true);text('verse','月归照川');
 }
}));

let afterLesson=false;
function finder(go){
 if(!loaded||shifting||photo)return;
 requestShot=false;view=go;s.clean=false;release();controller.orbit(go);zoomIndex=0;text('zoom','1×');
 show('frame',go);world.classList.toggle('camera',go);text('clean','纯风景');pan=zoom=0;aimX=aimY=0;
 if(go)portrait=s.zone;
 else{
   setZone(portrait);
   if(afterLesson&&free)toast('打开山河图，去照川城看灯火',4.8);
   afterLesson=false
 }
}
on('photo',()=>finder(true));on('keep',()=>finder(true));on('back',()=>finder(false));
on('switch',()=>setZone((s.zone+1)%3));
on('clean',()=>{s.clean=!s.clean;text('clean',s.clean?'带坐骑':'纯风景')});
function focus(direction){zoomIndex=(zoomIndex+direction+stops.length)%stops.length;p.zoom=stops[zoomIndex];text('zoom',p.zoom+'×')}
on('zoom',()=>focus(1));
on('shutter',()=>{
 if(pending){requestShot=true;return}pose(0);const c=document.createElement('canvas');c.width=land.width;c.height=land.height;
 const q=c.getContext('2d');
 once();q.drawImage(render?air:land,0,0);q.drawImage(fire,0,0);
 try{$('picture').src=c.toDataURL('image/jpeg',.951)}catch(e){return}
 const firstPhoto=lesson.captured();if(firstPhoto)afterLesson=true;
 photo=true;pause();show('shot',true);
 text('info',firstPhoto?'初游完成 · 云海留影':(free?$('where').textContent:routes[s.zone])+' · 留影')
});
on('again',()=>{photo=false;show('shot',false);$('picture').removeAttribute('src');plan()});
on('save',()=>{
 if(!photo)return;
 // Keep the JPEG in the browser and start the download on the user gesture.
 const link=document.createElement('a');
 const manual=window.matchMedia('(pointer:coarse)').matches?'长按图片保存':'右键另存图片';
 if(!('download' in link)){text('info',manual);return}
 link.download='lingjie-'+Date.now()+'.jpg';
 link.href=$('picture').src;
 document.body.appendChild(link);
 try{link.click();text('info','也可'+manual)}
 catch(e){text('info',manual)}
 finally{link.remove()}
});
world.addEventListener(window.PointerEvent?'pointerdown':'touchstart',e=>{
 if(e.pointerType!=='mouse')lesson.device(true)
},true);
const fingers=new Map(),cancels=[];
function bind(el,down,move,up){
 let id=null;cancels.push(()=>{id=null});
 function start(n,x,y,force){
  if(id!==null||!loaded)return;id=n;down(x,y,force)
 }
 function end(n){if(id===n){id=null;up()}}
 if(window.PointerEvent){
  el.addEventListener('pointerdown',e=>{
   if(id!==null)return;start(e.pointerId,e.clientX,e.clientY,e.pressure);
   if(id!==null&&el.setPointerCapture)el.setPointerCapture(id)
  });
  el.addEventListener('pointermove',e=>{if(id===e.pointerId)move(e.clientX,e.clientY,e.pressure)});
  ['pointerup','pointercancel','lostpointercapture'].forEach(k=>el.addEventListener(k,e=>end(e.pointerId)))
 }else{
  el.addEventListener('touchstart',e=>{let t=e.changedTouches[0];start(t.identifier,t.clientX,t.clientY,t.force)});
  el.addEventListener('touchmove',e=>{for(let i=0;i<e.changedTouches.length;i++){let t=e.changedTouches[i];if(id===t.identifier)move(t.clientX,t.clientY,t.force)}});
  ['touchend','touchcancel'].forEach(k=>el.addEventListener(k,e=>{for(let i=0;i<e.changedTouches.length;i++)end(e.changedTouches[i].identifier)}))
 }
}
function resetStick(){
 lateral=thrust=boost=0;
 $('ring').classList.remove('fast');$('stick').style.transform='none'
}
function joystick(x,y,pressure){
 const ring=$('ring'),b=ring.getBoundingClientRect(),dx=x-b.left-b.width/2,dy=y-b.top-b.height/2;
 const a=rotated?dy:dx,c=rotated?-dx:dy,r=Math.hypot(a,c);
 if(r<=4){resetStick();return}
 const force=Number.isFinite(pressure)?clamp(pressure,0,1):0;
 // A non-sensitive pointer can report 0.5 for every pressed frame.
 const amount=clamp((r-4)/26,0,1);
 const firm=smooth((force-.55)/.35),outer=smooth((r-33)/18);
 boost=1-(1-firm)*(1-outer);
 lateral=amount*a/r;thrust=-amount*c/r;
 if(cruise)stopCruise();
 const travel=min(33,r)/r;
 ring.classList.toggle('fast',boost>.08);
 $('stick').style.transform='translate('+a*travel+'px,'+c*travel+'px)'
}
bind($('pad'),joystick,joystick,resetStick);
bind($('up'),()=>{rise=1;$('up').className='held'},()=>{},()=>{rise=0;$('up').className=''});
bind($('down'),()=>{fall=1;$('down').className='held'},()=>{},()=>{fall=0;$('down').className=''});
let oldX=0,oldY=0;
function drag(x,y){
 if(view||free){
   let u=clamp((x-oldX)*3.24/min(790,w),-.99,.99),v=clamp((oldY-y)*2.38/H,-.65,.65);
   if(render)controller.look(u,v,view);
   else {pan=clamp(pan+u,-1,1);zoom=clamp(zoom+v,0,1)}
 }else if(playing){
   aimX=clamp((x/w-.5)*2,-.58,.58);aimY=clamp((.5-y/H)*2+.25,-.22,.42)
 }
 oldX=x;oldY=y
}
// A short drag sets the exact angle. A still press turns the same surface
// into a rate joystick until this finger lifts or a pinch takes over.
const orbit={armed:false,active:false,time:0,x:0,y:0,u:0,v:0};
function resetOrbit(){
 orbit.active=orbit.armed=false;orbit.u=orbit.v=0;orbit.time=0;
 show('orbitPad',false);$('orbitStick').style.transform='none'
}
function pointOrbit(x,y){
 const dx=x-orbit.x,dy=y-orbit.y,r=Math.hypot(dx,dy),u=1/max(1,r);
 const speed=smooth((r-5)/36);
 orbit.u=dx*u*speed;orbit.v=-dy*u*speed;
 const travel=min(34,r)*u;
 $('orbitStick').style.transform='translate('+dx*travel+'px,'+dy*travel+'px)'
}
function updateOrbit(dt){
 if(!orbit.armed||fingers.size!==1||menu||photo||!render||(!view&&!free))return;
 orbit.time+=dt;
 if(!orbit.active){
   if(orbit.time<.30)return;
   orbit.active=true;
   $('orbitPad').style.left=(orbit.x-53)+'px';$('orbitPad').style.top=(orbit.y-53)+'px';
   show('orbitPad',true);
   const pt=fingers.values().next().value;pointOrbit(pt[0],pt[1])
 }
 if(orbit.u||orbit.v)controller.look(orbit.u*dt*1.94,orbit.v*dt*1.32,view)
}
let baseLength=0,baseZoom=1;
function span(){
 const a=Array.from(fingers.values());
 return max(1,Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]))
}
function magnify(z){
 p.zoom=clamp(z,.72,1.9);text('zoom',Math.round(p.zoom*100)/100+'×')
}
function contact(n,id,a,b){
 if(!loaded||menu||photo||end&&!view)return;
 const x=rotated?b:a,y=rotated?H-a:b;
 if(n===2){
   if(!fingers.delete(id))return;
   resetOrbit();
   if(fingers.size===1){const pt=fingers.values().next().value;oldX=pt[0];oldY=pt[1]}
   return
 }
 if(n===1&&!fingers.has(id)||n===0&&fingers.size>=2)return;
 fingers.set(id,[x,y]);
 if(fingers.size===2){
   if(n===0){resetOrbit();baseLength=span();baseZoom=p.zoom}
   else if(render&&(free||view))magnify(baseZoom*span()/baseLength);
   return
 }
 if(n===0){
   oldX=x;oldY=y;
   if(render&&(view||free)){
     orbit.x=x;orbit.y=y;orbit.time=0;orbit.armed=true;return
   }
 }
 if(orbit.active){pointOrbit(x,y);return}
 if(orbit.armed){
   if(Math.hypot(x-orbit.x,y-orbit.y)<5)return;
   orbit.armed=false
 }
 drag(x,y)
}
if(window.PointerEvent){
 pad.addEventListener('pointerdown',e=>{contact(0,e.pointerId,e.clientX,e.clientY);if(pad.setPointerCapture)pad.setPointerCapture(e.pointerId)});
 pad.addEventListener('pointermove',e=>contact(1,e.pointerId,e.clientX,e.clientY));
 ['pointercancel','pointerup','lostpointercapture'].forEach(k=>pad.addEventListener(k,e=>contact(2,e.pointerId,0,0)))
}else{
 ['touchstart','touchmove','touchend','touchcancel'].forEach((k,i)=>pad.addEventListener(k,e=>{
   for(let j=0;j<e.changedTouches.length;j++){
     const t=e.changedTouches[j];contact(min(2,i),t.identifier,t.clientX,t.clientY)
   }
 }))
}
pad.addEventListener('wheel',e=>{
 if((free||view)&&!photo&&render&&abs(e.deltaY)>1){
   e.preventDefault();magnify(p.zoom*Math.exp(-clamp(e.deltaY,-150,150)*.0016))
 }
},{passive:false});
window.addEventListener('keydown',e=>{
 if(!loaded||e.altKey||e.ctrlKey||e.metaKey)return;
 const k=e.code;lesson.device(false);
 if(k==='Escape'&&!e.repeat){if(photo)$('again').click();else if(menu)destinations(false);else if(view)finder(false);else if(playing||free||end)journey(false);return}
 if(photo||menu||end)return;
 if(k==='KeyC'&&!e.repeat){finder(!view);return}
 if(view){if(k==='KeyH'&&!e.repeat)$('clean').click();return}
 if(!free)return;
 if(k==='KeyR'&&!e.repeat)$('ride').click();
 if(k==='KeyM'&&!e.repeat)destinations(true);
 if(k==='KeyT'&&!e.repeat)$('hour').click();
 if(k==='KeyW'||k==='KeyS'||k==='ArrowUp'||k==='ArrowDown'||k==='ArrowLeft'||k==='ArrowRight')stopCruise();
 if(k==='Space'||k.indexOf('Arrow')===0)e.preventDefault();
 keys[k]=true
});
window.addEventListener('keyup',e=>{keys[e.code]=false});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else plan()});
function layout(){release();size();if(loaded&&!photo){pose(0);once()}}
on('rotate',()=>{manual=!manual;layout()});
window.addEventListener('resize',layout);
window.addEventListener('pagehide',pause);window.addEventListener('pageshow',plan);
function ready(){
 loaded=true;show('loader',false);show('landing',true);pose(1);once();plan()
}
size();show('photo',true);$('photo').disabled=true;
try{gl=air.getContext('webgl',{alpha:false,premultipliedAlpha:false,antialias:true,preserveDrawingBuffer:false})}catch(e){}
if(gl&&gl.getParameter(gl.MAX_TEXTURE_SIZE)<2048){level=0;size()}
if(!gl){
 Promise.all([picture(sources[0]),picture('./assets/soar.png')]).then(a=>{back[0]=a[0];soar=a[1];flat();ready();$('photo').disabled=false})
}else{
 Promise.all(files.map(picture)).then(a=>{
   ids.forEach((k,i)=>{imgs[k]=a[i]});
   attach();if(!render&&!loaded)ready();$('photo').disabled=false
 })
}
})();
