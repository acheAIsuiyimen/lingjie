// Five short, self-contained interactions; keyboard and pointer select identical controls.
const sigil=(d,angle=0)=>`<svg viewBox="0 0 72 72" width="72" height="72" fill="none" stroke="currentColor" stroke-width="1.25"><g transform="rotate(${angle} 36 36)">${d}</g></svg>`
const petal=(n,count)=>`<path fill="#d5b676" fill-opacity=".32" transform="rotate(${n*360/count} 36 36)" d="M36 34 C13 23 26 0 36 12 C44 0 58 23 36 34Z"/>`
const flower=count=>sigil(Array.from({length:count},(_,i)=>petal(i,count)).join('')+'<circle cx="36" cy="36" r="4"/>')
const mirror=a=>sigil('<circle cx="36" cy="36" r="30"/><path fill="#ecc26d" fill-opacity=".52" d="M21 18A23 23 0 1 0 51 54A28 28 0 0 1 21 18Z"/><path d="M36 32V3L31 8M36 3L41 8"/>',a*90)
const banner=reverse=>sigil('<path d="M23 68 V8 M24 14Q35 7 44 13T64 10V32Q55 38 44 33T24 35Z" fill="#a23522" fill-opacity=".5"/><path d="M24 38Q35 31 44 37T64 34"/>',0).replace('<g transform="rotate(0 36 36)">',reverse?'<g transform="translate(72,0) scale(-1,1)">':'<g>')
const rings=(a=0)=>sigil('<circle cx="36" cy="36" r="31"/><path fill="none" d="M35 66A26 24 0 1 1 48 16A24 22 0 1 1 21 21A17 17 0 1 1 36 52A14 14 0 1 1 45 30A10 10 0 1 1 29 42"/><path stroke="#9d3623" stroke-width="4" d="M36 5V22L42 27L32 32"/>',a*90)
const note=n=>sigil(`<path d="M15 56Q18 49 19 35V25A17 17 0 0 1 53 25V35Q54 49 57 56ZM36 8V2M14 50H58"/>${Array.from({length:n},(_,i)=>`<circle cx="${36+(i-(n-1)/2)*10}" cy="31" r="3" fill="currentColor"/>`).join('')}<path d="M31 59 A5 5 0 0 0 41 59"/>`)
export function puzzleState(n){return {npc:n,angle:[2,3],step:0,tip:'',complete:false}}
export function puzzleView(p){
  const c=(i,svg,label)=>`<button data-cmd="solve ${i}" class="lj-sigil">${svg}<span>${label}</span></button>`
  let tip,options
  switch(p.npc){
    case 0: tip='半枚印上数得出五瓣花。挑一根相合的旧撑条。'
      options=c(0,flower(4),'一')+c(1,flower(5),'二')+c(2,flower(6),'三');break
    case 1: tip='依次敲响「宫、角、商」三只小钟。'
      options=c(0,note(1),'宫')+c(1,note(2),'商')+c(2,note(3),'角');break
    case 2: tip='轻触铜镜使它转过一角。两道光都须朝上。'
      options=c(0,mirror(p.angle[0]),'左镜')+c(1,mirror(p.angle[1]),'右镜');break
    case 3: tip='谷风向东。轻触飘向西的那根悬索，翻转风板。'
      options=c(0,banner(false),'北索')+c(1,banner(false),'中索')+c(2,banner(true),'南索');break
    case 4: tip='轻触右边的拓纸，直到两道朱痕指向同一处。'
      options=`<div class="lj-sigil">${rings()}<span>梨木</span></div>`+c(1,rings(p.angle[1]),'转拓纸');break
  }
  return `<div class="lj-ritual"><p>${tip}</p><div class="lj-options">${options}</div><small aria-live="polite">${p.tip||'　'}</small></div>`
}
export function solve(p,i){
  switch(p.npc){
    case 0:p.complete=i===1;p.tip=i===0?'还差一瓣。':'多了一瓣。';break
    case 1:
      if([0,2,1][p.step]===i){p.step++;p.complete=p.step===3;p.tip='已敲响　'+['宫','宫　角','宫　角　商'][p.step-1]}
      else{p.step=0;p.tip='这一声稍早了点。再从「宫」起。'}break
    case 2:p.angle[i]=(p.angle[i]+1)%4;p.complete=p.angle[0]===0&&p.angle[1]===0;break
    case 3:p.complete=i===2;p.tip='这一根正顺着风。';break
    case 4:p.angle[1]=(p.angle[1]+1)%4;p.complete=p.angle[1]===0;break
  }
  return p.complete
}

