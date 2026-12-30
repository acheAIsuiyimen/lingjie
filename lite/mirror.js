function puzzleState(n){return {npc:n,angle:[2,3],step:0,tip:'',complete:false}}
function solve(p,i){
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

