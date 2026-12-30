// A stitched chart of the four flight sectors. Positions use the same X/Z axes as the simulation.
(function(root){
'use strict';
root.LJChart=function($,p,sites,go){
 const names=['回天廊','悬霄宫','照川城','千岁林'],numerals='一二三四五',tabs=[],pins=[];
 let selected=0,guide=false;
 function button(parent,label,handler){
  const b=document.createElement('button');b.textContent=label;b.addEventListener('click',handler);
  $(parent).appendChild(b);return b
 }
 function pressed(el,test){el.setAttribute('aria-pressed',String(test))}
 function mode(a){
   guide=a;pressed($('jump'),!guide);pressed($('lead'),guide);
   $('how').textContent=a?'选景后跟随箭头飞行，途中可自由转向':'点地名直达，或选「引路」自己飞过去'
 }
 $('jump').addEventListener('click',()=>mode(false));
 $('lead').addEventListener('click',()=>mode(true));
 names.forEach((n,i)=>tabs.push(button('lands',n,()=>choose(i))));
 const pos=[[.492,.592],[.393,.19],[.826,.559],[.153,.596]];
 function choose(i){
   selected=i;tabs.forEach((b,j)=>{pressed(b,i===j);pressed(pins[j],j===i)});
   $('points').textContent='';
   for(let j=0;j<5;j++){
     let index=5*i+j,q=sites[index];
     const b=button('points','',()=>go(index,guide));
     b.setAttribute('data-site',String(index));
     const base=document.createElement('span'),sub=document.createElement('small'),n=document.createElement('i');
     n.textContent=numerals[j];base.textContent=q[0];sub.textContent=q[1];b.appendChild(n);b.appendChild(base);b.appendChild(sub);
     b.setAttribute('aria-label',q[0]+'，'+q[1])
   }
   refresh()
 }
 function refresh(){
   const c=$('silk'),w=c.clientWidth,h=c.clientHeight;
   if(!w||!h)return;
   const res=Math.min(2,window.devicePixelRatio||1),s=Math.min(w/430,h/283);
   c.width=Math.round(w*res);c.height=Math.round(h*res);
   const g=c.getContext('2d');g.scale(res,res);
   let seed=3791;
   const rand=()=>((seed=seed*16807%2147483647)/2147483647);
   const {sin,cos,PI}=Math;
   const bg=g.createLinearGradient(0,0,0,h);
   bg.addColorStop(0,'#19303f');bg.addColorStop(.5,'#415f64');bg.addColorStop(1,'#142b39');
   g.fillStyle=bg;g.fillRect(0,0,w,h);
   function path(a,col,width,fill){
     g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);
     if(fill){g.fillStyle=fill;g.fill()}
     if(col){g.strokeStyle=col;g.lineWidth=width;g.stroke()}
   }
   // Scalloped ridges of ink wash, with fine sunlit contours.
   for(let k=0;k<7;k++){
     const base=h*(.19+k*.148),a=[],b=[];
     for(let i=0;i<=180;i++){
       const x=i/180,t=x*22+13.4*k;
       const y=base-h*(.045*sin(t*.43)+.048*cos(t*.79)+.013*sin(t*4.62)+.031*Math.abs(sin(t*1.98))+.012*rand());
       a.push(x*w,y);b.push(x*w,y+h*.011+rand()*3)
     }
     const f=g.createLinearGradient(0,base-h*.14,0,base+h*.09);
     f.addColorStop(0,k<4?'rgba(12,39,48,.7)':'rgba(9,28,39,.83)');f.addColorStop(1,'rgba(21,46,50,.02)');
     path(a.concat([w,h,0,h]),null,0,f);path(a,'rgba(255,214,150,.35)',.7);path(b,'rgba(246,230,182,.12)',.5);
     for(let i=0;i<170;i++){
       const j=2*Math.floor(181*rand()),x=a[j],y=a[j+1];
       path([x,y,x-2-rand()*5,y+rand()*15],'rgba(249,226,170,.07)',.7)
     }
   }
   function river(){
     g.beginPath();g.moveTo(-9,h*.69);g.bezierCurveTo(w*.23,h*.89,w*.19,h*.46,w*.41,h*.63);
     g.bezierCurveTo(w*.6,h*.77,w*.67,h*.38,w*.8,h*.54);g.quadraticCurveTo(w*.86,h*.66,w*1.1,h*.49)
   }
   for(let k=0;k<3;k++){river();g.lineWidth=(14-5*k)*s;g.strokeStyle=['#75939340','#bbd3c87a','#dbd8b998'][k];g.stroke()}
   for(let i=1;i<4;i++){
     g.setLineDash([2,5]);g.beginPath();g.moveTo(w*.492,h*.592);
     g.quadraticCurveTo(w*(pos[i][0]+.492)*.53,h*(i===1?.31:.4),pos[i][0]*w,pos[i][1]*h);
     g.strokeStyle='#ffe4a1b0';g.lineWidth=1;g.stroke()
   }
   g.setLineDash([]);
   pos.forEach((v,i)=>{
     g.save();g.translate(v[0]*w,v[1]*h-3);g.scale(s,s);
     const gold=selected===i?'#ffe3a8':'#b3bdab',ink='#19313b';
     if(i===0||i===2){
       g.beginPath();g.arc(0,1,i?25:34,Math.PI,2*Math.PI);
       g.strokeStyle=gold;g.lineWidth=i?2:4;g.stroke();
       path([-44,0,44,0],gold,1);
       if(i===0){g.fillStyle='#e1a167';g.fillRect(-5,-31,10,12)}
     }
     if(i===3){
       for(let k=0;k<13;k++){
         const a=rand()*42-21,y=-24-rand()*18;
         path([0,0,-3,-14,a,y],gold,1);
         g.beginPath();g.ellipse(a,y,8+rand()*5,4+rand()*3,0,0,2*PI);
         g.fillStyle=ink;g.fill();g.strokeStyle=gold;g.lineWidth=.85;g.stroke()
       }
     }else{
       for(let k=-1;k<=1;k++){
         g.save();g.translate(k*25,(k?(i===0?-21:-4):i===1?-1:i?-23:-34));g.scale(k?.55:.85,k?.55:.85);
         for(let q=0;q<(k||i===0?1:i===1?3:2);q++){
           g.translate(0,-12);g.fillStyle=ink;g.fillRect(-13,0,26,12);
           for(let j=-12;j<=12;j+=6)path([j,0,j,11],gold,1);
           path([-20,-3,-16,-2,-5,-6,0,-11,6,-6,16,-2,20,-3,16,0,-17,0,-20,-3],gold,1.2,ink)
         }
         g.restore()
       }
     }
     g.restore()
   });
   const xx=Math.min(.96,Math.max(.04,.492+.056*p.x)),yy=Math.min(.95,Math.max(.05,.592+.072*p.z));
   g.save();g.translate(xx*w,yy*h);g.rotate(p.heading);g.shadowBlur=6;g.shadowColor='#00182e';
   path([0,-10,6,7,0,4,-6,7,0,-10],'#f6eacf',1.5,'#c75532');g.restore();
   g.fillStyle='#eddfc4';g.font='12px serif';g.fillText('北',18,23);
   path([24,30,21,39,24,37,27,39,24,30],'#efd3a3',.8,'#bb925d');
   if(h>170){g.font='12px serif';g.fillText('▲  当前位置',15,h-12)}
 }
 pos.forEach((a,i)=>{
   const b=button('pins',names[i],()=>choose(i));b.style.left=a[0]*100+'%';b.style.top=a[1]*100+'%';pins.push(b)
 });
 return {refresh:refresh,show:focus=>{
   let k=0,dist=Infinity;
   sites.forEach((a,i)=>{
     const d=Math.hypot(p.x-a[2],p.y-a[3],p.z-a[4]);
     if(d<dist){k=i;dist=d}
   });
   mode(false);choose(focus?0:Math.floor(k/5))
 }}
}
})(window);
