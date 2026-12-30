import {vistas} from './vistas.js'
import {atlas} from './story-cartography.js'
import {sites as points,weatherNames} from './sites.js'
import {regions,sites,people,mounts,things,routes,lampNames,papers} from './story-text.js'
import {puzzleView} from './story-puzzles.js'
export const asset='assets/story/'
export const pad=n=>String(n).padStart(2,'0')
export const timeName=h=>h<5?'深夜':h<7?'破晓':h<15?'白昼':h<18?'斜阳':h<20?'入暮':'夜色'
export const clock=h=>pad(Math.floor(h)%24)+' ∶ '+pad(Math.floor((h*60)%60))
export const esc=t=>String(t).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const b=(cmd,text,cls='',attr='')=>`<button type="button" data-cmd="${cmd}" class="${cls}" ${attr}>${text}</button>`
export const k=t=>`<kbd>${t}</kbd>`
const ink=(cmd,text)=>b(cmd,text,'lj-ink')
const att=(a,v)=>a===v?'is-on':''
export const range=(cmd,text,min,max,value,step=1)=>`<label class="lj-range"><span>${text}</span><input aria-label="${text}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-tune="${cmd}"><output>${Number(value.toFixed(2))}</output></label>`
const pick=(cmd,values,active)=>`<div class="lj-controls">${values.map((v,i)=>b(cmd+' '+i,v,att(i,active))).join('')}</div>`
const stat=(label,n)=>`<span class="lj-stat">${label}　<b>${n}</b></span>`
const portrait=(e,i='')=>`<figure class="lj-portrait"><img alt="${e.name}" src="${asset+e.art}.png"><figcaption>${e.job}<b>${e.name}</b>${i}</figcaption></figure>`
export const villagerNames='桂婶 小满 周桨 燕娘 阿棠 石泉 田七 晚禾 迟叔 豆青 常砚 陶青 九斤 溪禾 木白 林婆'.split(' ')
const keyMap=[
 ['W A S D','行走 · 飞行'],['鼠标拖动','环顾 · 调整俯仰'],['空格','轻跃 · 长按升空'],['Ctrl','下降 · 近地落脚'],['Shift','疾行 · 低头俯冲'],['右键 / X','空中悬停'],['G','跟随引导飞行'],['Q','切换视角左右肩'],['B','回到最近歇脚点'],['V','查看飞骑'],['长按 Z','施展飞骑招式'],['E','对话 · 附近互动'],['R','上下骑 · 长按选伙伴'],['F','举卷取景 · 再按退出'],['左键 / 回车','取景时留景'],['Tab','翻开山河卷'],['M','山河地图'],['J / I','行记 · 器物'],['P','留景相册'],['T','茶席 · 约时换天'],['1–4','快用器物'],['K','平稳跟拍 · 再按退出'],['L','侧面跟拍 · 再按转回身后'],['H','隐藏或显示界面'],['Esc','返回 · 偏好与按键']
]
const pages=[['journey','行记'],['map','风物'],['friends','故人'],['mounts','同行'],['items','器物'],['album','灯影'],['tea','茶席'],['settings','偏好']]
const routeNames=id=>routes[id][1].map(i=>sites[i][0]).join(' → ')
const numeral='一二三四五六七八九十'
const list=(arr,cmd,val)=>`<div class="lj-list">${arr.map(([title,sub],i)=>b(cmd+' '+i,`<small>${pad(i+1)}</small><span>${title}</span><em>${sub}</em>`,att(i,val))).join('')}</div>`
const gallery=(idx,style='')=>`<img class="lj-scenery" src="${asset}ref_${sites[idx][1]}.jpg" alt="${sites[idx][0]}" style="${style}">`
export function book(ctx){
 const {s,d,u}=ctx
 const {page:v}=u
 const pageMap={craft:'album',detail:'album',people:'settings',guide:'settings',routes:'map',wardrobe:'items',tally:'album'}
 const active=pageMap[v]||v
 const links=pages.map(([p,label])=>b('goto '+p,label,att(p,active))).join('')
 const chapter=pages.findIndex(([k])=>k===active)
 const subviews={journey,map:mapPage,album,items,settings,guide,people:villagers,tea,mounts:steeds,friends,detail,craft,tally,routes:trails}
 const html=subviews[v](ctx)
 return `<section class="lj-shade"><div class="lj-book" role="dialog" aria-modal="true" aria-label="山河卷">
 <header><span class="lj-sign">山<br>河</span><b>山河卷</b><nav>${links}</nav>${b('close',k('Esc')+' 收卷','lj-close')}</header>
 <main class="lj-sheet lj-${v}">${html}</main>
 <footer><span>${esc(d.name)}　／　${points[(s.site||1)-1].zone} · ${timeName(s.hour)}</span><span class="lj-line"></span><span>第 ${numeral[chapter]} 折</span></footer>
 </div></section>`
}
function journey({s,d,u,next,target}){
 const left=sites[Math.max(0,(s.site||1)-1)]
 const n=d.stage<2?'逆行的灯':d.stage<4?'借一江灯影':d.stage<5?'谁在桥下':'她也在桥上'
 const scene=d.stage<2?0:d.stage<5?5:7
 return `<div class="lj-jcover">${gallery(scene)}
  <div><small>照川旧事　／　${d.finished?'终章已藏':'第'+numeral[Math.min(3,Math.floor((d.stage+1)/2))]+'章'}</small><h2>${n}</h2></div></div>
 <div class="lj-journal"><div class="lj-tale">
 <h3>${d.finished?'灯会以后':'此刻'} <i>・</i> ${esc(d.name)}</h3>
 <p>${['一盏纸灯逆着风，落到天一书楼的窗边。透过白纸，灯底隐约有半枚梨花印。','缺了一根撑骨的灯从山下飘来。红桥边的灯匠见了它，也许想得起它的来路。','唐梨年年替人点灯。今晚，她想从灯里看一次水中的照川。','把桥边的水色裁成灯面，选一处檐角。待薄暮亮灯，城里会多一小片你的风景。','四位故人各自藏着一段往事。拾回桥底的一声响，唐梨便能走到桥上。','闻绮等着最后一拍，裴渡护住了风口，松年补好了撑骨，素衡把月光引到桥下。','灯点亮的时候，唐梨低头望着水里。桥上一个人，桥下一个人，两个人都在笑。'][d.stage]}</p>
 <p class="lj-pin">${next}</p><div class="lj-controls">${target?ink('showSite '+target,'在卷上寻路'):''}${b('goto friends','查看故人')}${b('goto guide','按键')}</div>
 </div><aside><h3>卷中所见</h3><div class="lj-totals">${stat('风物',d.seen.length+'/15')}${stat('契友',d.bond.length+'/5')}${stat('悬灯',d.lamps.length+'/12')}${stat('器物',d.owned.length+'/30')}</div>
 <div class="lj-controls">${b('goto routes','试飞路线')}${b('goto tea','约时听风')}</div></aside></div>`
}
function mapPage({d,u,s,target}){
 const j=u.site-1,site=sites[j],p=points[j],known=d.seen.includes(j+1)
 const waypoint=target&&points[target-1]
 const {nodes,art}=atlas(u.spin,u.elevation)
 nodes.forEach((point,i)=>{point.id=points[i].id;point.name=points[i].name;point.seen=d.seen.includes(i+1)})
 const drawLine=(arr,color,thickness,dash='')=>`<polyline points="${arr.map(i=>nodes[i].sx+','+nodes[i].sy).join(' ')}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${thickness}" stroke-dasharray="${dash}"/>`
 return `<div class="lj-columns"><div class="lj-map-panel">
 <div class="lj-row"><h3>三地相望</h3><small>已访 ${d.seen.length} / 15　${b('goto routes','试飞路线')}</small></div>
 <div class="lj-mapboard"><svg viewBox="0 0 600 380" preserveAspectRatio="none">${art}
 ${drawLine([0,1,2,5,6,8,9,7,5],'#967746',1.5,'3 4')}
 ${drawLine([3,1,4,2],'#967746',1.5,'3 4')}
 ${drawLine([10,11,13,14,12,10],'#967746',1.5,'3 4')}
 </svg>
 ${nodes.map(n=>b('selectSite '+n.id,`<i></i><span>${n.name}${s.site===n.id?' · 我':''}</span>`,[att(n.id,u.site),n.seen?'':'is-unknown',n.id===target?'is-pin':''].join(' '),`style="left:${n.sx/6}%;top:${n.sy/3.8}%"`)).join('')}</div>
 <div class="lj-controls">${b('spin -10','↺ 左转')}${b('spin 10','右转 ↻')}${b('elevation','切换高差')}${b('mapHome','归正')}${waypoint?b('selectSite '+target,'寻找目标'):''}</div></div>
 <aside>${gallery(j)}<small>${regions[Math.floor(j/5)]}　·　${known?'已访':'未访'}　／　高 ${p.y} 米</small><h2>${site[0]}</h2>
 <p>${site[2]}</p><div class="lj-controls">${ink('pin '+(d.track===j+1?0:j+1),d.track===j+1?'取消引路':'指引我去')}${known?b('travel '+(j+1),'卷中快行'):''}${s.site===j+1?b('nearby','此地可做'):''}</div>
 <div class="lj-ruled">当地　${people.find(e=>e.site===j)?.name||site[3]}${site[4]?'　／　灯位 · '+site[4]:''}</div></aside></div>`
}
function trails({u,d}){
 const j=u.route
 return `<div class="lj-columns"><div><h2>御风三试</h2>${list(routes.map(([name,nodes],i)=>[name,d.courses[i]?'已留墨迹':`${d.path[i]||0} / ${nodes.length}`]),'routePick',j)}</div><aside>${gallery(routes[j][1][1])}<h2>${routes[j][0]}</h2><p>${routeNames(j)}</p><p>${['冲过门槛，向着远处的红桥俯冲。','转过灯坊的屋角，在灰瓦上落脚。','贴着湿润的树根飞向树梢。'][j]}沿途按顺序靠近每个景点，首次飞完可得${things[24+j][0]}。</p>
 <div class="lj-controls">${ink('route '+j,d.courses[j]?'重新试飞':'起飞引路')}${d.course===j?b('route -1','结束引路'):''}${b('goto map','看地图')}</div></aside></div>`
}
function friends({s,d,u}){
 const j=u.friend,e=people[j],rel=d.rel[j]
 return `<div class="lj-friends-panel">${list(people.map((a,i)=>[a.name,['未遇','初识','同行','知己'][d.rel[i]]]),'friend',j)}
 ${portrait(e)}<div class="lj-letter"><small>第${numeral[j]}封　·　${sites[e.site][0]}</small>
 <h2>${rel===3?'故人回信':e.name}</h2>
 <p class="lj-poem">「${rel===3?e.letter:e.quote}」</p>
 <p>${rel>1?e.ask:rel?e.intro:'在'+sites[e.site][0]+'寻访'+e.job+'，听一段往事。'}</p>
 <div class="lj-controls">${ink('showSite '+(e.site+1),'去寻访')}${rel>1?b('gift '+j,'寄景'):''}${rel>1?b('invite '+j,d.guest===j?'送别':'邀来合影'):''}</div></div></div>`
}
function steeds({s,u,d}){
 const j=u.mount,m=mounts[j],bond=d.bond.includes(j+1),ready=d.rel[people.findIndex(p=>p.mount===j)]>=2
 const count=d.mountSteps[j],owner=people.find(p=>p.mount===j)
 return `<div class="lj-columns lj-split"><div><h3>唤骑　<small>轻按 R 上下骑</small></h3>
 ${list(mounts.map((n,i)=>[n[0],s.mount===i+1?'骑乘中':d.bond.includes(i+1)?'结契':d.rel[people.findIndex(p=>p.mount===i)]>=2?'可结契':'试骑']),'mountPick',j)}
 <p class="lj-note">可先试骑五位伙伴。结识引路人后，与坐骑结契，沿途解锁招式和配饰。</p></div>
 <aside><img class="lj-scenery" src="${asset}J${pad(j+1)}.jpg" alt="${m[0]}"><small>按住 Z　·　${['借风盘旋','收波贴水','瞄准落点，松开跃出','踏空双跃','盘云而上'][j]}</small>
 <h2>${m[0]}</h2><p>${bond?m[5].map((n,i)=>`<span class="${count>i?'lj-red':''}">${sites[n][0]}</span>`).join(' → '):ready?m[2]+'，便可结契。':'先与'+sites[owner.site][0]+'的'+owner.name+'同行。'}</p>
 <div class="lj-controls">${ready&&!bond?ink('bond '+j,m[2]):''}${ink('ride '+(s.mount===j+1?0:j+1),s.mount===j+1?'下骑':bond?'唤骑':'借骑')}${bond&&count<3?b('mountRoute '+j,'路线引导'):''}${b('favorite '+(j+1),d.favorite===j+1?'已设常用':'设为常用')}</div>
 <p class="lj-note">${count===3?'已学会':'走完路线可学'}「${m[6]}」　·　${d.accessories.includes(j+1)?'已获':m[4]+'合影得'}${m[3]}</p></aside></div>`
}
function items({u,d}){
 const j=u.item,e=things[j-1],owned=d.owned.includes(j)
 return `<div class="lj-columns"><div class="lj-objects"><div class="lj-row"><h3>器物　<small>${d.owned.length} / 30</small></h3>${b('collect','收回摆件')}</div>
 <div class="lj-grid">${things.map(([n,desc],i)=>b('itemPick '+(i+1),`<img alt="" loading="lazy" src="${asset}P${pad(i+1)}.jpg"><span>${d.owned.includes(i+1)?n:'待寻'}</span>`,att(j,i+1)+(d.owned.includes(i+1)?'':' is-unknown'),`title="${n}"`)).join('')}</div></div>
 <aside><img class="lj-thing" src="${asset}P${pad(j)}.jpg" alt="${e[0]}"><small>${pad(j)}　·　${owned?'已收入卷中':'寻物线索'}</small><h2>${e[0]}</h2><p>${owned?e[1]:e[2]}</p>
 ${owned?`<div class="lj-controls">${ink('use '+j,d.gear===j?'卸下':'使用')}${b('assignToggle','设为快用')}</div><div class="lj-controls">${u.assign?d.quick.map((id,i)=>b('assign '+i,(i+1)+' · '+(id?things[id-1][0]:'空'))).join(''):''}</div>`:''}
 </aside></div>`
}

