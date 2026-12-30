import {terrainViews} from './terrain-views.js'
import {valley} from './valley.js'
import * as T from 'three'
import {finishes,surfaceRelief} from './architecture-finishes.js'
import {rng} from './sky.js'
const V=T.Vector3,C=T.Color,smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
const {min,max,cos,sin,abs,hypot,floor,PI}=Math,tau=2*PI
// Wetlands fan out below the old tree. The west spit divides the shallows
// into two streams, one leading straight to the three arches.
function pathZ(x){return 9-(x-1170)*.28+1.6*sin((x-1170)*.118)}
export function groundHeight(x,z){
 // Outside the playable basin the river used to extend ruler-straight
 // to the horizon. Meander between the foothills, fading out before
 // the city. The closest changed column lies west of the flight bound.
 const remote=1-smooth(x,-2350,-1140)
 const ox=remote*(114*sin((x+1249)*.0052)+57*cos(.009*x))
 const scale=1+remote*(2.8+1.2*sin(x*.0044))
 const r=abs(z-ox)/scale,a=abs(x),f=hypot(x-1300,z)
 const hill=sin(x*.009+1)*11+sin(x*.026-z*.028)*4+cos(z*.01)*14+sin(z*.063+x*.033)*2
 const city=max(smooth(a,171,293),smooth(r,135,238))
 let y=(1.52+city*(43+hill+sin(x*.054+z*.011)*3))*smooth(r,16,88)
 if(a<179&&r<140)y=min(y,1.37)
 y-=2.5*(1-smooth(r,14,27))
 if(x>180)y-=3*(1-smooth(r,19,37))
 if(f<240){
   const elbow=sin(.063*x)*4+sin(.137*x-.127*z)*1.2
   const channel=abs(z-20-elbow)+.00165*(x-1280)**2
   const hillock=1+max(0,1.4+.1*hill+elbow*.22)*smooth(r,43,102)
   let bank=-3.1+(hillock+3.1)*smooth(channel,31,45)
   if(x>1140&&x<1242)bank=max(bank,.88-3*smooth(abs(pathZ(x)-z),1.7,5)-2*smooth(abs(x-1187),22,45))
   bank+=5*(1-smooth(hypot(x-1250,z+32),4,27))
   const fade=smooth(f,138,240)
   y=bank*(1-fade)+y*fade
 }
 if(remote>0){
   const terrace=smooth(r,18,82)
   y+=terrace*remote*(38+hill+15*sin(.0041*x-.0072*z)+9*cos(.018*z+.007*x))
 }
 if(z < -426 && a<320){
   const top=611+sin(.029*x)*4+cos(.031*z)*3
   y=max(y,top*smooth(-z,435+min(abs(x)*.135,12),475+min(abs(x)*.25,22))*(1-smooth(a,96,256)))
 }
 return y
}

