// Acoustic anchors in metres, shared with the book gallery, bridge and
// waterfalls. Smooth shoulders avoid abrupt changes at district boundaries.
const {abs,max,min,hypot,sin,exp,PI}=Math
const clamp=x=>min(1,max(0,x))
function fade(distance,inside,outside){
 const t=clamp((distance-inside)/(outside-inside))
 return 1-t*t*(3-2*t)
}
function space(s){
 const {x,y,z}=s.pos
 const box=(cx,cy,cz,w,h,d,blur)=>fade(max(abs(x-cx)-w,abs(y-cy)-h,abs(z-cz)-d),0,blur)
 const library=box(0,654.5,-616,19,4.4,7.8,6)
 const hall=box(0,657,-464,8,15,5,11)*.62
 const stage=box(52,5,22,7.5,3.4,5,4)
 const cabin=box(1318,55.5,-52,8,3.2,2,5)
 const shelter=max(library,hall,stage*.8,cabin)
 const terrace=fade(hypot(x+518.98,y-421.62,z+242.67),8,39)
 const eaves=max(terrace,fade(hypot(max(0,abs(x)-18),y-654,z+604),5,53))
 // Each curtain starts at y=632.4 and bends out towards the ravine floor.
 // Low rushing sound travels around the gate before the spray is visible.
 const u=clamp((632.4-y)/636),dz=-454.54+53.54*Math.sqrt(u)-z
 const d=hypot(abs(x)-18-3*u,y-632.4+636*u,dz)
 const falls=fade(d,12,218),spray=fade(d,9,99)
 const river=fade(abs(z),8,66)*fade(abs(x),135,233)*fade(y,1,54)
 const pond=fade(hypot(x-1340,y-1,z-21),6,51)
 const creek=fade(hypot(x-1181,y-1,z-7),5,63)
 const water=max(river,pond*.83,creek*.67)
 const wet=clamp(s.wetness??(s.weather===3?1:0))
 const bridge=abs(x)<4.25&&abs(z)<18.2&&abs(y-9+7*(z/18)**2)<.6
 const wood=box(0,650,-614.5,24,.7,15.5,.15)||box(87,617,-499.5,19,.7,13.5,.15)
  ||box(52,2,22,8,.7,7,.15)||box(1318,53,-54,13,.7,12,.15)
 return {shelter,eaves,terrace,falls,spray,water,wet,material:bridge?'bridge':wood?'wood':'stone'}
}

// Reuse short procedurally generated samples, avoiding filters or worklets
// per step. Heel, sole and splash have independent decay times.
function samples(ctx){
 const bank={}
 for(const [material,low,mid,high,decay] of [
  ['wood',146,311,712,.054],['bridge',207,463,1059,.078],
  ['stone',239,816,1943,.027],['wet',426,1327,2330,.037]
 ]){
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.36),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  let brush=0,grain=0
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate,x=t*2*PI,noise=Math.random()*2-1
   brush+=.13*(noise-brush)
   grain+=.46*(noise-grain)
   const thud=(.46*sin(x*low)+.21*sin(x*mid)+.11*sin(x*high))*exp(-t/decay)
   const scuff=brush*(exp(-t/.022)+.56*exp(-abs(t-.037)/.019))
   const heel=(grain-brush)*exp(-t/.017)
   let value=material==='stone'?thud*.53+scuff*.85+heel*.68:thud+scuff*.55+heel*.31
   if(material==='wet'){
    const splash=max(0,t-.024)
    value=(grain-brush)*.69*exp(-t/.058)+brush*exp(-abs(t-.045)/.043)
     +.14*sin(2*PI*splash*(780+1800*splash))*exp(-splash/.025)
   }
   data[i]=value*min(1,t/.0017)
  }
  bank[material]=buffer
 }
 return bank
}

// Trigger at the transition into a planted pose, after travel has passed
// through the collision controller. Turning, tapping a wall and restoring
// a save cannot advance a stride. A landing can sound without horizontal travel.
function contactClock(){
 let planted=0,metres=0,elapsed=10,previousY=0,x,z,wasAir=false
 return (s,gait,landed)=>{
  if(!(s.dt>0))return null
  const feet=gait?.feet,mask=(feet?.[0]?.planted?1:0)|(feet?.[1]?.planted?2:0)
  const touch=mask&~planted,travel=hypot(s.gaitVx||0,s.gaitVz||0)*s.dt
  const moved=hypot(s.pos.x-x,s.pos.z-z)
  const warped=x===undefined||moved>max(.8,travel+.32)
  const landing=!warped&&s.onFoot&&(landed||wasAir&&previousY< -1.2)
  const impact=clamp(abs(previousY)/10)
  x=s.pos.x;z=s.pos.z;previousY=s.vy||0;planted=mask;elapsed+=s.dt
  wasAir=!s.onFoot&&!s.mount&&!s.boat
  if(warped||!s.onFoot||s.mount||s.boat||s.flying||s.prop===14){
   metres=0;return null
  }
  if(landing){metres=0;elapsed=0;return {weight:1.17+.66*impact,pan:0}}
  if(travel<.1*s.dt||moved<.001){metres=0;return null}
  metres+=min(moved,travel)
  const speed=travel/s.dt
  if(elapsed<.145||metres<.09)return null
  if(feet?!touch:metres<.49+.19*speed)return null
  elapsed=metres=0
  return {weight:.67+.52*clamp(speed/6.8),pan:touch&1?-.13:.13}
 }
}

