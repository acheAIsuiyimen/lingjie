// Small engraved landscapes for the rotatable Shanhe scroll. The towns are
// enlarged relative to their connecting river so nearby roofs remain separate.
const field=[
 [99,78],[138,139],[139,201],[224,117],[54,182],
 [209,300],[112,267],[323,342],[244,226],[356,267],
 [424,315],[449,227],[550,288],[536,167],[460,77]]
const relHeight=[650,642,523,617,566,9,2,2,14,2,1,6,1,53,220]
const fixed=n=>Math.round(n*10)/10
const group=(x,y,sc,art,opacity=1)=>`<g transform="translate(${fixed(x)} ${fixed(y)}) scale(${sc})" opacity="${opacity}">${art}</g>`
const outline=(shape,fill='none',color='#605741',w=.9)=>`<path d="${shape}" fill="${fill}" stroke="${color}" stroke-width="${w}" stroke-linejoin="round"/>`
const hill=(x,y,s)=>group(x,y,s,
 outline('M-76 0q16-11 25-29l7-4 3-14 6-4 3-7 4-23 6-3 3-17 6-9 3-9 7-1 8 7 5 18 4 3 9 35 4 7 5 16 5 3 14 16L76 1','url(#lj-wash)','#496664',.78)+
 outline('M-23-20l10-45 5-7 3-31 4-12 2 13-2 22 4 17 1 28-4 17z','#49666422','none')+
 outline('M-29-19l8-38 7-9 1-16M-37-35l9-12 3-21M13-21l-5-51 3-6-4-18M28-17l-6-11-2-17M-9-29l2-30','#13110b00','#55756b',.56))