// Batch fixed elements by valley. Winding is outward on both tubes and
// cliffs, so only vegetation needs double-sided shading.
class Batch{
 p=[];c=[];idx=[];uv=[];seams=[]
 pt(x,y,z,c,t=1,u=0,v=0){
  this.p.push(x,y,z);this.c.push(c.r*t,c.g*t,c.b*t);this.uv.push(u,v)
  return this.p.length/3-1
 }
 mesh(parent,material,name,cast=false,receive=true){
  const g=new T.BufferGeometry()
  for(const [k,a,n] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n))
  g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
  // A shared normal at both UV boundaries removes the lit seam on winding roots.
  if(this.seams.length){
   const a=new V(),b=new V(),N=g.attributes.normal
   for(const [i,n,steps] of this.seams)for(let j=0;j<=steps;j++){
    const v=i+j*(n+1)
    a.fromBufferAttribute(N,v).add(b.fromBufferAttribute(N,v+n)).normalize()
    N.setXYZ(v,a.x,a.y,a.z);N.setXYZ(v+n,a.x,a.y,a.z)
   }
   this.seams=[]
  }
  const m=new T.Mesh(g,material);m.name=name;m.castShadow=cast;m.receiveShadow=receive;parent.add(m)
  this.p=[];this.c=[];this.uv=[];this.idx=[]
  return m
 }
}
function surface(noise,season,bark=false){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{finishAtlas:{value:finishes()},...season})
  const vary='varying vec3 tPos; varying vec2 flow;\n'
  s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntPos=position;flow=uv;')
  const shape=bark?`
   // Whorls follow the arclength UV of each root. Deep fluting, plank-scale
   // splits and lichen have independent physical scales.
   vec2 grain=flow*vec2(.081,.016);
   vec4 curl=texture2D(finishAtlas,grain*.31);
   grain.x+=.114*curl.r+.041*curl.g;
   vec4 barkField=texture2D(finishAtlas,grain);
   vec4 rind=texture2D(finishAtlas,grain*vec2(2.82,1.91));
   vec4 pores=texture2D(finishAtlas,grain*vec2(9.,14.2));
   vec2 projectedUV=tPos.xz+vec2(.52,.74)*tPos.y;
   vec4 stain=texture2D(finishAtlas,projectedUV*.11);
   vec4 lichen=texture2D(finishAtlas,projectedUV*.67);
   float groove=sin(grain.x*46.+barkField.r*3.6+curl.b);
   float cleave=(1.-smoothstep(.0,.25,abs(groove)))*(1.-smoothstep(.6,1.5,fwidth(flow.x)));
   float layer=.49*barkField.b+.31*rind.b+.2*pores.b;
   float relief=layer+.12*groove-.26*cleave;
   float cleft=(1.-smoothstep(.03,.12,rind.a))*smoothstep(.37,.68,stain.r);
   float patina=stain.r*.64+.36*lichen.g;
   float sunnySide=dot(normalize(vNormal),viewMatrix[1].xyz);
   float moss=smoothstep(.27,.74,patina+sunnySide*.42);
   float light=.62+.69*curl.r+.31*sunnySide;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.13,.058)*(.48+patina),.75*moss);
   diffuseColor.rgb*=light*clamp(.33+1.3*relief+.32*(barkField.a-.52)+.23*(lichen.a-.52),.23,1.76);
   float elevation=.085*barkField.b+.013*rind.b+.002*pores.b-.068*cleave+.068*groove+.003*lichen.a;
   vec2 along=flow*vec2(.21,.043)+vec2(curl.r*.38+.07*barkField.r,.06*rind.r);
   vec4 fibre=texture2D(finishAtlas,along);
   float split=(1.-smoothstep(.11,.39,fibre.b))*smoothstep(.21,.38,rind.r);
   float raised=smoothstep(.54,.83,fibre.b+.21*(rind.a-.47));
   float damp=1.-smoothstep(-.15,3.7,tPos.y+stain.r);
   float climb=smoothstep(.48,.67,.61*stain.r+.22*lichen.g+.17*curl.r+.14*sunnySide+.13*damp);
   diffuseColor.rgb*=mix(vec3(.84,.9,.93),vec3(1.41,1.18,.9),raised)*(1.-.62*split);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.19,.048)*(.24+.88*lichen.r),.71*climb);
   diffuseColor.rgb*=1.-.32*damp;
   elevation+=.063*(fibre.b-.44*split)+.011*raised+.018*climb;
   float breakLight=smoothstep(.45,.67,.38*lichen.r+.41*stain.r+.21*curl.r);
   totalEmissiveRadiance+=vec3(.42,.256,.065)*uSunlit*breakLight*(.12+.37*climb+.38*raised)*(1.-split)*smoothstep(-.4,.51,sunnySide);
   float finishRoughness=.93-.21*damp-.097*patina-.21*uWet;
   vec3 toShaft=tPos-vec3(1280.,62.,20.);
   vec3 rayAxis=normalize(vec3(-17.,-64.,-32.));
   float shaft=length(toShaft-dot(rayAxis,toShaft)*rayAxis);
   totalEmissiveRadiance+=vec3(.42,.224,.073)*(1.-smoothstep(3.2,12.,shaft))*(.47+.8*patina+.56*layer)*uSunlit;
   float path=tPos.z-.24*(tPos.y-20.)-.26*(tPos.x-1230.);
   float sunStripe=exp(-.010*path*path)*smoothstep(5.,17.,tPos.y)*(1.-smoothstep(36.,55.,tPos.y));
   float drifts=.39+.61*smoothstep(.35,.69,curl.r*.64+.36*stain.g);
   float splinter=sin(flow.x*4.3+curl.g*9.)*.05+.91;
   totalEmissiveRadiance+=uSunlit*vec3(.66,.387,.121)*sunStripe*drifts*splinter*(.32+.63*moss);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.078,.107,.033)*(.68+.67*stain.g),moss*.5);
   totalEmissiveRadiance+=vec3(.96,.42,.09)*cleft*cleft*uSap*smoothstep(.57,.83,patina);
  `:`
   // The cliff's vertical cleavage crosses its horizontal sedimentation.
   // The smaller, wet river stones are mapped in world metres as well.
   vec2 rockUV=tPos.xz+vec2(.79,-.68)*tPos.y;
   vec4 large=texture2D(finishAtlas,rockUV*.061);
   vec4 chips=texture2D(finishAtlas,rockUV*.353);
   vec4 grit=texture2D(finishAtlas,rockUV*1.23);
   float terraceRock=step(.5,flow.y)*(1.-step(1.5,flow.x));
   float cliffFront=1.-smoothstep(.19,.87,dot(normalize(vNormal),viewMatrix[1].xyz));
   vec2 stratum=vec2(tPos.x*.78-tPos.z*.72,tPos.y+.142*tPos.z-.13*tPos.x);
   vec4 fold=texture2D(finishAtlas,stratum*vec2(.0036,.0093));
   vec2 offset=vec2(fold.r*.019+.005*large.r,fold.g*.014+large.r*.007);
   vec4 seam=texture2D(finishAtlas,stratum*vec2(.007,.00145)+offset);
   vec4 layer=texture2D(finishAtlas,stratum.yx*vec2(.0057,.00084)+offset*.5);
   float foldAO=.61*seam.b+.28*layer.b+.11*fold.g;
   float plane=smoothstep(.18,.67,foldAO);
   float cliffTone=.64+.32*fold.r+.57*(seam.a-.54)+.46*(plane-.36)+.17*(layer.a-.48);
   float fracture=1.-smoothstep(.025,.21,seam.a);
   float fissure=1.-smoothstep(.08,.31,layer.b);
   float wet=smoothstep(-.21,.42,.29-tPos.y+large.r*.24);
   float smallRock=step(1.5,flow.x);
   float powder=.84+.29*chips.r+.18*(grit.g-.48)+.32*(chips.a-.51)+.16*(grit.a-.53);
   float relief=large.r+.25*chips.g;
   float elevation=.0043*chips.a+.00191*chips.g+.00046*grit.g+.00045*grit.a+.012*large.r;
   float finishRoughness=.89-.19*chips.r-.27*max(wet,uWet);
   vec3 hue=diffuseColor.rgb;
   float moss=smoothstep(.42,.77,.62*large.r+.31*chips.r+.17*grit.a+wet*.14);
   hue=mix(hue,vec3(.049,.088,.042),moss*.74);
   hue*=.82+.45*large.r;
   if(terraceRock>.5){
     float cut=cliffFront*(.36*fracture+.22*fissure);
     hue*=max(.32,cliffTone-cut);
     hue*=mix(vec3(.74,.88,.98),vec3(1.13,1.05,.95),smoothstep(.23,.61,fold.r));
     elevation+=(fold.r*.69+.26*seam.b+.67*seam.a+.41*layer.b-.42*fracture-.51*fissure)*cliffFront;
     float canopy=smoothstep(.41,.79,large.r+.37*plane-.54*cliffFront);
     hue=mix(hue,vec3(.033,.069,.048)*(.34+.92*fold.r),canopy*.68);
   }else if(smallRock>.5){
     float fault=1.-smoothstep(.035,.19,large.a);
     hue*=(1.-fault*.46)*(.56+.72*flow.y+.18*large.r);
     elevation-=.009*fault;
     if(tPos.x>1142.&&tPos.x<1265.&&tPos.y<10.){
       vec2 skyUV=rockUV*vec2(.24,.143)+.011*vec2(sin(.61*uPhase),cos(.48*uPhase));
       vec4 gap=texture2D(finishAtlas,skyUV);
       vec4 leaf=texture2D(finishAtlas,skyUV*3.15+vec2(.009,.015)*sin(uPhase));
       float sunspot=smoothstep(.485,.594,.43*gap.r+.32*leaf.r+.17*large.r+.08*grit.g);
       float crown=smoothstep(.38,.76,flow.y)*(1.-.5*fault);
       float edge=smoothstep(.4,.68,grit.a+.25*chips.r);
       hue*=.69+.33*sunspot;
       totalEmissiveRadiance+=vec3(.76,.48,.196)*uSunlit*sunspot*crown*(.49+.42*edge);
     }
     finishRoughness=.853-.12*chips.r-.15*wet-.19*uWet;
     float fleck=smoothstep(.39,.62,large.r+.2*grit.g);
     hue=mix(hue,vec3(.045,.075,.028),fleck*.28*(1.-flow.y));
   }else{
     hue*=.85+.25*fold.r+.33*(grit.a-.52);
     float groundMask=smoothstep(.36,.69,large.r*.67+chips.a*.39);
     hue=mix(hue,vec3(.032,.074,.036),.64*groundMask);
   }
   diffuseColor.rgb=hue*powder*mix(vec3(.46,.61,.56),vec3(1.),1.-wet);
   diffuseColor.rgb*=1.-.14*uWet;
  `
  s.fragmentShader=vary+surfaceRelief+'uniform float uFrost,uSap,uSunlit,uWet,uPhase;uniform vec3 uPeakAir;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+shape)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finishRoughness,.28,.96);')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    ${bark?'':`
    vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    normal=normalize(mix(normal,facet,.21*step(.5,flow.y)));
    `}
    float top=dot(normal,viewMatrix[1].xyz);
    normal=reliefNormal(normal,-vViewPosition,elevation,1.94);
    float cover=uFrost*smoothstep(.32,.88,top+relief*.37)*smoothstep(.05,2.3,tPos.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.78,.86),cover);
   `)
   .replace('#include <fog_fragment>',`
   #ifdef USE_FOG
    float depthFog=fogDensity*vFogDepth;
    float air=1.-exp(-depthFog*depthFog);
    float ridge=smoothstep(40.,570.,tPos.y)*smoothstep(250.,780.,vFogDepth);
    vec3 mist=fogColor*mix(vec3(1.),vec3(.83,.88,.96),ridge);
    float angle=normalize(tPos-cameraPosition).y;
    mist=mix(mist,uPeakAir,smoothstep(.14,.61,angle)*smoothstep(2.,4.9,depthFog)*.89);
    // The original distant foothills flatten into sky blue. Preserve
    // the west silhouettes in clear air, then close them in real fog.
    ${bark?'':`
    if(flow.y>1.5){
      float distanceLayer=smoothstep(1450.,3370.,vFogDepth);
      float closeMist=smoothstep(2.2,4.,depthFog);
      air*=mix(.76+.23*distanceLayer,1.,closeMist);
      mist*=vec3(.87,.932,.98);
    }`}
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mist,air*(.974-.1*ridge));
   #endif
   `)
 }
 mat.customProgramCacheKey=()=>bark?'tree-rills':'karst-beds'
 return mat
}
function land(scene,mat){
 const b=new Batch(),xs=[],zs=[],H=[]
 for(let x=-4400;x<4750;x+=x< -500||x>1650?192:x>200&&x<1080?27:x>1140&&x<1410?4:14)xs.push(x)
 for(let z=-4100;z<4400;z+=abs(z)>800?193:abs(z)<79?4:z<-420&&z>-500?5:15)zs.push(z)
 const w=xs.length
 for(let j=0;j<zs.length;j++)for(let i=0;i<w;i++){
  let x=xs[i],z=zs[j],y=groundHeight(x,z)
  const c=new C(0x41594b).lerp(new C(0x776f62),smooth(y,10,94)).lerp(new C(0x595358),smooth(y,120,280))
  if(x>1090&&abs(z)<100)c.lerp(new C(0x455c42),.7)
  let t=b.pt(x,y,z,c,.92+.08*sin(x*.062+z*.28));H.push(y)
  if(i&&j)b.idx.push(t-w-1,t-1,t,t-w-1,t,t-w)
 }
 b.mesh(scene,mat,'山麓与汀岸')
 function below(a,x){
  let i=0,j=a.length-1
  while(i+1<j){const k=(i+j)>>1;if(a[k]<=x)i=k;else j=k}
  return i
 }
 // Sample the actual triangles. Sampling the analytic height function on
 // coarsened distant terrain leaves visible, floating tree trunks.
 return (x,z)=>{
  const i=below(xs,x),j=below(zs,z),k=i+j*w
  const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j])
  return H[k]*(1-max(u,v))+H[k+w+1]*min(u,v)+(u>v?H[k+1]*(u-v):H[k+w]*(v-u))
 }
}

// A procedural leaf atlas with small gaps between the sprays. Four inclined
// branches through each crown give it volume from both the sky and the ground.
let leafMap
function foliageAtlas(){
 if(leafMap)return leafMap
 if(typeof document==='undefined')return null
 // A crown is built from angled swags, not a solid disc. Fine twig tips
 // break the contour and a second brush stroke catches the light on each leaf.
 const cvs=document.createElement('canvas'),s=768;cvs.width=cvs.height=s
 const g=cvs.getContext('2d'),r=rng(85)
 g.lineCap='round'
 const shades=Array.from({length:256},(_,k)=>'rgb('+k+','+k+','+k+')')
 function blade(x,y,a,l,shade){
   const dx=l*cos(a),dy=l*sin(a),u=-dy*.39,v=dx*.39
   g.fillStyle=shades[shade]
   g.beginPath();g.moveTo(x,y)
   g.quadraticCurveTo(x+dx*.45+u,y+dy*.45+v,x+dx,y+dy)
   g.quadraticCurveTo(x+dx*.45-u,y+dy*.45-v,x,y);g.fill()
   g.beginPath();g.moveTo(x,y)
   g.fillStyle=shades[Math.min(255,shade+32)]
   g.quadraticCurveTo(x+dx*.45+u,y+dy*.45+v,x+dx,y+dy);g.fill()
 }
 const branch=(x,y,u,v,w,c)=>{
   g.strokeStyle=shades[c];g.lineWidth=w
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+u)/2,(v+y)*.5+13,u,v);g.stroke()
 }
 for(let i=0;i<37;i++){
   const a=i*2.4,d=Math.sqrt(r()),x=380+267*cos(a)*d,y=393+200*sin(a)*d-68*abs(cos(a)*d)
   const tilt=(r()-.5)*.8
   branch(379,469,x,y,3.6,60)
   for(let j=0;j<11;j++){
     const t=j*2.4,rad=Math.sqrt(r()),X=x+cos(t)*rad*77,Y=y+sin(t)*rad*82
     const shade=clamp(.3-.37*(Y/s-.57)+r()*.33-.15*sin(t)*rad,.14,.88)
     branch(x,y,X,Y,1.8,85)
     for(let k=0;k<28;k++){
       const angle=k*2.4+tilt,q=Math.sqrt(r()),U=X+cos(angle)*q*30,V=Y+sin(angle)*q*33
       const l=13+19*r(),c=floor(clamp(shade+.18*r()-.17*q*sin(angle),.18,.95)*255)
       blade(U,V,angle+tilt,l,c)
     }
   }
 }
 const map=new T.CanvasTexture(cvs);map.anisotropy=2;leafMap=map
 return map
}
function sprigGeometry(){
 const p=[],n=[],uv=[],indices=[]
 // Three small sprays sit at different depths along the branch. Billboarding
 // only the outer leaves keeps crowns full and avoids crossed plane seams.
 for(let j=0;j<3;j++){
  const a=j*2.4
  for(let i=0;i<4;i++){
   const X=i%2,Y=floor(i/2)
   p.push(.38*cos(a),.18*sin(a+.7),.39*sin(a));uv.push(X,Y)
   n.push(X-.5,Y-.5,.78)
  }
  const l=j*4;indices.push(l,l+1,l+2,l+2,l+1,l+3)
 }
 let g=new T.BufferGeometry()
 for(let [key,list,count] of [['position',p,3],['normal',n,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(list,count))
 g.setIndex(indices);return g
}
export function leafSprays(season){
 const mat=new T.MeshLambertMaterial({map:foliageAtlas(),alphaTest:.37,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,season)
  s.vertexShader='uniform float uPhase,uWind;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   float w=length(instanceMatrix[0].xyz),h=length(instanceMatrix[1].xyz);
   vec2 corner=uv*2.-1.;
   float above=abs(viewMatrix[1].z);
   vec3 root=instanceMatrix[3].xyz;
   float a=root.x+root.z*2.37+position.y*12.;
   float gust=sin(root.x*.17+root.z*.11+uPhase)+.46*sin(uPhase*2.6+a);
   vec2 delta=corner*vec2(w,mix(h,w,above*.64))*(.83+.097*sin(a));
   float flex=uv.y*(.033+.078*uWind)*gust;
   delta.x+=w*(corner.y*.17*sin(a)+flex);
   delta.y+=corner.x*h*.27*cos(a)+w*flex*.36;
   delta.y+=w*.091*sin(a*3.14);

   mvPosition.xy+=delta;
   gl_Position=projectionMatrix*mvPosition;
   vNormal=normalize(vec3(corner.x*.73,corner.y*.56+.09,.59)+viewMatrix[1].xyz*.73);
  `)
  s.fragmentShader='uniform float uFrost;\n'+s.fragmentShader
    .replace('#include <fog_fragment>','#include <fog_fragment>\n #ifdef USE_FOG\n gl_FragColor.rgb*=1.-.23*smoothstep(415.,990.,vFogDepth);\n #endif')
    .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(vec3(.49,.69,.67),vec3(1.32,1.26,.96),smoothstep(.1,.93,vMapUv.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.78,.85),uFrost*smoothstep(.63,.96,vMapUv.y)*.9);')
 }
 return {mat,crown:sprigGeometry()}
}
function grove(scene,season){
 const {mat,crown}=leafSprays(season),trunk=new T.CylinderGeometry(.32,1,1,4,1,true)
 const plain=new T.MeshLambertMaterial({color:0x42372b}),tmp=new T.Object3D()
 plain.onBeforeCompile=s=>{
  s.uniforms.finishAtlas={value:finishes()}
  s.vertexShader='varying vec2 cambium;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cambium=uv;')
  s.fragmentShader='varying vec2 cambium;uniform sampler2D finishAtlas;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 marks=texture2D(finishAtlas,cambium*vec2(1.,.76));
    diffuseColor.rgb*=(.5+.68*marks.b+.39*marks.r)*(.32+.65*smoothstep(.0,.26,cambium.y));
  `)
 }
 const bent=new T.CylinderGeometry(.22,1,1,8,4,true)
 {
  const p=bent.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)+.5,x=p.getX(i),z=p.getZ(i)
    const t=1+.08*sin(3*Math.atan2(x,z)+y*3.2),f=1+.93*(1-y)**6
    p.setXYZ(i,x*t*f+.78*sin(4*y)*y,y-.5,z*t*f-.47*sin(5*y))
  }
  bent.computeVertexNormals()
 }
 const crownList=[],stemList=[]
 function add(x,y,z,w,h,d,a,c,tilt=0){
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(.048,a,tilt)
  tmp.updateMatrix();(c?crownList:stemList).push([tmp.matrix.clone(),c])
 }
 function flush(label,shadow=false,parent=scene){
  const items=[]
  for(const [list,geom,material] of [[stemList,shadow?bent:trunk,plain],[crownList,crown,mat]]){
   if(!list.length)continue
   const im=new T.InstancedMesh(geom,material,list.length)
   list.forEach(([m,c],i)=>{im.setMatrixAt(i,m);if(c)im.setColorAt(i,c)})
   im.name=label+(list===stemList?' · 枝':' · 叶');im.receiveShadow=shadow;im.castShadow=shadow
   parent.add(im);items.push(im);list.length=0
  }
  return items
 }
 return {add,flush}
}

function ranges(scene,r,mat,trees,ground,obstacles){
 const b=new Batch(),erosion=rng(22563)
 // Horizontal fault ledges and the exposed outsides of broken rock blades.
 // The same rock mass carries all its facets. The bases turn in below
 // ground so the edge remains continuous when viewed from underneath.
 function fault(x,z,y,h,R,shift,lean,detail=0){
   const n=detail?10:7,seed=erosion()*tau
   const sk=detail?[0,.31,.47,.49,.71,.86,.87,.953,.994,1]:[0,.56,.73,.76,.987,1]
   const scales=detail?[1.48,1.29,1.22,1.08,1.08,.94,.85,.79,.59,.001]:[1.36,.96,.83,.78,.57,.002]
   const col=new C(0x867969).lerp(new C(0x485460),erosion()*.82)
   for(let j=0;j<sk.length;j++)for(let i=0;i<n;i++){
     const a=i*tau/n,t=sk[j]
     const fold=.89+.19*cos(a*3+seed)+.07*sin(a*6+.4+seed)
     const w=R*scales[j]*(fold+.072*cos(t*9.6+a+seed))
     const X=x+cos(a)*w+t*shift,Z=z+sin(a)*w*.83+t*lean
     const Y=y+h*t+w*t*(.31*cos(a+seed)+.12*cos(3*a+seed)+.17*sin(t*13+seed))
     const light=(.48+.56*t)*(.9+.21*cos(a*3+seed))*(j>0&&sk[j]-sk[j-1]<.02?.59:1)
     const q=b.pt(X,Y,Z,col,light,1,1),u=q+(i===n-1?1-n:1)
     if(j)b.idx.push(q-n,q,u,u,u-n,q-n)
   }
 }
 function pine(x,y,z,h,visible=true){
  const a=r()*tau,c=new C(0x14443d).lerp(new C(0x71904c),r()*.53)
  const lean=[r(),r(),r()]
  if(!visible)return
  trees.add(x,y+.29*h,z,.046*h,h,.043*h,a,null,.13)
  for(let i=0;i<3;i++){
   const dx=h*(.22-.106*i),f=.44-.085*i
   trees.add(x+cos(a+i*2)*dx,y+h*(.44+i*.18),z+sin(a+i*2)*dx,h*f,h*.235,h*f,a+i*2,c.clone().multiplyScalar(.75+i*.32),lean[i]*.23-.1)
  }
 }
 // Recess both the summit and the secondary cliffs into the river valley.
 // Apply this only after the high-ridge test so the generator consumes
 // the same seeds and the other mountains and pines retain their positions.
 const valleyScale=(x,z)=>z>209&&x<612&&x>-2730 ? .12+.88*smooth(abs(x+554),919,1861):1
 // Individually fluted limestone towers. Secondary shared fractures and
 // changing strata stop the horizon reading as an array of smooth cones.
 function karst(x,z,h,rad,stone,base,rx,n=14,detail=true,visible=true){
  h*=valleyScale(x,z)
  if(x< -175&&z< -70)h*=.93
  const phase=r()*tau,dx=(r()-.5)*rad*.67,dz=(r()-.5)*rad*.74
  const ns=detail?[0,.14,.29,.34,.61,.66,.81,.88,.946,.975,.995,1]:[0,.36,.71,.86,.94,.99,1]
  const ss=detail?[1.61,1.17,1.04,.89,.84,.72,.69,.57,.46,.29,.14,.002]:[1.72,.98,.79,.56,.33,.16,.003]
  const col=new C(stone),shade=new C(0x345142)
  const summit=[],rise=.015+.074*r(),steep=.65+r()*.53
  for(let j=0;j<ns.length;j++)for(let k=0;k<n;k++){
   let a=k*tau/n,f=ns[j]
   const folds=sin(a*4+phase+f*.67)*.12+sin(a*7-phase)*.089+sin(a*3-2*phase-f)*.09+sin(a*5+2*phase)*.075
   const half=rad*(.91+folds+.13*r())*ss[j]**steep
   const shear=sin(phase+f*9)*sin(PI*f)*.16
   const X=x+cos(a)*half*rx+dx*f+rad*shear,Z=z+sin(a)*half+dz*f-rad*shear*.59
   const Y=base+h*(f+(sin(a*3+phase)+cos(a-phase)*1.15)*rise*min(f,1.06-f)*ss[j]+.011*(r()-.5)*f*ss[j])
   const green=clamp((f-.89)*9+(folds-.04)*.63,0,.89)
   const c=col.clone().lerp(shade,green)
   const tone=(.66+folds*.9+r()*.24)*(.74+.43*f)
   if(visible){
    const q=b.pt(X,Y,Z,c,tone,1,1),u=q+(k===n-1?1-n:1)
    if(j)b.idx.push(q-n,q,u,u,u-n,q-n)
   }
   if(detail&&j===ns.length-3&&k%3===0)summit.push([X,Y,Z])
  }
  for(const [X,Y,Z] of summit)if(r()<.69){
   const hTree=min(26,3+r()*rad*.21)
   pine(X,Y-hTree*.08,Z,hTree,visible)
  }
 }
 const ridge=(x,z,h,rad,base,rx,count,stone=0x716d68,cliffScale=1)=>{
  karst(x,z,h,rad,stone,base,rx,18)
  if(h>123&&abs(z)>224&&abs(z)<890){
   const a=erosion()*tau
   const R=rad*(.21+.23*erosion())
   fault(x+rad*.54*cos(a),z+rad*.65*sin(a),base,h*cliffScale*(.69+erosion()*.52),R,-R*.83,R*.31)
  }
  for(let k=0;k<count;k++){
   const a=k*2.4+.6,s=rad*(.66+r()*.32)
   karst(x+s*cos(a)*rx,z+s*sin(a),h*(.43+.55*r()),rad*(.17+.32*r()),stone,base,rx,9,false)
  }
 }
 for(let i=0;i<146;i++){
  let angle=r()*tau,rad=1120+r()*1820,x=480+cos(angle)*rad,z=sin(angle)*rad
  if(hypot(x-1300,z)<500||abs(z)<280)continue
  karst(x,z,225+r()**2*675,96+r()*189,0x697682,-35,.93,10,false)
 }
 // Stepped shoulders for the two temple mountains framed by the orbital
 // cloister. The same coordinates are used by the summit terraces.
 const crags=[
  [-289,742,861,61],[-373,668,808,61],[-328,624,767,53],
  [-443,655,740,48],[-417,606,681,39],[-261,672,798,53],
  [-190,689,734,47],[-151,668,663,42],[-244,582,583,51],
  [-352,558,651,56],[-1097,474,753,64],[-1033,431,686,49],
  [-977,470,649,44],[-1082,376,648,41],[-1004,381,583,51],
  [-956,431,526,43],[-1159,422,721,53],[-1162,373,583,38]
 ]
 for(const [x,z,h,a] of crags)fault(x-16,z+18,-86,42+h*.052,a,16,-18,1)
 // The west side is exposed above the clouds in the travelling view.
 // Interlocking buttresses all begin below the valley. They sit entirely
 // outside the flight bounds, use no terrain RNG, and share the ridge draw.
 const stone=new C(0x777a79),forest=new C(0x3b5644)
 const blades=[
  [-2512,1247,672,231],[-2600,1309,621,185],[-2560,1496,519,229],
  [-2360,1141,527,191],[-2338,1274,451,150],[-2248,980,615,152],
  [-2157,997,545,101],[-2149,915,516,129],[-2126,1078,431,98],
  [-2045,805,477,139],[-2116,737,523,91],[-2314,704,612,118],
  [-1947,883,332,126],[-1887,936,287,102],[-1871,855,317,73],
  [-1815,868,279,99],[-1929,737,428,84],[-2018,682,407,114],
  [-2021,538,445,92],[-2135,484,515,198],[-2056,367,473,105],
  // Descending toes link the high shoulder to the river's rolling
  // horizon. Their depth overlaps the distant base at grazing angles.
  [-2255,1397,324,213],[-2086,1312,274,196],[-1964,1262,242,173],
  [-1880,1223,212,158],[-1774,1173,186,126],[-1657,1078,164,129]
 ]
 const strata=[0,.29,.42,.64,.69,.782,.86,.899,.956,.98,1]
 for(const [x,z,h,a] of blades){
  const count=h<350?8:9
  const phase=x*.59+z*.131,shift=a*.58*sin(phase),tilt=.085*cos(phase)
  for(let j=0;j<strata.length;j++)for(let i=0;i<count;i++){
   const u=strata[j],ang=tau*i/count,f=cos(ang+phase)
   const split=.145*sin(3*ang+phase+u*.32)+.097*cos(4*ang-1.1*phase-u)
   const r=a*(1+split)*[1.71,1.24,1.1,.805,.83,.65,.52,.42,.328,.136,0][j]
   const xx=x+r*cos(ang)+shift*u,zz=z+r*.94*sin(ang)-.29*shift*u
   const yy=-25+(h+25)*u+r*(tilt*f+.24*split+.036*sin(phase+u*9))*u
   const light=(.69+.39*u+split*1.32)*(j===4||j===7?.66:1)
   const hue=stone.clone().lerp(forest,smooth(u+.19*f,.69,1))
   const p=b.pt(xx,yy,zz,hue,light,1,2),next=p+(i===count-1?1-count:1)
   if(j){b.idx.push(p-count,p,next-count);if(j!==strata.length-1)b.idx.push(next-count,p,next)}
  }
 }
 // Cull buried triangles only on the non-collidable horizon. The main
 // heightfield stays above -3.1 everywhere, and above 10 on the western
 // uplands (x<-560 and z>500). All three vertices must be underground.
 let cursor=0
 for(let i=0;i<b.idx.length;i+=3){
  let high=-Infinity,east=-Infinity,south=Infinity
  for(let j=0;j<3;j++){
   const k=3*b.idx[i+j]
   high=max(high,b.p[k+1]);east=max(east,b.p[k]);south=min(south,b.p[k+2])
  }
  if(high< -4||(east< -560&&south>500&&high<9))continue
  b.idx[cursor++]=b.idx[i];b.idx[cursor++]=b.idx[i+1];b.idx[cursor++]=b.idx[i+2]
 }
 b.idx.length=cursor
 b.mesh(scene,mat,'远山',false,false)
 for(const sign of [-1,1]){
  for(let i=0;i<59;i++){
   let x=-690+r()*2690,z=sign*(276+r()*590)
   if((z<0&&x<260&&x>-260)||(abs(x+580)<230&&z>0))continue
   let h=76+r()**3*(z<0?510:340)
   ridge(x,z,h,41+r()*82,-12,.74+r()*.54,2,0x626b67,valleyScale(x,z))
  }
  b.mesh(scene,mat,'照川群峰',false,false)
  trees.flush('苍松')
 }
 for(let sign of [-1,1])for(let i=0;i<26;i++){
  let x=sign*(90+r()*226),z=-396-r()*305
  if(abs(x)<112&&z>-447)continue
  ridge(x,z,(i%5===0?312:429)+r()*152,28+r()*46,-19,1.03,2,0x675f59)
 }
 for(let i=0;i<19;i++){
  let x=i*10-90,z=-458-abs(x)*.12
  karst(x,z,587+r()*29,14,0x7b7061,0,1.3,14,true,abs(x)>64)
 }
 // A single broken wall carries the two sluices to the bed of the valley.
 // The top passes into the masonry. Sloping courses remain continuous under
 // the water ribbons even where the cliff face turns out of direct light.
 const levels=[-16,61,98,147,183,186,235,264,279,282,308,338,362,389,402,405,
   416,433,449,453,479,489,492,501,509,522,533,535,546,555,561,563,572,582,
   586,587,595,598,603,607,608,613,618,623,626,629,635]
 const nx=94,stoneBase=new C(0x645f58)
 for(let j=0;j<levels.length;j++)for(let k=0;k<=nx;k++){
  const x=(k/nx-.5)*196,H=levels[j]
  const y=H+(H<622?1:0)*(.79*sin(x*.52)+1.19*sin(x*.18)+.73*cos(x*.22+H*.064))
  const X=x+.42*cos(H*.13+x*.9)+.28*sin(x*.17+H*.03)
  const water=-454.54+53.54*Math.sqrt(max(0,(632.4-y)/636))
  const strata=sin(x*.63+y*.012)+.61*cos(x*1.4-y*.08)+.42*sin(.41*y+.93*x)
  const breakAt=[5,9,15,19,22,27,31,35,39].includes(j)
  const step=breakAt?-2.7:0
  let z=-446+min(1,(620-y)/235)*6+strata+step+.8*sin(x*.16-y*.1)
  z-=smooth(abs(X),65,98)*27
  if(abs(X)<48)z=min(water-2.11,z)
  if(abs(X)<12.1&&y>511&&y<554)z=min(z,-441.5)
  z=min(z,-438-17*smooth(y,597,628)-4*smooth(y,629,635))
  const shade=(breakAt?.54:1)*clamp(.92+strata*.091+.07*cos(.46*y),.49,1.31)
  const idx=b.pt(X,y,z,stoneBase,shade,1,1)
  if(k&&j)b.idx.push(idx-nx-2,idx-nx-1,idx,idx-nx-2,idx,idx-1)
 }
 for(const s of [-1,1]){
  // Broad, sheared buttresses with broken flat ledges. A few outcrops bear
  // pines and split the outline without competing with the central roundel.
  for(let i=0;i<13;i++){
   const X=35+i*4.16,R=8.7+erosion()*8.4
   const top=477+erosion()*126
   fault(s*X,-448-erosion()*9,-9,top+9,R,s*(.3+erosion())*6,8*erosion(),1)
  }
  for(let j=0;j<12;j++){
   const X=s*(44+erosion()*33),R=6.1+erosion()*7.3
   const y=397+erosion()*171
   fault(X,-445,74,y-74,R,s*7,11,1)
   const scale=4+erosion()*6
   const tx=X+s*7,tz=-434
   trees.add(tx,y+scale*.19,tz,.051*scale,scale,.051*scale,0,null,.25)
   for(let n=0;n<3;n++){
    trees.add(tx+cos(n*2.4)*scale*.21,y+scale*(.32+.18*n),tz+sin(n*2.4)*scale*.14,scale*.53,scale*.21,scale*.51,n*2.4,new C(n===2?0x607b57:0x2c4e3c),.03)
   }
  }
 }
 b.mesh(scene,mat,'天堑',true);trees.flush('迎客松')
 for(let i=0;i<51;i++){
  const x=r()*1820+24,z=(r()>.5?1:-1)*(122+r()*198)
  if(x<185||x>1100&&x<1410&&abs(z)<155)continue
  const a=13+r()*23,h=58+r()*153
  ridge(x,z,h,a,-12,1,3,0x687166);obstacles.push({x,z,h:h-12,a:a*.58})
 }
 b.mesh(scene,mat,'溪谷',true);trees.flush('岩松')
 for(let j=0;j<3;j++){
  for(let i=0;i<910;i++){
   let x=-510+r()*748+748*j,z=(31+r()**1.6*349)*(r()>.5?1:-1)
   if(abs(x)<178&&abs(z)<142||hypot(x-1300,z)<117)continue
   const y=ground(x,z)
   if(y>150||y<.1||abs(ground(x+4,z)-ground(x-4,z))>9||abs(ground(x,z+4)-ground(x,z-4))>9)continue
   pine(x,y,z,5+13*r()**2)
  }
  for(const item of trees.flush('山林 '+(j+1)))item.userData.rangeCenter=-136+748*j
 }
}
function sacredTree(parent,r,wood,trees,glow){
 const trunk=new Batch(),boughs=new Batch(),roots=new Batch(),gold=new Batch()
 const tuft=(p,R,gilt=.1)=>{
  const t=r()*tau,c=new C(0x144a48).lerp(new C(0x79a463),r()*.68)
  for(let m=0;m<11;m++){
   const a=t+m*2.4,dr=R*Math.sqrt(m/11)
   const x=p.x+dr*cos(a),y=p.y+(r()*.36+.35-.023*m)*R,z=p.z+dr*sin(a)
   if(y>190&&hypot(x-1300,z)<33&&R>10)continue
   const sz=(.48+.66*r())*R
   const shade=c.clone().multiplyScalar(.81+r()*.75)
   if(r()<gilt)shade.lerp(new C(0xd7b560),.63)
   trees.add(x,y,z,sz,sz*(.27+.27*r()),sz*.84,m*2.4,shade,.21*r()-.09)
  }
 }
 function limb(batch,points,thickness,opts={}){
  const {end=.075,steps=18,n=10,line=false,colour=0x493e32,phase=r()*tau,twist=1.7,flanges=0}=opts
  const curve=new T.CatmullRomCurve3(points.map(p=>Array.isArray(p)?new V(...p):p))
  const {normals,binormals}=curve.computeFrenetFrames(steps,false)
  batch.seams.push([batch.p.length/3,n,steps])
  const c=new C(colour),len=curve.getLength(),hue=new C(0x4c603e)
  for(let j=0;j<=steps;j++){
   const t=j/steps,p=curve.getPointAt(t),k=t*(1-end)
   const width=thickness*(1-k)*(.953+.062*cos(14*t+phase)+.045*sin(t*8+phase))
   const phi=twist*t+.29*sin(9*t+phase)
   const at=(ang,off)=>{
    const q=ang+phi
    let ridge=.096*cos(5*ang+phase+.4*sin(t*11))+.065*sin(9*ang-phase+t*4)+.11*cos(3*ang-.9*t)
    const dir=normals[j].clone().multiplyScalar(cos(q)).addScaledVector(binormals[j],sin(q))
    const pos=p.clone().addScaledVector(dir,width*(1+ridge)+off)
    return {pos,dir,ridge}
   }
   for(let i=0;i<=n;i++){
    const a=i*tau/n,{pos,dir,ridge}=at(a,0)
    const moss=clamp((dir.y-.41)*1.65+.09*sin(t*29+a),0,1)
    const q=batch.pt(pos.x,pos.y,pos.z,c.clone().lerp(hue,moss),(.84+ridge*1.45+dir.y*.13)*(.53+.47*smooth(pos.y,-1,5)),a*thickness*.84,t*len)
    if(j&&i)batch.idx.push(q-n-2,q-n-1,q,q,q-1,q-n-2)
   }
   if(line){
    const a=typeof line==='number'?line:phase
    const w=(.001+.014*sin(PI*t)**.7)*(.69+.42*sin(t*27+phase))
    for(const side of [-1,1]){
     const {pos}=at(a+side*w,.09)
     const q=gold.pt(pos.x,pos.y,pos.z,new C(0xffbf54),.74+.26*cos(42*t))
     if(side===1&&j)gold.idx.push(q-3,q-2,q,q,q-1,q-3)
    }
   }
  }
  // Twisting root ribs wrap around the load-bearing trunk. Edges tuck under
  // its actual surface instead of intersecting a second smooth cylinder.
  for(let k=0;k<flanges;k++){
   const start=phase+k*tau/flanges,side=k%2===0?1:-1
   const tone=new C([0x504332,0x584831,0x62523c,0x493d30][k%4])
   for(let j=0;j<=steps;j++){
    const t=j/steps,q=curve.getPointAt(t)
    const width=thickness*(1-t*(1-end))*(.953+.062*cos(14*t+phase)+.045*sin(t*8+phase))
    const shift=.21*sin(7*t+start)+.11*cos(11*t+start)+.34*side*t
    const size=.81+.25*sin(6*t+phase)
    for(let i=0;i<=3;i++){
     const a=start+shift+(i-1.5)*.105*size
     const theta=a+twist*t+.29*sin(9*t+phase)
     const dir=normals[j].clone().multiplyScalar(cos(theta)).addScaledVector(binormals[j],sin(theta))
     const ridge=.096*cos(5*a+phase+.4*sin(t*11))+.065*sin(9*a-phase+t*4)+.11*cos(3*a-.9*t)
     const d=width*(1+ridge+[-.12,.119,.061,-.13][i]*size)
     const pos=q.clone().addScaledVector(dir,d)
     const v=limbTone(tone,hue,dir,pos)
     const z=batch.pt(pos.x,pos.y,pos.z,v,[.39,1.07,.84,.38][i]*(.78+.14*dir.y+.08*size),a*thickness*.84,t*len)
     if(i&&j)batch.idx.push(z-5,z-4,z,z,z-1,z-5)
    }
   }
  }
  return curve
 }
 function limbTone(tone,hue,dir,pos){
   return tone.clone().lerp(hue,clamp(dir.y*1.24-.11,0,1)).multiplyScalar(.47+.53*smooth(pos.y,-1,5))
 }
 // The load path forks around an open, water-filled arch. It leans toward
 // the sunrise, then returns to the landing at the centre of the crown.
 const spine=limb(trunk,[[1297,-12,-19],[1298,19,-15],[1308,47,1],[1309,79,6],[1294,109,4],[1285,144,-8],[1304,181,-9],[1300,216,0]],25,{steps:59,n:45,line:2.7,end:.32,flanges:6})
 limb(trunk,[[1307,76,3],[1300,52,23],[1293,43,47],[1291,19,61],[1282,-9,76]],14.9,{end:.71,n:46,steps:45,line:1.1,flanges:7})
 limb(trunk,[[1309,70,3],[1291,43,31],[1285,32,53],[1286,12,63],[1264,-6,76]],5.7,{end:.41,n:30,steps:36,line:true})
 limb(trunk,[[1295,30,-9],[1307,42,-26],[1319,42,-51],[1325,43,-66],[1330,37,-95],[1347,33,-104]],10.8,{end:.25,n:28,steps:29,line:true,flanges:6})
 // Buttress roots form continuous sweeping silhouettes, with smaller ribs
 // flowing along the primary root instead of randomly crossing it.
 for(const side of [-1,1]){
  const p=side<0?[1298,16,-17]:[1287,17,66]
  for(let k=0;k<7;k++){
   const a=(k-3)*.49+(side<0?-PI/2:PI/2),d=38+r()*57,drift=(r()-.5)*23
   const A=(f,y)=>[p[0]+f*d*cos(a)+drift*sin(f*PI),y,p[2]+f*d*sin(a)]
   const q=A(.28,9+r()*9),u=A(.7,2+r()*4),tip=A(1,-4)
   if((u[0]<1282||tip[0]<1270)&&u[2]<0&&u[2]>-77)continue
   limb(roots,[p,q,u,tip],6+r()*5,{end:.13,n:24,steps:26,line:k%3===0})
   for(const sign of [-1,1]){
    const o=q.slice(),b=u.slice(),t=tip.slice()
    o[1]+=3;o[0]+=sign*4;b[2]+=sign*4;b[1]+=2;t[0]+=sign*6
    limb(roots,[p,o,b,t],3.9,{end:.14,n:14,steps:19})
   }
  }
 }
 // Three twisted roots vault the passage to Songnian's chamber.
 for(let k=0;k<3;k++){
  const x=1224+k*17,lift=[24,31,28][k]
  const a=[x,-6,-63],b=[x-2,13,-53],c=[x+5,lift,-34],d=[x+6,15,-16],e=[x+15,-5,-4]
  limb(roots,[a,b,c,d,e],6.7,{end:.73,n:36,steps:38,line:true,flanges:5})
  limb(roots,[[x+5,-3,-62],[x+1,13,-53],[x+10,lift+2,-36],[x+11,16,-15],[x+25,-3,-10]],3.7,{end:.39,n:14,steps:25})
  let tip=new V(x-13,lift+12,-42)
  limb(roots,[c,[x-9,lift+6,-30],tip],3.1)
  tuft(tip,14)
  for(let j=0;j<14;j++){
   const u=x+r()*10,v=-45+22*r(),h=lift-8-10*r()
   limb(roots,[[u,lift-.15*(v+34)**2*.15,v],[u+.6,h+3,v-1],[u-.3,h,v]],.12+r()*.21,{n:4,steps:5,colour:0x536137})
  }
 }
 // A fan of smaller buttresses breaks the abrupt shoreline at the first arch.
 limb(roots,[[1230,16,-15],[1228,12,-13],[1229,7,-8],[1234,4,-6],[1240,1.6,1],[1249,-2,5]],2.35,{n:23,steps:25,phase:1,end:.23,flanges:3})
 limb(roots,[[1230,10,-12],[1230,6.5,-7],[1237,3,-4],[1242,2,-2],[1248,-2,2]],1.28,{n:15,steps:22,phase:3,end:.31})
 limb(roots,[[1235,7,-12],[1241,3.7,-10],[1248,2.4,-3],[1256,-2,5]],2.21,{n:17,steps:21,phase:4,end:.41})
 // Low lateral branches frame the west approach without covering the pond.
 const low=[
  [[1293,42,-17],[1278,41,-32],[1235,36,-44],[1214,46,-38],[1190,45,-27],[1176,49,-25]],
  [[1301,59,12],[1293,55,40],[1259,65,61],[1228,60,76],[1203,67,66]],
  [[1300,60,-3],[1283,64,-8],[1256,59,-25],[1219,68,-13],[1187,66,-2]],
  [[1289,15,61],[1272,26,73],[1258,28,78],[1243,38,77]],
  [[1306,80,4],[1269,87,13],[1248,77,4],[1237,84,14],[1210,96,24]]
 ]
 for(const path of low){
  let arm=limb(trunk,path,8.6,{end:.11,n:22,steps:33,line:true})
  for(let j=0;j<6;j++){
   const p=arm.getPointAt(.51+j*.09),a=r()*tau
   const q=p.clone().add(new V(12*cos(a),9+r()*8,17*sin(a)))
   limb(boughs,[p,p.clone().lerp(q,.4).add(new V(1,4,-3)),q],2.1,{steps:9,n:7})
   tuft(q,14+r()*11,.065)
  }
 }
 for(let k=0;k<28;k++){
  const a=k*2.4,y=.397+k*.0203,p=spine.getPointAt(y)
  const v=new V(cos(a),0,sin(a)),span=92+r()*43-max(0,k-13)*4.2
  const top=min(p.y+29+r()*42,189-r()*10),tip=p.clone().addScaledVector(v,span).setY(top)
  const q=p.clone().addScaledVector(v,span*.35).setY(top*.68+p.y*.32)
  const bend=p.clone().addScaledVector(v,span*.62).setY(top-12).add(new V(-10*sin(a),-5,10*cos(a)))
  const curve=limb(trunk,[p,q,bend,tip],8.4-k*.16,{n:12,steps:19,line:k%5===0})
  for(let j=0;j<7;j++){
   const t=.27+.12*j,o=curve.getPointAt(min(t,.99)),angle=a+(j%2?1:-1)*(.52+r())
   const u=o.clone().add(new V(19*cos(angle),9+r()*12,26*sin(angle)))
   u.y=min(u.y,191)
   limb(boughs,[o,o.clone().lerp(u,.54).add(new V(2,5,-2)),u],2.61,{steps:7,n:6})
   tuft(u,15+11*r(),.04+.21*t)
  }
 }
 for(let j=0;j<13;j++){
  const a=j*2.4
  const pt=new V(1300+cos(a)*22,209+r()*5,sin(a)*22)
  limb(boughs,[[1300,203,0],[1300+cos(a)*14,204,sin(a)*14],pt],2.1,{steps:7,n:6})
  tuft(pt,6.7,.26)
 }
 trunk.mesh(parent,wood,'千岁木 · 青虬',true)
 const close=[roots.mesh(parent,wood,'盘根廊 · 云根',true),boughs.mesh(parent,wood,'千岁木 · 细梢')]
 const veins=gold.mesh(parent,glow,'树上星河 · 沿脉',false,false)
 const crown=trees.flush('千岁木',false,parent)
 return {close,veins,crown}
}

function shore(parent,r,stone,trees,ground,glow,season){
 const bank=new Batch(),boulder=new Batch(),grass=new Batch(),lantern=new Batch()
 // Eroded, chamfered slabs. The stepping stones use the same centres for
 // rendering and floor queries, including the night pond.
 const steps=[]
 function slab(x,y,z,w,h,d,a,col,walk=false){
  const c=new C(col),dx=cos(a),dz=sin(a),crown=bank.pt(x,y,z,c,1,2,1)
  for(let j=0;j<3;j++){
   const inset=j===0?.93:1
   for(let i=0;i<8;i++){
    let X=([-.82,.93,1,1,.74,-.91,-1,-1][i]+(r()-.5)*.046)*w*inset*.5
    let Z=([-1,-1,-.77,.82,1,1,.79,-.72][i]+(r()-.5)*.046)*d*inset*.5
    const q=bank.pt(x+X*dx-Z*dz,y-[0,min(.089,h*.14),h][j],z+X*dz+Z*dx,c,[.87,.73,.32][j],2,[.72,.39,.19][j])
    const n=q+(i===7?-7:1)
    if(!j)bank.idx.push(crown,n,q)
    else bank.idx.push(q-8,n-8,n,n,q,q-8)
   }
  }
  if(walk)steps.push({x,y,z,w:w*.51,d:d*.51,dx,dz})
 }
 function pebble(x,y,z,sz){
  const c=new C(0x585b53).lerp(new C(0x404b43),r()),phase=tau*r(),h=sz*(.32+r())
  for(let j=0;j<4;j++)for(let i=0;i<7;i++){
   const a=i*tau/7+phase,f=[1,.94,.73,.008][j]*sz*(.81+.28*r())
   const stone=j<2?c:c.clone().lerp(new C(0x71814b),r()*.63)
   const q=boulder.pt(x+cos(a)*f,y+h*([-.35,.41,.79,.97][j]+.19*(r()-.5)),z+sin(a)*f*.88,stone,.46+.22*j,2,.14+.25*j)
   const n=q+(i===6?-6:1)
   if(j)boulder.idx.push(q-7,q,n,n,n-7,q-7)
  }
 }
 function tussock(x,y,z,sz,n=9){
  const leaf=new C(0x39724e).lerp(new C(0xb7bb6c),r()*.77),dark=new C(0x233a2b)
  for(let i=0;i<n;i++){
   const a=i*2.4,dx=cos(a),dz=sin(a),h=sz*(.47+.65*r()),w=.05*h,l=sz*(.13+.53*r())
   const X=x+dx*sz*.19,Z=z+dz*sz*.19
   let q=grass.pt(X-w*dz,y-.076,Z+w*dx,dark,1,0,0)
   grass.pt(X+w*dz,y-.076,Z-w*dx,dark,1,1,0)
   const Y=y+.71*h
   grass.pt(X-w*dz+l*dx*.52,Y,Z+w*dx+l*dz*.52,leaf,.89,0,.41*h)
   grass.pt(X+w*dz+l*dx*.52,Y,Z-w*dx+l*dz*.52,leaf,.89,1,.41*h)
   grass.pt(X+l*dx+.21*h,y+h,Z+l*dz,leaf,1.29,.5,h)
   grass.idx.push(q,q+1,q+2,q+2,q+1,q+3,q+3,q+4,q+2)
  }
 }
 function pearl(x,y,z,s){
  const c=new C(0xffd675)
  for(let i=0;i<5;i++){
   let a=tau*i/5
   const q=lantern.pt(x+s*cos(a),y,z+s*sin(a),c),u=q+(i===4?-12:3)
   lantern.pt(x,y+s*1.4,z,c);lantern.pt(x,y-s*1.4,z,c)
   lantern.idx.push(q,q+1,u,u,q+2,q)
  }
 }
 for(let k=-8;k<=26;k++){
  const x=1170+1.7*k,z=pathZ(x),a=Math.atan(-.28+.189*cos((x-1170)*.118))
  const y=1-.027*(1-cos(k*.96))
  for(const s of [-1,1]){
   const col=r()<.63?0x968778:0x7d7870
   slab(x-s*sin(a)*.98,y,z+s*cos(a)*.98,1.76/cos(a),1.65,1.98,a,col,true)
   const X=x-s*sin(a)*1.93,Z=z+s*cos(a)*1.93
   if(k%4===0){
    const h=.51+r()*.32
    slab(X,y+h,Z,.44,1.83,.46,a,0x5b6057)
    slab(X,y+h+.09,Z,.54,.13,.56,a,0x867965)
    if(k%8===0)pearl(X,y+h+.14,Z,.084)
   }
   if(r()<.57)tussock(X,y-.07,Z,.17+.54*r())
   if(k<-1&&s===-1||r()<.38)pebble(X-s*sin(a),-.24,Z+s*cos(a),.61+r())
  }
 }
 // The path curves around the foot of the first great root.
 const walk=new T.CatmullRomCurve3([
  new V(1214,1,pathZ(1214)),new V(1217,1.05,-7),new V(1217,1.12,-20),
  new V(1223,1.19,-29),new V(1230,1.95,-31),new V(1241,5.93,-33),
  new V(1250,6.05,-32),new V(1258,5.89,-31)
 ])
 const pieces=39
 for(let i=1;i<=pieces;i++){
  const t=i/pieces,p=walk.getPointAt(t),v=walk.getTangentAt(t),a=Math.atan2(v.z,v.x)
  const {x,z}=p,y=max(ground(x,z)+.04,p.y)
  slab(x,y,z,walk.getLength()/pieces*1.11,1.4,3.45,a,i%3?0x857a66:0x9b907b,true)
  if(i%4===1)for(const s of [-1,1]){
   const X=x-s*sin(a)*1.72,Z=z+s*cos(a)*1.72
   slab(X,y+.39,Z,.34,1.16,.37,a,0x706449)
   slab(X,y+.47,Z,.49,.13,.48,a,0x877559)
   pearl(X,y+.65,Z,.151)
   tussock(X,y-.14,Z,.63+r()*.51)
  }
 }
 // The old pearwood chime and its hollow echo rings at the end of the hall.
 for(let i=0;i<14;i++){
  const a=tau*i/14,x=1256+cos(a)*2.46,z=-31+sin(a)*2.99
  const y=ground(x,z)
  for(let j=0;j<2;j++){
   const X=x+r()-.5,Z=z+r()-.5
   if(abs(Z+31)>1.75)tussock(X,y-.02,Z,.52+r()*.74)
   if(j&&i%2===0)pearl(X,y+.83,Z,.094)
  }
 }
 for(let i=0;i<3;i++)slab(1256,6.13+i*.19,-31.35,1.8-i*.38,.36,1.8-i*.38,.13*i,0x554134)
 slab(1256,7.24,-31.35,.29,.87,.27,.22,0x966e49)
 for(let k=0;k<3;k++){
  const R=.36+.39*k
  for(let i=0;i<=46;i++)for(const w of [-.018,.018]){
   const a=i*tau/46,d=R+w
   const q=lantern.pt(1256,8.17+d*cos(a),-31.35+d*sin(a),new C(0xffd480))
   if(w>0&&i)lantern.idx.push(q-3,q-2,q,q,q-1,q-3)
  }
 }
 pearl(1256,8.17,-31.35,.155)
 for(let j=0;j<13;j++){
  const x=1341+sin(j*.57)*1.02,z=16-j*2.12
  slab(x,.95-.092*j,z,3.81,1.44,2.17,.02*r(),0x876e58,true)
 }
 // Leaves on low banks break up the bare slope. They use a separate seed
 // so deck and discovery coordinates are invariant when planting changes.
 const seed=rng(61829)
 for(let i=0;i<540;i++){
  const x=1116+seed()*282,z=-99+seed()*188
  const y=ground(x,z)
  if(y<.25||abs(pathZ(x)-z)<5&&x<1224||hypot(x-1250,z+32)<8||abs(x-1217)<4&&z<0)continue
  const size=.84+3.16*seed(),a=tau*seed()
  const tint=new C(0x244d3c).lerp(new C(0x9dae52),seed()**1.5)
  trees.add(x,y+.12*size,z,size,size*(.41+.34*seed()),size,a,tint,.21*seed())
 }
 for(let i=0;i<93;i++){
  const x=1133+r()*308,z=(r()>.55?1:-1)*(47+r()*109)
  if(hypot(x-1300,z)<86||abs(x-1250)<23&&z<0)continue
  const y=ground(x,z),h=14+r()*35
  if(y<.08||hypot(x-1216,z-58)<29)continue
  trees.add(x,y+h*.41,z,h*.036,h,h*.031,r()*tau,null,.08)
  for(let j=0;j<6;j++){
   let a=j*2.4,hue=new C(0x10443b).lerp(new C(0x98b866),.15+.45*r())
   trees.add(x+cos(a)*h*.148,y+h*(.66+j*.069),z+sin(a)*h*.141,h*.36,h*.27,h*.34,a,hue,.25*r())
  }
 }
 trees.flush('环潭古林',true,parent)
 for(let k=0;k<167;k++){
  let x=1141+r()*251,z=-63+r()*136
  if(abs(pathZ(x)-z)<4&&x<1225||hypot(x-1250,z+32)<6)continue
  let y=ground(x,z)
  if(y<-.61)continue
  const sz=.44+3*r()**3
  pebble(x,y-.16,z,sz)
  for(let j=0;j<7;j++){
   const X=x+r()*7-3.5,Z=z+r()*6-3,a=ground(X,Z)
   if(a<-.2)continue
   tussock(X,a-.04,Z,.33+r()*1.09)
   if(r()<.16)pearl(X,a+.45,Z,.049)
  }
 }
 for(let i=0;i<61;i++){
  const x=1159+r()*26,z=pathZ(x)+(r()>.35?-1:1)*(2+r()*3.3)
  const y=ground(x,z)
  if(y>-.21)tussock(x,y,z,.49+r()*.93)
 }
 // Landing circles on the water and above the last fork.
 for(const [x,y,z,R] of [[1300,220,0,11],[1340,1,21,4.5]]){
  for(let j=0;j<4;j++)for(let i=0;i<37;i++){
   const a=tau*i/37,d=[.001,1,.9,.5][j]*R
   const c=new C(j<2?0x96744b:0x443830)
   const q=bank.pt(x+d*cos(a),y-[0,0,.53,4.8][j],z+d*sin(a),c)
   const u=q+(i===36?-36:1)
   if(j)bank.idx.push(q-37,u-37,u,u,q,q-37)
  }
  // Staggered annular grain, with twelve bronze setting marks.
  for(let i=0;i<12;i++){
   let a=tau*i/12,l=.87*R
   const X=x+cos(a)*l,Z=z+sin(a)*l
   slab(X,y+.045,Z,R*.116,.096,R*.037,a,0x66503c)
   if(R>8&&i%3===0){
    slab(X,y+.27,Z,.59,.38,.56,a,0x6b4c38)
    slab(X,y+.35,Z,.68,.12,.68,a,0xb98747)
    pearl(X,y+.58,Z,.167)
   }else pearl(X,y+.091,Z,.064)
  }
  for(let j=1;j<6;j++)for(let i=0;i<77;i++)for(const d of [-.026,.026]){
   const a=i*tau/76,l=R*j*.17+d+R*.006*sin(a*4+j*.29)
   const q=lantern.pt(x+l*cos(a),y+.025,z+l*sin(a),new C(0xe7b658))
   if(i&&d>0)lantern.idx.push(q-3,q-2,q,q,q-1,q-3)
  }
 }
 // Hanging vines catch the backlight under the distant arch. Their anchors
 // are embedded in the wood, their free tips move in the same gust as the reeds.
 const ivy=rng(19721)
 for(const [x,y,z,h] of [[1293,47,38,16],[1291,50,27,20],[1298,53,18,21],[1292,43,45,18],[1231,19,-20,11],[1232,14,-14,9],[1235,8,-10,7]]){
  for(let k=0;k<7;k++){
   const u=x+ivy()*3-1.5,v=z+ivy()*5-2.5,span=h*(.8+ivy()*.4)
   const phase=ivy()*5,a=new C(0x284734),b=new C(0xa1ae49)
   let last
   for(let j=0;j<17;j++){
    const t=j/16,X=u+.31*sin(t*6+phase),Y=y-t*span,Z=v+.39*sin(t*8+phase)+t*.49,W=.094-.068*t
    const c=a.clone().lerp(b,.47*t+.21*ivy()),wind=t*t*1.39
    const q=grass.pt(X,Y,Z-W,c,.66,0,wind)
    grass.pt(X,Y,Z+W,c,1.15,1,wind)
    if(j)grass.idx.push(last,last+1,q,q,last+1,q+1)
    last=q
    if(t<.2||ivy()>.81)continue
    const side=j%2===0?1:-1,R=(.32+.65*ivy())*(1.36-.9*t)
    const w=grass.pt(X-.14,Y-.27*R,Z+side*.64*R,c,1.28,0,wind)
    grass.pt(X+.11,Y-.59*R,Z+side*.34*R,c,1,1,wind)
    grass.pt(X-.22,Y-R,Z+side*.91*R,c,1.42,0,wind+.13)
    grass.idx.push(q,w,w+1,w,w+1,w+2)
   }
  }
 }
 // Marsh iris and lily pads share the wind mesh. Independent planting seed
 // keeps footholds and navigation stable, including after quality changes.
 const plant=rng(5182),shade=new C(0x193d32),tip=new C(0xb4b551)
 for(let k=0;k<78;k++){
  const x=1176+plant()*34,sign=k%2?1:-1,z=pathZ(x)+sign*(1.78+plant()*.2)
  const sz=.17+.47*plant()
  for(let i=0;i<9;i++){
   const a=2.4*i+x,dx=cos(a),dz=sin(a),h=sz*(.4+.67*plant()),l=sz*(.45+.78*plant())
   const hue=new C(0x659440).lerp(tip,plant()*.9)
   for(let j=0;j<5;j++){
    const t=j*.25,w=.098*sz*sin(.024+3.1*t),X=x+dx*l*t,Z=z+dz*l*t,Y=.867+h*(2.13*t-1.54*t*t)
    const c=shade.clone().lerp(hue,t)
    const q=grass.pt(X-w*dz,Y,Z+w*dx,c,.88,0,t*h)
    grass.pt(X+w*dz,Y+.58*w,Z-w*dx,c,1.32,1,t*h)
    if(j)grass.idx.push(q-2,q-1,q,q,q-1,q+1)
   }
  }
 }
 for(const [u,v] of [[1188,15.6],[1195,22],[1203,10],[1209,28],[1221,5],[1191,-2]]){
  for(let i=0;i<15;i++){
   const a=i*2.4,l=Math.sqrt(i)*.58,x=u+cos(a)*l,z=v+sin(a)*l,d=.16+.32*plant()
   if(ground(x,z)>0)continue
   const c=new C(0x387358).lerp(new C(0xa6af48),plant()*.82)
   const q=grass.pt(x,.039,z,c,.55)
   for(let j=0;j<13;j++){
    const b=a+j*.486,t=d*(.94+.08*plant())
    const w=grass.pt(x+cos(b)*t,.068+.05*plant(),z+sin(b)*t,c,1.25,0,.04)
    if(j)grass.idx.push(q,w,w-1)
   }
   if(i%7===1)pearl(x,.112,z,.052)
  }
 }
 bank.mesh(parent,stone,'照夜石径',true)
 lantern.mesh(parent,glow,'汀灯与年轮',false,false)
 const reeds=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 reeds.onBeforeCompile=s=>{
   Object.assign(s.uniforms,season)
   s.fragmentShader='uniform float uSunlit;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.51,.45,.21)*uSunlit;`)
   s.vertexShader='uniform float uPhase,uWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float leafWave=sin(uPhase*1.91+.81*position.x+.62*position.z)+.53*cos(position.z*2.51+uPhase*2.7);
     transformed.xz+=vec2(1.,.53)*leafWave*(.041+.095*uWind)*uv.y;
   `)
 }
 const near=[
  boulder.mesh(parent,stone,'汀岸与青砾',true),
  grass.mesh(parent,reeds,'水草')
 ]
 return {near,steps}
}

// Motes are soft discs in world space, sparse by day and rising against
// the crown at night. They do not illuminate geometry or cast shadows.
function pollen(parent,r){
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{uT:{value:0},uPower:{value:1}},
  vertexShader:`
   varying float vGlow; uniform float uT;
   void main(){
    vec3 p=position;
    float phase=uT*.41+p.x+p.z;
    p.y+=.82*sin(phase)+.6*sin(phase*.6);p.x+=1.7*cos(phase*.3);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vGlow=(.62+.38*sin(phase*2.3))*(1.-smoothstep(60.,245.,-mv.z));
    gl_PointSize=clamp(127./max(.01,-mv.z),1.,14.);
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   varying float vGlow; uniform float uPower;
   void main(){
    vec2 uv=gl_PointCoord-.5;
    float k=max(0.,1.-4.*dot(uv,uv));
    gl_FragColor=vec4(1.,.76,.28,(k*k*k+.07*k)*vGlow*uPower);
   }`
 })
 const array=[]
 for(let i=0;i<3100;i++)array.push(1143+r()*262,r()**2*233,r()*180-90)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(array,3))
 const dots=new T.Points(geo,m);dots.name='萤种';parent.add(dots)
 return m.uniforms
}
// A narrow veil of light through gaps in the crown. The axis is fixed in
// world space and so the water reflection and the view from flight agree.
function forestLight(parent){
 const positions=[],axes=[],uv=[],weights=[],idx=[]
 for(const [a,b,w,power] of [
  [[1280,62,20],[1263,-2,-12],12,.155],[[1280,62,20],[1262,-2,-8],3.1,.089],
  [[1279,62,19],[1261,-2,-15],2.5,.25],[[1279,62,21],[1264,-2,-24],4.7,.12],
  [[1210,38,-11],[1181,-1,7],9.5,.155],[[1209,38,-12],[1182,-1,5],3.6,.12],
  [[1241,26,-14],[1253,4,-33],5.4,.23],[[1240,26,-14],[1253,4,-31],1.61,.26],
  [[1301,92,-55],[1313,41,-42],12,.14]
 ]){
  const dir=new V(...b).sub(new V(...a)).normalize()
  for(const j of [0,1])for(const side of [-1,1]){
   positions.push(...(j?b:a));axes.push(dir.x,dir.y,dir.z)
   uv.push(side,j);weights.push(w,power)
   let q=positions.length/3-1
   if(j&&side===1)idx.push(q-3,q-2,q,q,q-1,q-3)
  }
 }
 const geo=new T.BufferGeometry()
 for(const [name,list,stride] of [['position',positions,3],['flowDir',axes,3],['uv',uv,2],['weight',weights,2]])
  geo.setAttribute(name,new T.Float32BufferAttribute(list,stride))
 geo.setIndex(idx)
 const mat=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{uT:{value:0},uLight:{value:1},uTint:{value:new C()}},
  vertexShader:`
   attribute vec3 flowDir;attribute vec2 weight;
   varying vec2 vUv;varying float vFalloff;
   void main(){
    vec3 view=cameraPosition-position;
    vec3 side=cross(flowDir,normalize(view));
    vUv=uv;
    vFalloff=weight.y*length(side)*(1.-smoothstep(170.,415.,length(view)))*smoothstep(1.,13.,length(view));
    vec3 pt=position+side*uv.x*(.3+.7*uv.y)*weight.x;
    gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
   }`,
  fragmentShader:`
   uniform float uT,uLight;uniform vec3 uTint;
   varying vec2 vUv;varying float vFalloff;
   void main(){
    float edge=max(0.,1.-vUv.x*vUv.x),height=smoothstep(0.,.24,vUv.y)*(1.-smoothstep(.72,1.,vUv.y));
    float dust=.64+.073*sin(vUv.x*24.+uT*.13)+.05*cos(vUv.x*43.-uT*.17);
    gl_FragColor=vec4(uTint,edge*edge*height*vFalloff*dust*uLight);
   }`
 })
 mat.forceSinglePass=true
 const rays=new T.Mesh(geo,mat);rays.name='透叶斜照';rays.renderOrder=5;parent.add(rays)
 return s=>{
  const u=mat.uniforms
  rays.visible=s.pos.x>822&&s.pos.y<298
  u.uT.value=s.t;u.uLight.value=(s.weather===3?.12:s.weather===2?.21:1)*(1-s.night*.72)
  u.uTint.value.setRGB(1-s.night*.6,.75,.39+s.night*.61)
 }
}

export function terrain(scene,noise){
 const season={uWet:{value:0},uPeakAir:{value:new C()},uSunlit:{value:1},uPhase:{value:0},uWind:{value:.23},uSap:{value:.15},uFrost:{value:0}}
 const r=rng(751),mat=surface(noise,season),wood=surface(noise,season,true)
 const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const forest=new T.Group(),trees=grove(scene,season),obstacles=[]
 forest.name='千岁林';scene.add(forest)
 const ground=land(scene,mat), vale=valley(scene,noise,ground)
 ranges(scene,r,mat,trees,ground,obstacles)
 const groves=scene.children.filter(m=>m.userData.rangeCenter!=null)
 const {close,veins}=sacredTree(forest,r,wood,trees,glow)
 const {near,steps}=shore(forest,r,mat,trees,ground,glow,season)
 const dots=pollen(forest,r),sunshaft=forestLight(forest)
 const selectViews=terrainViews(scene,mat,wood,close)
 function floor(x,z,y=Infinity){
  let h=max(0,ground(x,z),vale.height(x,z))
  for(const m of obstacles)if(abs(m.x-x)<m.a&&hypot(x-m.x,z-m.z)<m.a)h=max(h,m.h)
  if(x>1140){
   if(hypot(x-1300,z)<11&&y>217)h=220
   if(hypot(x-1340,z-21)<4.5)h=1
   if(x<1263||abs(x-1341)<5){
    for(const m of steps){
     const X=x-m.x,Z=z-m.z
     if(abs(X)<4&&abs(Z)<4&&abs(X*m.dx+Z*m.dz)<m.w&&abs(-X*m.dz+Z*m.dx)<m.d)h=max(h,m.y)
    }
   }
  }
  return h
 }
 return {floor,obstacles,update(s){
  let d=hypot(s.pos.x-1300,s.pos.z,s.pos.y*.71)
  selectViews(s.pos)
  forest.visible=d<1910;sunshaft(s);vale.update(s)
  for(const g of groves)g.visible=abs(g.userData.rangeCenter-s.pos.x)<1060
  for(const m of close)m.visible=d<650
  for(const m of near)m.visible=d<370
  veins.visible=d<860
  season.uWet.value=s.wetness??+(s.weather===3)
  season.uFrost.value+=((s.snow??+(s.weather===5))-season.uFrost.value)*min(1,s.dt*1.17)
  season.uPeakAir.value.setRGB(.19,.28,.42).multiplyScalar(1-.82*s.night);season.uSunlit.value=(1-s.night)*(s.weather===3||s.weather===2?.22:1);season.uSap.value=.037+.14*s.night+(s.miracle===3?1.18:0)
  glow.color.setScalar(.72+s.night*1.19+(s.miracle===3?1.9+.6*sin(s.t*1.7):0))
  season.uPhase.value=s.t*1.29;season.uWind.value=s.wind??.29;dots.uT.value=s.t;dots.uPower.value=.41+s.night*.72+(s.miracle===3?1.21:0)
 }}
}