function ambience(ctx){
 const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
 const a=buffer.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 return buffer
}
function closeContext(c){
 if(c&&c.state!=='closed'&&c.close)c.close().catch(()=>{})
}

export function makeAudio(){
 let ctx,master,ambient,wind,water,rapids,music,fx,steps,weatherFilter,echo,echoTone,chimePan,chimes,drums
 // The title owns at most one silent suspended context. There are no
 // sources or connections to the output until a real start gesture.
 let prepared=null
 function prepare(){
  if(ctx||prepared||typeof AudioContext==='undefined')return
  let pending
  try{
   pending=new AudioContext()
   if(pending.state==='running')pending.suspend().catch(()=>{})
   prepared={type:AudioContext,context:pending,steps:samples(pending),
     beds:[ambience(pending),ambience(pending),ambience(pending)]}
  }catch{
   // Some hosts require a user gesture even to construct the context.
   // Keep normal on-demand startup available there.
   closeContext(pending)
  }
 }
 function dispose(){
  closeContext(prepared?.context);prepared=null
  closeContext(ctx);ctx=null
 }
 let next=0,step=0,nextBell=0,nearEaves=false,landed=false,nextDrum=0
 const contact=contactClock(),lastTarget=new WeakMap()
 const melody=[62,69,74,76,78,76,74,69,64,69,71,78,81,78,74,71,69,66,64,62]
 function note(n,delay,length,gain,type='sine',dest=fx,attack=.18){
  if(!ctx)return
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),v=ctx.createGain()
  o.type=type;o.frequency.setValueAtTime(440*2**((n-69)/12),t)
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(gain,t+min(attack,length*.12));v.gain.exponentialRampToValueAtTime(.00001,t+length)
  o.connect(v);v.connect(dest);o.start(t);o.stop(t+length+.02)
  o.onended=()=>{o.disconnect();v.disconnect()}
 }
 function gain(to,level=0){
  const g=ctx.createGain();g.gain.value=level;g.connect(to);return g
 }
 function bed(f,q,buffer){
  const src=ctx.createBufferSource(),flt=ctx.createBiquadFilter(),vol=gain(weatherFilter)
  src.buffer=buffer??ambience(ctx);src.loop=true;flt.type='bandpass';flt.frequency.value=f;flt.Q.value=q
  src.connect(flt);flt.connect(vol);src.start()
  return {flt,vol}
 }
 function sole(material,weight,pan){
  const src=ctx.createBufferSource(),p=ctx.createStereoPanner(),v=gain(fx,weight)
  src.buffer=steps[material];src.playbackRate.value=.976+Math.random()*.051+pan*.11
  p.pan.value=pan;src.connect(p);p.connect(v);src.start()
  src.onended=()=>{src.disconnect();p.disconnect();v.disconnect()}
 }
 function sound(type){
  if(!ctx)return
  if(type==='land'){landed=true;return}
  if(type==='dew'){
   for(const [pitch,at,vol] of [[74,0,.048],[86.21,.018,.019],[93.1,.03,.013],[81,.22,.027]])note(pitch,at,2.64,vol,'sine',fx,.012)
   return
  }
  const chords={bell:[50,62,69,78],open:[74,81],close:[76,69],capture:[86,93],lamp:[62,69,74,78,81],flute:[71,74,76,81],water:[83,88,90],wind:[50,57],chime:[81,88,93],takeoff:[66,69,76]}
  const chord=chords[type]||[78,81];chord.forEach((m,i)=>note(m,(type==='bell'?.016:.085)*i,type==='bell'?6:type==='capture'?.23:1.65,.085/(1+i*.39)))
 }
 function start(){
  if(ctx)return ctx.resume()
  // Offline mastering may install its own context between title and click.
  const warm=prepared?.type===AudioContext&&prepared.context.state!=='closed'?prepared:null
  if(!warm)closeContext(prepared?.context)
  prepared=null
  ctx=warm?.context??new AudioContext()
  master=gain(ctx.destination,.65);fx=gain(master,.75);music=gain(master,.75);ambient=gain(master,.8)
  steps=warm?.steps??samples(ctx)
  weatherFilter=ctx.createBiquadFilter();weatherFilter.type='lowpass';weatherFilter.frequency.value=11000
  weatherFilter.connect(ambient)
  wind=bed(245,.65,warm?.beds[0]);water=bed(1640,.39,warm?.beds[1]);rapids=bed(324,.56,warm?.beds[2])
  drums=ctx.createStereoPanner();drums.connect(ambient)
  chimePan=ctx.createStereoPanner();chimePan.connect(ambient);chimes=gain(chimePan)
  // A quiet, damped return carries early reflections in covered spaces.
  // Feed the post-volume buses so each slider controls its own reflections.
  const delay=ctx.createDelay(.12);delay.delayTime.value=.061
  echoTone=ctx.createBiquadFilter();echoTone.type='lowpass';echoTone.frequency.value=2400
  fx.connect(delay);ambient.connect(delay)
  delay.connect(echoTone);echo=gain(master);echoTone.connect(echo)
  const feedback=gain(delay,.265);echoTone.connect(feedback)
  ctx.resume();sound('bell')
 }
 function update(s,gait){
  if(!ctx)return
  const t=ctx.currentTime,a=s.settings,p=s.pos,zone=space(s)
  const set=(param,value,lag=.2)=>{
   // Avoid queuing hundreds of identical automation events while still.
   if(abs(lastTarget.get(param)-value)<max(.00002,abs(value)*.001))return
   lastTarget.set(param,value);param.setTargetAtTime(value,t,lag)
  }
  set(master.gain,a.volume??.7,.08);set(fx.gain,a.audio??.75,.06)
  set(music.gain,a.music??a.audio??.75,.08);set(ambient.gain,a.ambient??.8,.08)
  set(echo.gain,.027+.185*zone.shelter+.064*zone.falls,.32)
  set(echoTone.frequency,2250+950*zone.shelter,.35)
  set(weatherFilter.frequency,11500-9470*zone.shelter,.26)
  const outside=1-.65*zone.shelter,speed=s.speed||0
  set(wind.flt.frequency,185+speed*5.5,.31)
  set(wind.vol.gain,(.023+.0026*speed+.099*(s.wind||0))*outside,.25)
  set(rapids.flt.frequency,246+326*zone.spray,.26)
  set(rapids.vol.gain,zone.falls*(.064+.13*zone.spray)*outside,.36)
  set(water.vol.gain,(.002+zone.water*.047+zone.spray*.103+(s.weather===3?.072:0))*outside,.23)
  set(chimes.gain,zone.eaves*(1-zone.shelter*.33),.24)
  if(zone.eaves>.12){
   if(!nearEaves){nearEaves=true;nextBell=t+.64}
   if(t>=nextBell){
    const side=p.x<0?-1:1
    const ear=zone.terrace?s.camera.position:p
    const dx=(zone.terrace?-518.98:side*5)-ear.x,dz=(zone.terrace?-242.67:-604.1)-ear.z
    const yaw=s.camYaw??s.yaw??0
    set(chimePan.pan,.74*(Math.cos(yaw)*dx-sin(yaw)*dz)/max(1,hypot(dx,dz)),.09)
    const pitch=[81,86,88,93][Math.floor(Math.random()*4)]
    for(const [interval,length,level] of [[0,2.64,.029],[12.23,1.33,.011],[19.5,.66,.005]]){
     note(pitch+interval,0,length,level,'sine',chimes,.005)
    }
    if(Math.random()<.6)note(pitch-5,.23,1.77,.017,'sine',chimes,.007)
    nextBell=t+5.9+Math.random()*6.1-1.4*clamp(s.wind||0)
   }
  }else nearEaves=false
  // The three beats heard from the stage are the same rhythm the
  // four lamp bearers mark as they come to the crest and change grip.
  if(s.parade&&s.dt>0&&t>=nextDrum){
   const dx=s.parade.x-p.x,dz=s.parade.z-2.1-p.z
   const range=hypot(dx,dz,9-p.y)
   if(range<43){
    const level=fade(range,4,43)
    const yaw=s.camYaw??s.yaw??0
    const pan=.57*(Math.cos(yaw)*dx-sin(yaw)*dz)/max(1,range)
    set(drums.pan,pan,.06)
    for(const [at,pitch,accent] of [[0,47,.91],[.43,54,.59],[1.28,47,1]]){
     note(pitch,at,.48,.051*level*accent,'sine',drums,.004)
     note(pitch+23.83,at,.134,.022*level*accent,'triangle',drums,.002)
    }
    nextDrum=t+8.54
   }
  }
  const hit=contact(s,gait,landed);landed=false
  if(hit){
   sole(zone.material,hit.weight*.132,hit.pan)
   if(zone.material==='stone'&&zone.wet>.035)sole('wet',hit.weight*.148*zone.wet,hit.pan)
  }
  if(t>=next){
   let m=melody[step%melody.length]+(s.pos.x>900?5:s.pos.y>300?0:-5)
   note(m,0,3.9,.038,'sine',music);note(m+12,0,.77,.012,'triangle',music)
   if(step%4===0){note(m-24,0,8,.061,'sine',music);note(m-17,.39,6,.043,'sine',music)}
   step++;next=t+(step%4===0?5.8:[1.59,.86,1.97][step%3])
  }
 }
 return {prepare,dispose,start,sound,update,pause:()=>ctx?.suspend(),resume:()=>ctx?.resume()}
}
