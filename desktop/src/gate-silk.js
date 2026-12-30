// Paired bronze reliefs. Local coordinates are along the passage, height
// above the sill, and depth from the timber face. Both cranes fly outward.
const {sin,cos,PI,hypot}=Math
const bronze=0x976134,leaf=0xe4ac59,edge=0xf0c77a,ochre=0xb57c40,shade=0x724529
const reed=[[-1,0,.4],[-.72,.78,.86],[0,1,1.2],[.72,.78,1], [1,0,.4]]
const plume=[[-1,0,.28],[-.86,.52,.65],[-.23,.82,.91],[.05,1,1.13],[.58,.81,.94],[.91,.52,.75],[1,0,.35]]
const round=[[-1,0,.34],[-.91,.43,.64],[-.59,.83,.9],[0,1,1],[.59,.83,1.07],[.91,.43,.75],[1,0,.42]]
function curve(a,b,c,d,t){
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
export function doorInlay(b,s){
  const start=b.indices.length
  function point(u,v,h,color,ao,k){
    b.point([s*(8.915-h),642+v,-462.7+u],color,ao,u,v,k)
  }
  // Loft a rounded cast or a creased flight feather along a tapered spline.
  // The two outer flanks are sunk into the timber to avoid floating edges.
  function stroke(color,lift,path,profile=reed,steps=3,k=7,cap=.53){
    const line=[]
    for(let i=0;i<path.length-1;i++){
      const a=path[i-1]||path[i],p=path[i],q=path[i+1],d=path[i+2]||q
      for(let j=0;j<steps;j++)line.push(p.map((v,l)=>curve(a[l],v,q[l],d[l],j/steps)))
    }
    line.push(path.at(-1))
    b.grid(line.length-1,profile.length-1,(_,__,i,j)=>{
      const a=line[i-1]||line[i],c=line[i+1]||line[i],dx=c[0]-a[0],dy=c[1]-a[1]
      const [x,y,r]=line[i],[w,f,ao]=profile[j],offset=w*Math.max(.002,r)/(hypot(dx,dy)||1)
      const h=lift*Math.min(1,Math.max(.03,Math.sqrt(Math.max(0,r)/(cap*lift))))
      point(x-dy*offset,y+dx*offset,(h+.007)*f-.007,color,ao,k)
    })
  }
  function oval(x,y,a,c,turn,lift,color,k=7,n=20){
    const base=b.points.length/3
    const rim=[[1,-.006,.38],[.96,lift*.57,.62],[.78,lift*.83,1.04],[.45,lift*.96,1.01]]
    for(const [r,h,ao] of rim)for(let i=0;i<n;i++){
      const z=i*2*PI/n,u=a*r*cos(z),v=c*r*sin(z)
      point(x+u*cos(turn)-v*sin(turn),y+u*sin(turn)+v*cos(turn),h,color,ao+.065*sin(z),k)
    }
    const tip=b.points.length/3
    point(x,y,lift,color,1,k)
    for(let i=0;i<n;i++)for(let j=0;j<rim.length;j++){
      const p=base+j*n+i,q=base+j*n+(i+1)%n
      if(j===rim.length-1)b.indices.push(p,q,tip)
      else b.indices.push(p,q,p+n,q,q+n,p+n)
    }
  }
  function arc(x,y,r,w,lift,color,from,to,n){
    const line=[]
    for(let i=0;i<=n;i++){
      const a=from+(to-from)*i/n
      line.push([x+r*cos(a),y+r*sin(a),w*(.05+.95*Math.min(1,i*.6,(n-i)*.6))])
    }
    stroke(color,lift,line,reed,1)
  }
  // A thin halo breaks behind the wings and returns at the foot of the
  // cloud. Two open corner keys finish the long, quiet rail above the dado.
  arc(-.04,4.88,2.56,.033,.036,bronze,-.51,3.93,45)
  for(const j of [-1,1]){
    stroke(ochre,.041,[[.002*j,1.947,.012],[1.59*j,1.947,.022],[2.43*j,1.947,.026],[2.85*j,1.947,.026],
      [3.12*j,1.947,.026],[3.26*j,2.075,.026],
      [3.26*j,2.56,.026],[3.14*j,2.68,.026],[2.97*j,2.61,.026],[2.97*j,2.47,.021],[3.09*j,2.46,.002]])
    stroke(bronze,.026,[[2.69*j,2.083,.004],[2.96*j,2.083,.013],[3.12*j,2.16,.017],[3.13*j,2.33,.002]])
  }
  // Raised solar enamel on the east door, chased crescent on the west.
  const cx=1.51,cy=6.61
  oval(cx,cy,.658,.658,0,.076,s>0?0xb74e25:0x624933,8,30)
  arc(cx,cy,.673,.033,.091,leaf,-.34,5.965,36)
  if(s>0)oval(cx,cy,.524,.524,0,.108,ochre,7,28)
  else stroke(0xe8cf95,.131,[[1.21,7.09,.004],[1.04,6.86,.064],[1.026,6.53,.104],
      [1.2,6.25,.119],[1.52,6.14,.11],[1.81,6.21,.06],[2,6.45,.002]],round,4)
  // Two fine trailing legs beneath the folded tail.
  for(const j of [-1,1]){
    stroke(ochre,.066,[[-.64,4.19,.054],[-1.35,3.68+.061*j,.042],[-1.89,3.31+.083*j,.033],
      [-2.56,3.04+.11*j,.025],[-2.94,3.03+.13*j,.002]])
    stroke(leaf,.062,[[-2.47,3.09+.11*j,.021],[-2.71,2.93+.12*j,.018],[-2.87,2.9+.13*j,.002]])
  }
  for(let i=0;i<4;i++){
    const d=i/3
    stroke(i%2?ochre:bronze,.12+.009*i,[[-.34,4.42,.067],[-.86,4.28+.087*d,.19],
      [-1.57,4.01+.344*d,.112],[-2.05-.34*d,3.74+.62*d,.003]],reed)
  }
  // The far wing bends down. Tapered lobes catch the light individually
  // along one keel, with the shoulder covering the roots of the feathers.
  for(let i=0;i<8;i++){
    const t=i/7,a=t*1.93-.2,x=.62+1.43*cos(a),y=3.92-1.25*sin(a)
    stroke(i<3?ochre:bronze,.098+.004*i,[[.08,4.6,.052],[.41+.31*cos(a),4.04-.18*sin(a),.186],
      [.62+.92*cos(a),3.83-.71*sin(a),.166],[x,y,.004]],reed)
  }
  stroke(ochre,.151,[[.01,4.57,.023],[.51,4.24,.214],[.95,3.95,.187],[1.57,3.88,.003]],round)
  // Ten long primaries and a second course of overlapping coverts. The
  // long hooked leading edge runs continuously down to the breast.
  const tips=[[-1.38,7.87],[-1.93,7.57],[-2.36,7.23],[-2.72,6.81],[-2.95,6.34],
    [-3.03,5.87],[-2.97,5.42],[-2.76,5.01],[-2.43,4.72],[-2.03,4.51]]
  for(let i=9;i>=0;i--){
    const d=i/9,[x,y]=tips[i],u=-.8+.63*d,v=5.97-1.35*d
    stroke(i%3?ochre:0xc08845,.137-.019*d,[[u+.44,v-.26,.032],[u,v,.251],
      [u*.46+x*.54-.053,v*.46+y*.54-.175,.205],[x,y,.004]],plume)
  }
  for(let i=0;i<8;i++){
    const d=i/7,a=.11+1.13*d
    stroke(i%2?leaf:0xd09950,.17-.014*d,[[.09,4.82+.46*d,.018],
      [-.45,4.86+.8*d,.234],[-1.01-.39*cos(a),4.78+1.27*d,.167],[-.97-.8*cos(a),4.59+1.96*d,.003]],reed)
  }
  stroke(leaf,.195,[[-1.11,6.96,.005],[-.89,6.41,.119],[-.38,5.86,.221],[.019,5.57,.24],
    [.21,5.1,.217],[.22,4.56,.074]],round,4)
  // A single smooth neck joins the breast to a red crown and dark eye.
  stroke(0xd7a052,.222,[[-1.4,4.02,.006],[-.77,4.25,.275],[-.21,4.45,.412],[.28,4.52,.391],
    [.57,4.72,.238],[.81,5.11,.136],[1.13,5.39,.099],[1.43,5.55,.112],[1.71,5.61,.113]],round,4)
  stroke(edge,.238,[[-1.34,4.052,.003],[-.76,4.32,.066],[-.35,4.61,.062],[.04,4.79,.004]],reed,3,7,.12)
  stroke(ochre,.247,[[-.69,4.22,.003],[-.25,4.445,.037],[.08,4.66,.027],[.26,4.68,.002]],reed,3,7,.095)
  stroke(shade,.196,[[1.78,5.62,.077],[2.16,5.7,.05],[2.77,5.93,.003]],reed,3,7,.22)
  stroke(leaf,.211,[[1.72,5.661,.061],[2.16,5.741,.029],[2.77,5.93,.003]],reed,3,7,.14)
  oval(1.673,5.61,.235,.168,.21,.229,leaf)
  oval(1.635,5.732,.136,.051,.27,.231,0xd34d21,9,14)
  oval(1.774,5.642,.063,.059,0,.235,edge,7,12)
  oval(1.774,5.642,.048,.044,0,.242,0x352217,8,10)
  // Ruyi scrolls sit in front of the cloud foot and fade to hairlines.
  function cloud(x,y,w,r,flip=1,z=0){
    const draw=(color,h,p)=>stroke(color,h+z,p.map(([u,v,a])=>[x+u*w*flip,y+v*r,a*r]),reed,3,7,z?.113:.53)
    draw(ochre,.084,[[-1.45,-.12,.003],[-.84,-.06,.027],[-.39,.095,.061],[-.18,.34,.068],
      [.11,.37,.057],[.23,.23,.052],[.16,.103,.045],[.013,.112,.038],[-.017,.204,.02],[.072,.229,.002]])
    draw(leaf,.095,[[.176,.306,.006],[.34,.389,.048],[.553,.318,.053],[.606,.14,.049],
      [.807,.115,.039],[1.085,.177,.003]])
    draw(bronze,.048,[[-.78,-.214,.003],[-.185,-.113,.023],[.24,-.018,.049],[.711,-.058,.029],[1.38,.04,.003]])
  }
  cloud(-.49,2.47,1.67,1.14)
  cloud(2.24,4.41,.704,.806,-1)
  cloud(1.82,6.066,.776,.61,1,.068)
  // The wall is mirrored in X. Keep the lit faces pointing into the hall.
  if(s<0)for(let i=start;i<b.indices.length;i+=3){
    const k=b.indices[i+1];b.indices[i+1]=b.indices[i+2];b.indices[i+2]=k
  }
  // Drop the complete casting together beyond the close architecture tier.
  b.ranges.push(start,b.indices.length,.38)
}
