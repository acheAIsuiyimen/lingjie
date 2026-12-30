// Measured in display intervals. A single missed presentation (e.g. a
// camera cut) has no authority to change picture quality. Recovery is
// deliberately slower than entry so a 30/60 cadence cannot pump detail.
const ratios=[1,1,.90,.8125,.75]
export function frameBudget(){
 const health={width:0,height:0,scale:1,changes:0,minRatio:1,slowFrames:0,tier:0}
 let bin=0,n=0,late=0,veryLate=0,steady=0,pressure=0,hold=0
 let mode='',tier=0
 function interval(){bin=n=late=veryLate=0}
 function reset(){
   interval()
   steady=pressure=hold=tier=0
   Object.assign(health,{changes:0,minRatio:1,slowFrames:0,tier:0,scale:1})
 }
 function step(ms,s){
   const q=s.settings.quality
   const active=s.previewRide||s.started
   const newMode=active?(s.previewRide?'route/':'play/')+q:'off'
   if(newMode!==mode){mode=newMode;reset();return}
   if(!active||q==='native'||q==='low'||s.photo||s.forceMirror||s.view?.shot||!s.dt){
    interval();hold=pressure=steady=0
    if(tier){tier=0;health.tier=0;health.scale=1;health.changes++}
    return
   }
   if(!Number.isFinite(ms)||ms<=0||ms>450){interval();steady=pressure=0;return}
   if(ms>25)health.slowFrames++
   // Bound how far a lone outlier can shift an observation.
   bin+=Math.min(58,ms);n++;late+=+(ms>22);veryLate+=+(ms>38)
   if(bin<280||n<6)return
   const mean=bin/n,hard=veryLate>=.49*n
   const slow=late>=.39*n&&mean>22.2
   const smooth=mean<18.45&&late<=.10*n
   pressure=slow?pressure+bin:0;steady=smooth?steady+bin:0
   hold=Math.max(0,hold-bin)
   let next=tier
   // High always retains all scene pixels. Scale only the secondary
   // cloud integration grid while traversing in that preset.
   const limit=q==='auto'?ratios.length-1:1
   if(hold===0){
     if(hard||pressure>=540)next=Math.min(limit,tier+(hard&&tier===0?2:1))
     else if(steady>=(tier===1?4500:2780))next=Math.max(0,tier-1)
   }
   if(next!==tier){
     if(ratios[next]!==ratios[tier])health.changes++
     hold=next>tier?510:1320
     steady=pressure=0
     tier=next;health.tier=tier
     health.scale=ratios[tier];health.minRatio=Math.min(health.minRatio,health.scale)
   }
   interval()
 }
 return {health,step,reset}
}
