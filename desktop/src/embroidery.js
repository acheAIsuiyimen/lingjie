import * as T from 'three'
// Draw on a repeat in cloth space. R = couched wire, G = silk, B = fine veins.
// The same small loom is shared across the six bodies, including the skinned ones.
const patterns=[]
function brocade(floral){
 const k=floral?1:0
 if(patterns[k])return patterns[k]
 const sheet=document.createElement('canvas');sheet.width=sheet.height=1024
 const c=sheet.getContext('2d')
 c.scale(2,2);c.fillStyle='black';c.fillRect(0,0,512,512)
 c.lineCap=c.lineJoin='round'
 function path(d,w=2,colour='#ff0020',fill){
   const p=new Path2D(d)
   if(fill){c.fillStyle=fill;c.fill(p)}
   c.lineWidth=w;c.strokeStyle=colour;c.stroke(p)
 }
 function pearl(x,y,r){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#fcbb50';c.fill()
   c.beginPath();c.arc(x+r*.21,y-r*.31,r*.37,0,Math.PI*2);c.fillStyle='#ffffff';c.fill()
 }
 const turn=(x,y,r,size,fn)=>{
   c.save();c.translate(x,y);c.rotate(r);c.scale(size,size);fn();c.restore()
 }
 function bud(){
   path('M0 1C-1 -33 26 -44 52 -48Q24 -38 21 -13Q17 8 0 1Z',2.7,'#ea2107','#00602e')
   path('M1 0Q16 -29 39 -42',1.6,'#ff817a')
   for(let j=1;j<6;j++)path('M'+(j*2)+' '+(-j*4)+' q12 4 16 -13',.96,'#2a61cf')
 }
 function blossom(){
   for(let i=0;i<7;i++)turn(0,0,i*6.2831853/7+.16,1,()=>{
     path('M-4 0Q-34 -12 -35 -42C-39 -53 -35 -67 -20 -65Q-12 -72 -4 -69Q5 -79 11 -69Q23 -72 29 -65Q38 -66 33 -46Q29 -12 -4 0Z',2.9,'#ed542a','#00862f')
     for(let a=-4;a<=4;a++)path('M0 -12 Q'+(a*6)+' -28 '+(a*7)+' '+(-63+a*a*.61),1.37,'#10bc85')
     path('M-28 -48Q-26 -59 -18 -58Q-5 -67 0 -61Q10 -70 25 -59',1.9,'#f8b28e')
   })
   for(let i=0;i<5;i++)turn(0,0,i*1.25664+.58,1,()=>{
     path('M0 0Q-21 -3 -23 -29C-19 -48 -6 -38 0 -44Q5 -39 17 -41Q29 -21 0 0Z',2.43,'#ff2f2f','#00d951')
     path('M-13 -28Q-3 -32 1 -36Q6 -32 12 -34',1.64,'#eabeba')
     pearl(0,-18,3.3)
   })
   pearl(0,0,11)
 }
 function scroll(){
   path('M-90 8C-36 4 -62 -72 -4 -66C28 -93 87 -60 73 -17C114 -24 120 1 114 18C104 43 58 34 61 19Q54 38 10 37Q4 65 -36 57Q-63 55 -60 35Q-98 39 -90 8Z',4,'#e32f00','#00271c')
   path('M-91 11C-3 12 -67 -65 17 -63C80 -61 73 9 30 9C-8 9 -13 -35 20 -38Q49 -34 32 -16Q19 -9 20 -20 M73 -10 C120 -19 120 32 88 25Q68 22 84 7 M49 14Q-6 41 -19 -13Q-61 0 -20 29Q-44 58 -63 31',3,'#f77c36')
   path('M-69 19Q-39 18 -33 9Q-8 45 44 21 M-30 -17C-7 -90 82 -33 49 -6',1.8,'#086abf')
   pearl(20,-19,4)
 }
 for(let row=-2;row<=3;row++)for(let col=-1;col<=1;col++)turn(116+col*512+(row&1)*256,132+row*256,0,1,()=>{
   path('M0 0C176 -8 73 175 227 190C394 205 328 28 262 88C221 117 263 155 288 129Q302 115 289 109',4.6,'#c41d21')
   path('M64 8C172 55 88 202 256 200C361 198 386 62 289 68',1.85,'#f66832')
   path('M145 148C82 68 -10 89 11 143C24 175 67 134 39 128',3.25,'#ed2323')
   path('M148 149 Q173 169 262 193 T405 103',1.7,'#036ac7')
   if(floral){
     for(const [x,y,r,u] of [[118,75,-.6,1.4],[148,140,-.22,1.35],[204,185,-1.48,1],[251,199,2.67,1.16],[308,170,-3.05,.84],[97,111,-2.68,1.2],[70,12,.52,.84]])turn(x,y,r,u,bud)
     turn(0,0,.27,1.12,blossom);turn(326,125,-.3,.46,blossom)
   }else{turn(0,0,-.16,.9,scroll);turn(183,94,.32,.39,scroll)}
   for(let j=0;j<6;j++)pearl(189+j*8,34-j*3+j*j*.16,1.18+1.4*Math.sin(j*.57))
   pearl(36,128,4.7);pearl(289,109,5.4)
 })
 const tx=new T.CanvasTexture(sheet);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4
 return patterns[k]=tx
}
export function dress(shader,i){
 const palette=[0xb69561,0xf1ab4e,0xecaa4a,0xd8a15f,0xae7544,0xa78145]
 const trims=[0x64829d,0xe7b99b,0xc13742,0x9ba8c8,0x803d2c,0x525438]
 shader.uniforms.goldThread={value:new T.Color(palette[i])}
 shader.uniforms.silkThread={value:new T.Color(trims[i])}
 shader.uniforms.patternLJ={value:brocade(i>0&&i<4)}
 shader.uniforms.gownLJ={value:new T.Vector4([.566,.528,.405,.486,.564,.551][i],[.158,.177,.169,.148,.175,.184][i],i,i===0?.71:.85)}
}
export const damask=`
uniform sampler2D patternLJ;
uniform vec3 goldThread,silkThread;
uniform vec4 gownLJ;
void embroider(vec3 p,inout vec3 col,inout float gloss,inout float metal,inout vec3 n,vec3 cam){
 vec3 warpX=dFdx(p),warpY=dFdy(p);
 float area=length(abs(warpX)+abs(warpY));
 float skirt=1.-smoothstep(gownLJ.x-.019,gownLJ.x+.007,p.y);
 float L=dot(col,vec3(.213,.715,.072));
 float c=abs(p.x);
 float bare=1.-smoothstep(.09,.11,c);
 float opening=(.525-p.y)*.411;
 float bodice=smoothstep(opening-.006,opening+.01,c);
 if(gownLJ.z==3.)skirt*=1.-bare*smoothstep(.349,.395,p.y);
 if(gownLJ.z==1.||gownLJ.z==0.||gownLJ.z>=4.)skirt*=max(bodice,1.-smoothstep(.215,.357,p.y));
 if(gownLJ.z==1.)skirt*=mix(.29,1.,smoothstep(.077,.128,c));
 if(gownLJ.z==2.)skirt*=1.-.81*(1.-smoothstep(.082,.131,c))*smoothstep(.143,.387,p.y);
 float principal=skirt*smoothstep(.006,.047,L)*(1.-smoothstep(.00153,.0098,area));
 float arm=abs(p.x)+.63*p.z;
 vec2 loom=vec2(arm,p.y+.32*c+.17*p.z)/gownLJ.y;
 vec2 dx=dFdx(loom),dy=dFdy(loom);
 if(p.y>.614)return;
 vec3 stitch=textureGrad(patternLJ,loom+vec2(.243,.086),dx,dy).rgb;
 bool reader=gownLJ.z==0.;
 float edge=0.;
 if(reader){
   // Leave the sculpted crossing lapels unlined. Where a fold runs along
   // the projection, fade the stretched scrolls in bind space. The ratio
   // cancels perspective so a turn of the camera doesn't erase the motif.
   float fabricArea=max(1.e-11,length(cross(warpX,warpY)));
   float motifArea=abs(dx.x*dy.y-dx.y*dy.x)*gownLJ.y*gownLJ.y;
   principal*=smoothstep(.13*fabricArea,.39*fabricArea,motifArea)*smoothstep(.031,.102,L);
 }else if(gownLJ.z>=4.){
   float braid=abs(abs(c-.005)-opening-.027);
   float gap=min(abs(braid-.0016),abs(braid-.0062));
   edge=(1.-smoothstep(.00024,area*.7+.0007,gap))*smoothstep(.305,.372,p.y)*step(p.z,-.043);
 }
 float wire=clamp(principal*max(stitch.r,edge),0.,1.);
 float thread=stitch.g*principal;
 if(reader){
   // Undyed silk on white satin: keep the base folds, warmer raised
   // outlines and a cool fill. Let the existing key light catch the relief.
   col*=1.+vec3(.168,.133,.084)*wire+vec3(.014,.045,.082)*thread;
   metal=mix(metal,.10,wire);
   gloss=mix(gloss,.346,clamp(.88*wire+.37*thread,0.,1.));
 }else{
   float lay=arm*3253.+p.y*5471.;
   float moire=sin(lay)*(1.-smoothstep(.73,3.14,area*3950.));
   col=mix(col,silkThread*(.64+.52*L),thread*.65);
   col=mix(col,goldThread*(.86+.14*moire+.44*stitch.b),wire*gownLJ.w);
   metal=mix(metal,.57,wire*.89);
   gloss=mix(gloss,.338+.051*moire,wire*.88);
 }
 float thick=(.82*wire+.53*thread+.51*stitch.b*principal);
 vec3 gx=dFdx(-cam),gy=dFdy(-cam);
 vec3 a=cross(gy,n),b=cross(n,gx);
 float det=dot(gx,a);
 vec3 slope=(dFdx(thick)*a+dFdy(thick)*b)*sign(det);
 n=normalize(n-slope*(.00026/max(1.e-10,abs(det))));
}
`

