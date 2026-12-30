import {atlas} from './lotus-atlas.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// A travelling bookcase, window leaf and low writing table. All dimensions
// are metres. The fittings only exist during this title vignette.
export function readerAlcove(){
 const parts=[],accents=[]
 const ebony=0x311a16,wood=0x4d2a1d,edge=0x723e27,gold=0xb98848
 const colour=new T.Color()
 function add(g,c,brass=false){
   const n=g.attributes.position.count,attr=new Float32Array(n*3)
   colour.set(c)
   for(let i=0;i<n;i++)colour.toArray(attr,i*3)
   g.setAttribute('color',new T.BufferAttribute(attr,3))
   ;(brass?accents:parts).push(g)
 }
 function box(x,y,z,w,h,d,c){
   add(new T.BoxGeometry(w,h,d).translate(x,y,z),c,c===gold)
 }
 function round(x,y,z,r,h,c,track=false){
   const g=new T.CylinderGeometry(r,r,h,20)
   if(track)g.rotateX(Math.PI/2)
   add(g.translate(x,y,z),c,c===gold)
 }
 box(-.818,1.175,1.343,1.916,2.35,.042,0x140f10)
 const papers=[0x514032,0x392d28,0x4d3831,0x332d2c,0x283035,0x222225,0x30292a]
 for(let i=0;i<4;i++){
   const x=.064-.88*i
   box(x,1.21,1.174,.1,2.42,.45,ebony)
   box(x,1.215,.947,.052,2.4,.035,wood)
   for(const u of [-1,1])box(x+.036*u,1.2,.95,.003,2.26,.004,gold)
   for(let j=0;j<6;j++){
     const y=.117+.395*j
     box(x-.438,y,1.17,.78,.049,.342,ebony)
     box(x-.438,y,.99,.79,.045,.024,wood)
     box(x-.438,y+.011,.977,.777,.003,.002,edge)
     if(i===3)continue
     for(let k=0;k<15;k++){
       const u=x-.092-.049*k,b=y+.026
       const z=1.058+.014*Math.cos(7*k+j)
       const h=.302+.036*Math.sin(.966*k+.19*j)
       box(u,b+h*.5,z+.115,.046,h,.23,papers[(k+3*j)%7])
       box(u-.016,b+h*.5,z,.005,h,.007,0x211b18)
       for(const t of [.09,.13,.84,.89])box(u,b+t*h,z-.002,.042,.0026,.004,0x996341)
       if(k%4!==1)box(u+.004,b+h*.701,z-.002,.019,.064,.004,0x927955)
     }
   }
 }
 for(const x of [.148,2.263]){
   box(x,1.2,1.125,.088,2.4,.095,wood)
   for(const u of [-1,1]){
     box(x+u*.065,1.2,1.11,.015,2.4,.022,edge)
     box(x+u*.041,1.2,1.073,.003,2.4,.006,gold)
   }
   for(let i=0;i<18;i++)box(x, .13*i,1.12,.134,.015,.018,ebony)
 }
 // Deep sill, bevels and the stepped bracket work above the window.
 box(1.395,.217,1.16,2.58,.434,.174,ebony)
 for(const [y,d,h,c] of [[.421,.204,.033,wood],[.442,.23,.011,edge],[.455,.248,.017,wood],[.464,.244,.003,gold],[.391,.19,.005,gold]])box(1.4,y,1.16,2.58,h,d,c)
 for(let i=0;i<18;i++)box(.236+.139*i,.253,1.059,.024,.255,.026,wood)
 box(1.127,2.626,1.172,2.111,.224,.526,ebony)
 for(let k=0;k<14;k++){
   const x=.258+.14*k,rise=.61*(2.11-x)+.061
   box(x,1.683+rise,1.21,.086,.11,.69,wood)
   box(x,1.62+rise,1.054,.109,.034,.24,edge)
   box(x,1.643+rise,.88,.052,.019,.052,gold)
 }
 for(let k=0;k<5;k++){
   const w=.56-.10*k,h=1.584-k*.067
   box(2.263,h,1.117,w,.059,.215,wood)
   box(2.263,h+.015,1.004,w-.014,.006,.017,edge)
 }
 for(const x of [2.31,2.51,2.71]){
   box(x,1.1,1.14,.195,2.2,.06,ebony)
   for(const dx of [-.06,0,.06])box(x+dx,1.066,1.064,.014,1.2,.036,edge)
   for(let j=0;j<10;j++)box(x,.477+.124*j,1.05,.195,.009,.028,wood)
 }
 // The raised writing surface receives sleeve shadows. Scroll and tea sit
 // separately on the slab so each makes real contact when the eye moves.
 box(.264,.455,-.523,1.664,.053,.37,wood)
 box(.264,.416,-.523,1.639,.039,.345,ebony)
 box(.264,.466,-.712,1.65,.003,.006,gold)
 box(.264,.444,-.71,1.659,.012,.009,edge)
 for(const x of [-.494,.99]){
   for(let i=0;i<6;i++){
     const w=.011*i+.011
     box(x+.067-w*.5,.453+i*.0029,-.714,w,.0022,.004,gold)
   }
 }
 for(const x of [-.482,1.009])box(x,.212,-.517,.076,.424,.19,wood)
 box(.28,.483,-.52,.658,.002,.254,0xd8c8a8)
 for(const x of [-.049,.609]){
   round(x,.502,-.52,.018,.267,0xd3bb92,true)
   round(x,.502,-.52,.01,.345,wood,true)
   for(const j of [-1,1]){
     round(x,.502,-.52+.142*j,.015,.015,gold,true)
     round(x,.502,-.52+.15*j,.013,.005,ebony,true)
     round(x,.502,-.52+.157*j,.012,.004,gold,true)
   }
 }
 const cup=new T.LatheGeometry([[.017,0],[.02,.006],[.031,.012],[.039,.025],[.044,.051],[.041,.052],[.035,.029],[0,.029]].map(a=>new T.Vector2(...a)),40)
 add(cup.translate(.749,.483,-.477),0xc9d5c9)
 add(new T.TorusGeometry(.043,.0014,6,40).rotateX(-Math.PI*.5).translate(.749,.534,-.477),gold,true)
 round(.749,.526,-.477,.0389,.0015,0x763711)
 round(.749,.489,-.477,.021,.002,0x325c60)
 const root=new T.Group(),landscape=atlas()
 for(const arr of [parts,accents]){
   const brass=arr===accents
   const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:brass?.34:.66,metalness:brass?.71:.05})
   if(!brass)mat.addEventListener('dispose',()=>landscape.dispose())
   if(!brass)mat.onBeforeCompile=s=>{
     s.uniforms.lotusInk={value:landscape}
     s.vertexShader='varying vec3 woodP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwoodP=position;if(position.z<0.)woodP.z+=.094;')
     s.fragmentShader='uniform sampler2D lotusInk;varying vec3 woodP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float slat=mod(woodP.y-.117,.395);
       float shelf=smoothstep(.91,1.12,woodP.z)*(1.-smoothstep(.215,.369,slat)*.84);
       float seam=sin(woodP.x*221.+3.8*sin(woodP.y*5.)+.55*sin(woodP.y*52.));
       float patina=.866+.078*seam+.044*sin(woodP.x*475.+seam);
       diffuseColor.rgb*=patina*(1.-.69*smoothstep(1.22,1.29,woodP.z));
       diffuseColor.rgb*=1.-.66*smoothstep(.99,1.091,woodP.z)*(1.-shelf);
       float shaft=smoothstep(-1.55,.35,woodP.x+.18*woodP.y);
       diffuseColor.rgb*=.56+1.19*shaft;
       if(woodP.z<0.){
         float grain=woodP.z*93.+sin(woodP.x*8.)+.77*cos(woodP.z*13.);
         float printArea=step(.48275,woodP.y)*step(woodP.y,.4845);
         vec2 paper=vec2((.609-woodP.x)/.658,(-woodP.z-.393)/.254);
         vec2 ink=texture2D(lotusInk,paper).rg;
         float gilded=1.-smoothstep(.011,.035,min(paper.x,1.-paper.x));
         vec3 inkWash=mix(vec3(1.),vec3(.041,.108,.191),min(1.,ink.r*1.77));
         inkWash=mix(inkWash,vec3(.55,.073,.036),ink.g);
         inkWash*=1.-gilded*.48;
         diffuseColor.rgb*=mix(vec3(.93+.07*sin(grain*6.)),inkWash,printArea);
         float onDesk=1.-step(.482,woodP.y);
         vec2 foot=woodP.xz-vec2(.749,-.477);
         float bowl=length(foot);
         float occlusion=1.-smoothstep(.019,.042,bowl);
         occlusion+=.82*(1.-smoothstep(.024,.049,length(vec2(foot.x*.32+.016,foot.y-.36*foot.x))));
         float cover=abs(abs(woodP.x-.28)-.329);
         occlusion=max(occlusion,(1.-smoothstep(.019,.038,cover))*(1.-smoothstep(.127,.146,abs(woodP.z+.52))));
         diffuseColor.rgb*=1.-onDesk*min(.852,occlusion);
         
       }
     `).replace('#include <opaque_fragment>',`
       float throughWindow=smoothstep(-.91,.33,woodP.x+.17*woodP.y);
       float litBack=smoothstep(.78,1.08,woodP.z)*throughWindow;
       float bar=woodP.x+.32*woodP.y-.31;
       float sun=smoothstep(-.27,.02,bar)*(1.-smoothstep(.10,.24,bar));
       float shadow=smoothstep(.85,1.06,woodP.z);
       outgoingLight*=mix(vec3(1.),vec3(.68,.73,.83),shadow);
       outgoingLight+=vec3(.013,.008,.006)*litBack;
       outgoingLight+=vec3(.072,.037,.012)*shadow*sun;
       outgoingLight+=diffuseColor.rgb*vec3(.52,.26,.084)*litBack;
       if(woodP.z>.9){
         float shadowBand=smoothstep(.91,1.18,woodP.z);
         float across=1.-smoothstep(.004,.029,abs(woodP.x-.077+.078*(1.43-woodP.y)));
         float feet=smoothstep(.0,.092,mod(woodP.y-.136,.395));
         float glint=1.-smoothstep(.016,.037,abs(woodP.y-.867-.217*woodP.x));
         float within=1.-smoothstep(.05,.25,woodP.x);
         outgoingLight*=mix(vec3(1.),vec3(.843,.896,.996),within);
         outgoingLight+=vec3(.029,.019,.012)*within*shadowBand*feet;
         outgoingLight+=vec3(.167,.068,.022)*across*(.31+.69*shadowBand);
         outgoingLight+=diffuseColor.rgb*vec3(1.14,.51,.169)*glint*within;
       }
       if(woodP.z<0.){
         float sunLine=woodP.x-.43*(woodP.z+.55);
         float wash=smoothstep(.255,.66,sunLine);
         float ray=smoothstep(.647,.662,sunLine)*(1.-smoothstep(.697,.763,sunLine));
         float rim=smoothstep(.811,.82,sunLine)*(1.-smoothstep(.83,.844,sunLine));
         outgoingLight*=mix(vec3(.44,.476,.568),vec3(.968,.869,.737),wash);
         outgoingLight+=vec3(1.,.53,.198)*(ray+.36*rim)*diffuseColor.rgb*(.53+2.36*(1.-diffuseColor.r));
         outgoingLight+=vec3(.08,.036,.009)*ray;
         if(woodP.y>.482&&woodP.x>.676&&woodP.x<.807){
           float angle=atan(woodP.z+.477,woodP.x-.749);
           float petal=sin(7.*angle);
           float blue=1.-smoothstep(.0,.0016,abs(woodP.y-.507-.006*petal*(1.+.34*cos(15.*angle))));
           float line=1.-smoothstep(.0,.0013,abs(woodP.y-.526));
           outgoingLight*=mix(vec3(.637,.692,.746),vec3(.139,.241,.334),max(line,blue));
         }
       }
       #include <opaque_fragment>
     `)
   }
   const obj=new T.Mesh(mergeGeometries(arr),mat)
   // The bell sleeve describes a wider arc below the wrist. Move every
   // fitting with the board to keep room for that fold under the arm.
   const pos=obj.geometry.attributes.position
   for(let j=0;j<pos.count;j++)if(pos.getZ(j)<0)pos.setZ(j,pos.getZ(j)-.094)
   obj.receiveShadow=true;root.add(obj)
 }
 root.name='西台 · 书橱与茶案'
 return root
}