const tree=(x,y,s)=>group(x,y,s,
 outline('M-12 3L-3-3 0-33-20-40-14-42l14 5V-50l4 2 3 14 17-8 2 3-20 12 1 14L11 0 24 5 12 4 0 2-19 5Z','#796242','#69583e')+
 [[-22,-42,19,8],[19,-42,23,7],[-4,-54,27,9],[-24,-34,13,5],[27,-53,8,4]].map(([x,y,a,b],i)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${i%2?'#326258':'#517265'}" stroke="#4e6756" stroke-width=".6"/>`).join('')+
 outline('M-34-43q8-6 19-3m-3-10q11-4 21-2m12 15q13-5 20 0','none','#adb494',1.5))
const roof=(x,y,s,n=1)=>group(x,y,s,
 Array.from({length:n},(_,i)=>group(0,-i*11,1-i*.17,
 outline('M-23 1L-22-13H22V1Z','#ad694b','#603f29')+
 outline('M-32-16Q-23-14-14-22H13Q22-14 33-17Q30-13 24-12H-24Z','#354e4c','#493b29')+
 outline('M-30-14H30M-22-10H22M-17-10V0M-10-10V0M-3-10V0M4-10V0M11-10V0M18-10V0','none','#ecd092',1)+
 outline('M-7 0V-8H7V0Z','#574535','#8c471c')
 )).join(''))
const bridge=(x,y,s)=>group(x,y,s,
 outline('M-47 0 Q0-42 47 0 L47 6 Q0-30-47 6Z','#b75332','#6d3a27')+
 outline('M-47-7 Q0-48 47-7 M-38-13v7m12-14v8m12-14v8m14-12v8m14-8v9m12-7v7m12-2v6','none','#8a3924',1.6))
const cloud=(x,y,s)=>group(x,y,s,outline('M-101 0Q-54 0-39-5Q-29-16-13-12Q1-27 19-16L29-9Q53-13 57-3L123 2L1 4Z','url(#lj-breath)','#a99b7c',.6))
export function atlas(angle,elevation){
 const a=angle*Math.PI/180
 const nodes=field.map(([x,y],i)=>{
  const h=relHeight[i]/650,dy=y-190+78*(h-.4)
  const nx=300+(x-300)*Math.cos(a)-dy*Math.sin(a)*1.31
  const ny=190+dy*Math.cos(a)+(x-300)*Math.sin(a)*.58-78*(h-.4)-(elevation-1)*56*(h-.5)
  return {sx:nx,sy:ny}
 })
 const adjust=Math.min(1,250/Math.max(...nodes.map(p=>Math.abs(p.sx-300))),162/Math.max(...nodes.map(p=>Math.abs(p.sy-189))))
 for(const p of nodes){p.sx=fixed(300+(p.sx-300)*adjust);p.sy=fixed(189+(p.sy-189)*adjust)}
 // Label overlap correction without relocating to unrelated regions.
 for(let z=0;z<9;z++){
  for(let i=0;i<nodes.length;i++){
   const p=nodes[i]
   for(let j=i+1;j<nodes.length;j++){
    const q=nodes[j],dx=Math.abs(q.sx-p.sx),dy=Math.abs(q.sy-p.sy)
    if(dx>=88||dy>=39)continue
    if(dx>63||dy<5&&dx>28){
     const d=(88-dx)*.51*(q.sx>p.sx?1:-1)
     p.sx-=d;q.sx+=d
    }else{
     const d=(39-dy)*.51*(q.sy>p.sy?1:-1)
     p.sy-=d;q.sy+=d
    }
   }
   p.sx=Math.min(550,Math.max(50,p.sx));p.sy=Math.min(343,Math.max(36,p.sy))
  }
 }
 const loc=i=>[nodes[i].sx,nodes[i].sy]
 const [x,y]=loc(5),[gx,gy]=loc(2),[bx,by]=loc(9),[wx,wy]=loc(10),[tx,ty]=loc(12)
 const water=`M${gx} ${gy}C${gx+35} ${gy+41},${x-30} ${y-14},${x} ${y}S${bx-39} ${by},${bx} ${by}S${wx-16} ${wy+1},${wx} ${wy}S${tx-11} ${ty+12},${tx} ${ty}`
 const [t1,t2]=loc(14)
 const art=`<defs>
 <linearGradient id="lj-wash" x1="0" y1="0" x2="0.18" y2="1">
 <stop offset=".06" stop-color="#547a72" stop-opacity=".54"/><stop offset="1" stop-color="#7a9a8b" stop-opacity="0"/>
 </linearGradient>
 <linearGradient id="lj-breath" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#fff8ea" stop-opacity=".86"/><stop offset="1" stop-color="#fff8ea" stop-opacity=".12"/></linearGradient>
 </defs>
 <circle cx="356" cy="69" r="28" fill="#c15d39" opacity=".56"/>
 <g opacity=".59">${[[3,118,1],[67,163,1.24],[155,144,.84],[249,166,.64],[294,179,1.34],[352,151,.65],[431,147,.7],[529,168,1.12],[599,131,.92]].map(n=>hill(...n)).join('')}</g>
 <g opacity=".35">${hill(6,293,1.3)+hill(95,296,.7)+hill(306,251,.9)+hill(582,323,1.51)+hill(416,311,.78)}</g>
 ${cloud(62,113,.89)+cloud(155,156,.92)+cloud(303,113,1.41)+cloud(574,218,1.27)}
 <g opacity=".58">${outline(water,'none','#849d94',16)+outline(water,'none','#eff2d9',10)+outline(water,'none','#83aaa4',8)}</g>
 <g opacity=".78">${bridge(x,y-5,.81)+roof(nodes[0].sx,nodes[0].sy-8,.85,3)+roof(nodes[1].sx,nodes[1].sy-8,.64,2)+roof(nodes[3].sx,nodes[3].sy-8,.66)+roof(nodes[6].sx,nodes[6].sy-7,.69)+roof(nodes[8].sx,nodes[8].sy-9,.52)+roof(nodes[13].sx,nodes[13].sy-8,.68)+tree(t1,t2+5,1.145)+tree(nodes[11].sx,nodes[11].sy,.62)}</g>
 <g opacity=".75">${[[-7,384,1],[8,383,.75],[38,394,1.42],[72,378,.67],[87,387,.53],[113,385,.7],[524,389,.61],[560,373,.79],[590,388,1.03]].map(p=>tree(...p)).join('')}</g>
 ${outline('M264 60q7-4 12 1q5-8 14-7M276 68q6-3 10 1q5-6 12-6M244 42q6-2 9 1q2-5 9-5','none','#53665b',1.3)}`
 return {nodes,art}
}