function album({d,u,s}){
 const gift=u.give,clips=d.photos
 const lead=gift!==null?'寄给'+people[gift].name:'留景'
 return `<div class="lj-row"><h3>${lead}　<small>${clips.length} 幅　${gift!==null?people[gift].ask:''}</small></h3>
 <div class="lj-controls">${ink('photo','举卷取景')}${b('goto tally','灯匣 · '+d.lamps.length+' / 12')}${gift!==null?b('cancelGift','不寄了'):''}</div></div>
 ${clips.length?`<div class="lj-gallery">${clips.map(p=>b('detail '+p.key,`<img src="${p.thumb}" loading="lazy" alt=""><div><strong>${sites[p.site-1][0]}</strong><small>${timeName(p.hour)} · ${weatherNames[p.weather]}${p.reflection?' · 映水':''}${p.festival?' · 灯会':''}</small></div>`)).join('')}</div>`:`<div class="lj-empty">${gallery(5)}
 <h2>第一幅留给谁？</h2><p>举卷选景，按下快门。你可以选一幅做成纸灯，挂到街上。</p>${ink('photo','开始留景')}</div>`}`
}
function detail({d,u}){
 const p=d.photos.find(a=>a.key===u.key)
 if(!p)return album({d,u})
 return `<div class="lj-columns"><div class="lj-frame"><img data-full src="${p.thumb}" alt="留景"></div>
 <aside><small>${p.date||''}　·　${clock(p.hour)}</small><h2>${sites[p.site-1][0]}</h2>
 <p>${weatherNames[p.weather]}　${timeName(p.hour)}　${p.hidePlayer?'空景':p.mount?mounts[p.mount-1][0]:'执卷人'}${p.reflection?'　·　水中灯影':''}${p.festival?'　·　万灯齐明':''}</p>
 ${u.give!==null?`<p>${people[u.give].ask}</p><div class="lj-controls">${ink('deliver '+u.give,'寄给'+people[u.give].name)}</div>`:''}
 <div class="lj-controls">${d.owned.includes(2)?ink('craft','做一盏灯'):''}${b('download','保存原景')}${b('recall','回到此处')}${b('goto album','返回灯影')}${p.keepsake?'':b('discard','移出图卷')}</div>
 ${u.confirmDelete?`<p>确定从图卷中移除本幅？已挂出的灯会保留。</p><div class="lj-controls">${ink('delete','确认移除')}${b('discard','保留')}</div>`:''}
 </aside></div>`
}
function tally({d,u}){
 return `<div class="lj-row"><h3>梨花灯匣　<small>三地十二处檐角</small></h3>${b('goto album','从留景制灯')}</div>
 <div class="lj-gallery">${sites.map((pt,i)=>{
  if(!pt[4])return ''
  const lamp=d.lamps.find(l=>l.site===i+1)
  return b('showSite '+(i+1),`${lamp?`<img src="${lamp.image}" alt="">`:gallery(i)}<div><strong>${pt[4]}</strong><small>${lamp?lampNames[lamp.shape]+' · '+papers[lamp.paper]:'空位'}</small></div>`,lamp?'':'is-unknown')
 }).join('')}</div>`
}
function craft({u,d}){
 const o=u.draft,old=d.lamps.find(l=>l.site===o.site)
 const types=(names,key,start)=>`<div class="lj-controls">${names.map((name,i)=>b('set'+key+' '+i,name,att(o[key],i),d.owned.includes(start+i)?'':`disabled title="${things[start+i-1][2]}"`)).join('')}</div>`
 return `<div class="lj-columns lj-editor">
 <div class="lj-night"><div class="lj-lantern lj-lamp-${o.shape} lj-paper-${o.paper}"><img data-lamp src="${o.image||''}" alt=""></div>
 <p>${sites[o.site-1][0]}　·　${sites[o.site-1][4]}</p></div>
 <aside><div class="lj-row"><h3>裁景做灯</h3>${b('goto detail','换回原画')}</div>
 ${types(lampNames,'shape',7)}${types(papers,'paper',10)}
 ${range('draft seam','接缝',0,100,o.seam)}${range('draft tilt','上下',0,100,o.tilt)}${range('draft zoom','放大',1,2.6,o.zoom,.05)}
 <label class="lj-field">挂在　<select data-pick="hang">${sites.map((t,i)=>t[4]?`<option value="${i+1}" ${o.site===i+1?'selected':''}>${regions[Math.floor(i/5)]} · ${t[4]}${d.lamps.some(l=>l.site===i+1)?'（有灯）':''}</option>`:'').join('')}</select></label>
 <p class="lj-note">${old?'此处已有灯，替换后保留原画。':d.stage===3?'让红桥的灯影在城里再亮一次。':'每处灯位恰好容得下一盏。'}</p>
 <div class="lj-controls">${ink('hang',old?(u.confirmReplace?'确认替换':'替换旧灯'):'挂起此灯')}${b('goto album','重选')}</div></aside></div>`
}
function tea({s,d}){
 const hours=[5.8,10,16.8,18.6,22,3.5], times=['破晓','白昼','斜阳','蓝调','深夜','月落']
 return `<h3>烹茶候景　<small>${timeName(s.hour)} · ${clock(s.hour)}　${weatherNames[s.weather]}</small></h3>
 <div class="lj-skygrid">${weatherNames.map((name,i)=>b('weather '+i,`<img src="${asset}W${pad(i+1)}.jpg" alt=""><span>${name}</span>`,att(i,s.weather))).join('')}</div>
 <div class="lj-controls">${times.map((t,i)=>b('hour '+hours[i],t,Math.abs(hours[i]-s.hour)<.4?'is-on':'')).join('')}</div>
 <div class="lj-row lj-ruled"><h3>约一场奇景</h3><div class="lj-controls">${['月过天门','万灯倒悬','树上星河'].map((t,i)=>b('miracle '+(i+1),t)).join('')}${ink('encounter','青螭初遇')}</div></div>
 <div class="lj-row lj-ruled"><h3>入画${vistas.length===12?'十二':vistas.length===10?'十':vistas.length}景</h3><small>前往实景，按 F 取景</small></div>
 <div class="lj-controls">${vistas.map(([name],i)=>b('vista '+i,name)).join('')}</div>
 <div class="lj-controls">${ink('close','回到此刻')}${b('listen','静听此地 · '+d.heard.length+'/3')}${b('goto friends','邀故人')}</div>`
}
function settings({d,u}){
 const s=d.settings
 const opts=[['dynamicFov','飞行视野渐宽'],['tilt','转弯时倾斜'],['shake','镜头轻摇'],['wind','风力推动'],['guidance','方向引导'],['visibility','提高能见度'],['lowFlash','减弱闪光'],['large','大字号'],['subtitles','天气提示']]
 return `<div class="lj-columns lj-split"><div>
 <h3>执卷人</h3>
 <label class="lj-field"><input data-rename type="text" maxlength="12" value="${esc(d.name)}" aria-label="执卷人名字">${b('rename','题名')}</label>
 <div class="lj-controls">${ink('goto guide','操作指引')}${b('goto people','行人衣装')}${b('rescue','返回落脚点')}</div>
 <h3 class="lj-ruled">声音与操控</h3>${range('opt volume','音量',0,1,s.volume,.05)}${range('opt ambient','环境',0,1,s.ambient,.05)}${range('opt audio','音效',0,1,s.audio,.05)}${range('opt sensitivity','转向',.3,2,s.sensitivity,.1)}
 <p class="lj-note">进度与灯影保存在本机。照片可在「灯影」另存。</p></div>
 <aside><h3>画质　<small id="lj-size">${document.querySelector('#world').width} × ${document.querySelector('#world').height} px</small></h3>${pick('quality',['自动','精细','轻盈','原生'],['auto','high','low','native'].indexOf(s.quality))}
 <p class="lj-note">原生按屏幕像素绘制，最高约 885 万像素。飞行时推荐自动。</p>
 <div class="lj-toggle-grid">${opts.map(([key,label])=>b('toggle '+key,`<span>${label}</span><i>${s[key]?'开':'关'}</i>`,s[key]?'is-on':'')).join('')}</div>
 <div class="lj-controls">${b('default','还原偏好')}${ink('close','继续游玩')}</div></aside></div>`
}
function villagers({d,u,villager:v}){
 const j=u.villager
 const styles=['bowl','reeds','pole','tape','fish','knocker','fan','lute','umbrella','flowers','scroll','cups','ladder','basket','wood']
 const labels=['瓷碗','芦苇','长篙','白尺','纸鱼','梆子','团扇','琴袋','竹伞','花篮','书卷','叠杯','扁梯','药筛','木片']
 return `<div class="lj-columns"><div><h3>常来过往　<small>全境十六人</small></h3><div class="lj-toggle-grid">${villagerNames.map((n,i)=>b('villager '+i,pad(i+1)+'　'+n,att(i,j))).join('')}</div></div><aside>
 <small>${j<10?'照川城':j<13?'悬霄宫':'千岁林'}</small><h2>${villagerNames[j]}</h2><label class="lj-field">衣色　<input data-tune="villager color" type="color" value="${esc(v.color)}">肤色　<input data-tune="villager skin" type="color" value="${esc(v.skin||'#e1ab82')}"></label>
 <label class="lj-field">随身物　<select data-pick="ware">${styles.map((key,i)=>`<option value="${key}" ${(v.item||styles[j===15?10:j])===key?'selected':''}>${labels[i]}</option>`).join('')}</select></label>
 ${range('villager hair','发式',0,7,v.hair||0,1)}${range('villager face','脸宽',.88,1.12,v.face||1,.01)}${range('villager scale','身量',.85,1.15,v.scale,.01)}
 <div class="lj-controls">${b('hat','斗笠 '+(v.hat?'开':'关'))}${b('personReset','还原此人')}</div>
 <div class="lj-controls">${ink('close','回去看看')}${b('goto settings','返回偏好')}</div></aside></div>`
}
function guide(){
 return `<h3>执卷须知</h3><div class="lj-keys">${keyMap.map(([key,t])=>`<div>${k(key)}<span>${t}</span></div>`).join('')}</div>
 <div class="lj-controls">${ink('close','继续游玩')}${b('goto settings','偏好')}${b('goto journey','查看行记')}</div>`
}
export function conversation({d,u}){
 const j=u.friend,who=people[j]
 const pages={
  greeting:`<blockquote>「${who.intro}」</blockquote><div class="lj-controls">${ink('begin','试一试')}${b('close','稍后再来')}</div>`,
  task:u.puzzle?puzzleView(u.puzzle):'',
  after:`<blockquote>「${who.request}」</blockquote><small>获赠　${things[who.gift-1][0]}　／　可结契 · ${mounts[who.mount][0]}</small>
   <div class="lj-controls">${j===0&&d.stage===2?ink('frame','到水边取景'):''}${b('mountPick '+who.mount,'结契')}${b('close','告辞')}</div>`,
  visit:`<blockquote>「${j===0&&d.stage===2?who.request:who.quote}」</blockquote>
   <p>${d.rel[j]===3?'知己 · 回信已收进卷中':who.ask}</p>
   <div class="lj-controls">${j===0&&d.stage===2?ink('frame','到水边取景'):''}${j===0&&d.stage===3?ink('firstLamp','裁景做灯'):''}${b('gift '+j,'寄景')}${b('invite '+j,d.guest===j?'送别':'同行')}${b('mountPick '+who.mount,'唤骑')}${b('close','稍后再见')}</div>`,
  thanks:`<blockquote>「${u.reply}」</blockquote><p>${d.rel[j]===3?'回信已藏入故人卷。':'下一封，想看这样的景。'+who.ask}</p><div class="lj-controls">${ink('goto friends','回到卷中')}${b('close','道别')}</div>`
 }
 return dialogue(portrait(who),who.job+'　·　'+who.name,pages[u.dialogue]+(u.dialogue==='task'?b('close','改日再试'):''))
}
export function dialogue(img,title,body){
 return `<section class="lj-shade"><div class="lj-talk" role="dialog" aria-modal="true" aria-label="${title}">${img}<div class="lj-words"><small>${title}</small>${body}</div>${b('close','×','lj-cancel','aria-label="关闭"')}</div></section>`
}
export function special({s,d,u}){
 if(u.page==='intro')return dialogue(`<figure class="lj-portrait">${gallery(0)}</figure>`,'引子　／　逆行的灯',`<blockquote>风是往上吹的。这盏灯却从云里，落到了我的窗边。</blockquote><p>梨花印缺了一半。山下照川城的红桥上，住着一位年年替人点灯的人。</p><div class="lj-controls">${ink('receive','接住旧灯')}${b('goto guide','先看按键')}</div>`)
 if(u.page==='end')return dialogue(portrait(people[0]),'终章　／　她也在桥上',`<blockquote>「真好。原来今晚，我也能站到这座桥上。」</blockquote><p>一声鼓，松开风板。一弯月，落在灯芯。你接过了唐梨手里的火。</p><div class="lj-controls">${ink('finale','你站到桥上去，下面我来。')}${b('close','再等一会')}</div>`)
 if(u.page==='afterglow')return dialogue(`<figure class="lj-portrait">${gallery(5)}</figure>`,'尾声　／　满城皆明',`<blockquote>桥上的姑娘弯下腰来，朝水里挥了挥手。</blockquote><p>这幅景，你们终于一起看见了。</p><div class="lj-controls">${ink('finish','把今夜收入卷中')}${b('photo','再拍一幅')}</div>`)
 const i=(s.site||1)-1,site=sites[i],friend=people.findIndex(p=>p.site===i)
 return dialogue(`<figure class="lj-portrait">${gallery(i)}</figure>`,regions[Math.floor(i/5)]+'　／　'+site[0],`<blockquote>${site[2]}</blockquote>
 <div class="lj-controls">${ink('local',site[3])}${friend>=0?b('speak '+friend,'寻'+people[friend].name):''}${i===5?b('frame','水边取景'):''}${site[4]&&d.owned.includes(2)?b('goto album','挂灯'):''}${b('listen','静听')}${b('goto tea','约时')}</div>`)
}
export function cameraView({d,s,u,photo:p}){
 const drawer=u.tools?`<aside class="lj-tools">
 <div class="lj-row"><b>取景</b>${b('tools','收起')}</div>
 ${pick('aspect',['横幅','方幅','竖幅'],[16/9,1,9/16].indexOf(p.aspect))}
 ${range('photo fov','视角',20,88,p.fov,1)}
 ${range('photo exposure','明暗',.5,1.8,p.exposure,.05)}
 ${range('photo distance','远近',.4,2.6,p.distance,.1)}
 ${range('photo focus','焦点',1,50,p.focus,1)}
 ${range('photo aperture','景深',0,1,p.aperture,.05)}
 <div class="lj-controls">${b('hidePlayer',p.hidePlayer?'显出人物':'隐藏人物')}${b('grid','九宫格')}${d.owned.includes(6)?b('blossom',p.blossom?'收花':'印花'):''}</div>
 <div class="lj-controls">${b('pose idle','自然')}${b('pose 回眸','回眸')}${b('pose lamp','执灯')}${b('pose dance','回袖')}</div>
 ${d.stage===2?ink('frame','到桥边看倒影'):''}
 </aside>`:b('tools','调焦与画幅','lj-tools')
 return `<section class="lj-camera">
 <div class="lj-viewfinder ${u.grid?'is-grid':''}" style="--asp:${p.aspect}"><i></i><i></i><i></i><i></i></div>
 <div class="lj-film"><span>留　景</span><small id="lj-light"></small></div>
 ${drawer}<div class="lj-shutter">${b('close',k('Esc')+' 返回')}${b('capture','<i></i>','lj-lens','aria-label="按下快门"')}<small>拖动环顾　·　左键留景</small></div></section>`
}
