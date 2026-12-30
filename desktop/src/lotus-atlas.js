import * as T from 'three'
// A blue-green mountain scroll. Store ink and cinnabar coverage, never a
// time-dependent screen pattern. Mip levels keep the marks stable at a rake.
export function atlas(){
 const width=1024,height=384,ink=new Uint8Array(width*height*2)
 let seed=5293
 const rnd=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
 const {abs,max,min,cos,sin,floor,ceil}=Math
 const mark=(x,y,v,dy=0)=>{
   if(y<9||y>height-9||x<7||x>width-7)return
   const j=(floor(y)*width+floor(x))*2+dy
   ink[j]=max(ink[j],min(255,v))
 }
 function stroke(x,y,a,b,r,value,dye=0){
   const steps=ceil(max(abs(a-x),abs(b-y)))+1
   for(let i=0;i<=steps;i++){
     const t=i/steps
     for(let k=-floor(r);k<=r;k++)mark(x+(a-x)*t,y+k+(b-y)*t,value*(1-.41*abs(k)/(r||1)),dye)
   }
 }
 function pine(x,y,s){
   stroke(x,y,x-1,y-s,1,197)
   for(let i=0;i<9;i++){
     const t=i/9
     const half=s*(.24-.2*t)*(.8+.4*rnd())
     stroke(x-half,y-s*t,x-1,y-s*t-s*.14,1.3,228)
     stroke(x-1,y-s*t-s*.14,x+half,y-s*t,1.3,215)
   }
 }
 for(let layer=0;layer<4;layer++){
   let rough=0
   for(let i=26;i<998;i++){
     const p=i+layer*163
     rough=rough*.943+2.94*(rnd()-.5)
     const base=149+layer*54+21*sin(p*.0089)+19*cos(p*.0178)
     const mountain=abs(cos(p*.00867)+.41*sin(.041*p)+.16*sin(p*.091))
     const m=(74-6*layer)*mountain*(.17+.83*abs(sin(p*.0064)))*(1-.57*layer/3)
     const top=floor(base-m-rough)
     const dark=69+layer*48
     for(let j=top;j<=base+3;j++){
       const taper=max(0,1-(j-top)/(base-top+5))
       mark(i,j,dark*(.64+.11*rnd()+.2*cos(p*.174+j*.243))*taper)
     }
     mark(i,top,dark)
     if(layer>0&&i%11===0&&m>14&&rnd()<.63)pine(i,top,6+rnd()*layer*7)
   }
 }
 for(let i=0;i<214;i++){
  const x=57+rnd()*877,y=130+rnd()*218
  stroke(x,y,x+rnd()*47,y,.6+rnd(),22+rnd()*42)
 }
 for(let i=0;i<4;i++){
   const y=157-13*i,w=25-3*i,x=698
   for(let j=-w;j<=w;j++){
     const top=y-5-8*abs((j/w)**4)
     stroke(x+j,top,x+j,y+1,1,201)
   }
   for(let j=-1;j<2;j++)stroke(x+j*w*.6,y,x+j*w*.6,y+13,1.2,238)
 }
 stroke(698,103,698,91,1,207)
 for(let y=-17;y<=17;y++)for(let x=-17;x<=17;x++)if(x*x+y*y<289)mark(342+x,64+y,159,1)
 for(const [u,v] of [[881,79],[862,52],[86,320]]){
   for(let j=0;j<23;j++)for(let i=0;i<18;i++)if(i<2||i>=16||j<2||j>=21||(j%5<2)!==(i%6<2))mark(u+i,v+j,236,1)
 }
 for(const j of [12,17,366,371])stroke(11,j,1013,j,1,132)
 const texture=new T.DataTexture(ink,width,height,T.RGFormat)
 texture.minFilter=T.LinearMipMapLinearFilter;texture.magFilter=T.LinearFilter
 texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true
 return texture
}
