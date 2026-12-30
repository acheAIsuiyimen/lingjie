import * as T from 'three'

// One linear RGBA atlas shared by timber, stone, enamel, brass and cliff.
// The channels are different fields, never colour and alpha. A physical
// footprint is used for all shading, so surfaces stay quiet in long shots.
let cache
export function finishes(){
  if(cache)return cache
  const n=512,rgba=new Uint8Array(n*n*4)
  let state=73897215
  const a=Float32Array.from({length:n*n},()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  })
  function noise(x,y,w,h=w){
    x*=w;y*=h
    const l=Math.floor(x),r=Math.floor(y)
    const a0=l&(w-1),a1=(l+1)&(w-1),b0=(r&(h-1))*n,b1=((r+1)&(h-1))*n
    const u=x-l,v=y-r,du=u*u*(3-2*u),dv=v*v*(3-2*v)
    return (a[a0+b0]*(1-du)+a[a1+b0]*du)*(1-dv)+(a[a0+b1]*(1-du)+a[a1+b1]*du)*dv
  }
  const q=r=>Math.min(255,Math.max(0,r*255+.5))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,t=(j*n+i)*4
    const wide=noise(u,v,4),b=noise(u,v,8),c=noise(u,v,16)
    const x=u+.047*wide+.018*c,y=v+.068*b-.035*wide
    const mid=noise(x,y,32),fine=noise(x,y,64),finer=noise(u,v,128),grain=noise(u,v,256)
    const bed=.36*wide+.26*b+.16*c+.11*mid+.071*fine+.039*finer
    const quartz=mid*.31+fine*.23+finer*.20+grain*.16+a[t>>2]*.1
    const cut=noise(x+.017*mid,y+.021*fine,8)*.63+.22*b+.15*fine
    const crack=Math.abs(cut-.53)
    const streak=noise(x,y,64,8)
    const tangent=.034*noise(u,v,8,4)+.013*noise(u,v,16,4)+.022*noise(u,v,4)+.003*streak
    const ring=(u+tangent)*6.283185*46
    const knot=Math.sin(ring)*.49+Math.sin(ring*2+.4)*.21+Math.sin(ring*3-1.2)*.08
    const fibre=noise(u+tangent,v,256,8)
    rgba[t]=q((bed-.5)*1.64+.5)
    rgba[t+1]=q((quartz-.5)*1.54+.5)
    rgba[t+2]=q(.28*fibre+.35*streak+.18*b+.19*quartz+.27*knot)
    rgba[t+3]=q(.23+.32*mid+.24*quartz+.19*wide-.58*Math.max(0,1-crack*36)-.14*Math.max(0,1-crack*9))
  }
  const tex=new T.DataTexture(rgba,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.anisotropy=2;tex.needsUpdate=true
  cache=tex
  return tex
}

// Surface-gradient bump mapping with a bounded slope. Heights are metres,
// so oblique views and the 220 m tree use exactly the same scale convention.
export const surfaceRelief=`
 uniform sampler2D finishAtlas;
 vec3 reliefNormal(vec3 n,vec3 p,float h,float limit){
    vec3 rx=dFdx(p),ry=dFdy(p);
    vec3 V=cross(ry,n),U=cross(n,rx);
    float det=dot(rx,V);
    vec3 g=(dFdx(h)*V+dFdy(h)*U)*sign(det);
    return normalize(n-g/max(1.e-10,max(abs(det),length(g)*limit)));
 }
`

// View-dependent varnish on the horizontal gallery planks. This is composed
// in linear scene light, before fog, the lens, exposure or tone mapping.
export const deckCoatUniforms=`
  uniform sampler2D deckMirror;
  uniform mat4 deckProject;
  uniform vec4 deckFilm; // attenuation, residual water, falling rain, time
  uniform vec2 deckTexel;
`
export const deckCoatLight=`
  if(deckFilm.x>.0001 && k>3.5 && k<4.5 && abs(aPlace.y-650.)<.003 && cameraPosition.y>650.03){
    vec4 projDeck=deckProject*vec4(aPlace,1.);
    vec2 mirrorUV=projDeck.xy/max(.001,projDeck.w);
    vec2 rect=min(mirrorUV,1.-mirrorUV);
    float rim=smoothstep(.0,.024,min(rect.x,rect.y));
    vec3 toEye=normalize(cameraPosition-aPlace);
    float cosEye=clamp(toEye.y,0.,1.);
    float fresnel=pow(1.-cosEye,4.);
    vec2 timberUV=vSurface.xy;
    float board=floor(timberUV.x*2.75);
    float crack=abs(fract(timberUV.x*2.75+.5)-.5);
    float intact=smoothstep(.015,.039+min(.14,footprint.x*1.49),crack);
    intact=mix(intact,.94,smoothstep(.046,.16,footprint.x));
    float sanding=textureLod(finishAtlas,vec2(board*.073,.421),1.).b;
    vec4 bath=textureLod(finishAtlas,aPlace.xz*vec2(.077,.094),1.);
    float breeze=.41*sin(aPlace.x*.93)+.24*sin(aPlace.x*2.3);
    float outer=max(aPlace.z+599.+breeze,abs(aPlace.x)-23.5);
    float eave=smoothstep(-8.8,-1.05,outer+.93*(bath.r-.5));
    float wet=clamp(deckFilm.y*(.43+.71*eave),0.,1.);
    float pool=smoothstep(.37,.59,.71*bath.r+.21*patina.r+.08*sanding+.16*eave);
    float film=wet*(.28+.72*pool)*(.82+.24*sanding);
    vec2 ripple=vec2(.0);
    if(deckFilm.z*eave>.02){
      vec2 tiles=aPlace.xz*1.72;
      vec3 seed=textureLod(finishAtlas,(floor(tiles)+.5)/181.,.0).rgb;
      float age=fract(deckFilm.w*1.39+seed.g*3.);
      vec2 delta=fract(tiles)-.5-(seed.rb-.5)*.42;
      float ringD=length(delta);
      float ringT=106.*(ringD-.32*age);
      float wave=cos(ringT)*exp(-.035*ringT*ringT)*smoothstep(.0,.093,age)*(1.-age);
      ripple=delta/max(ringD,.004)*wave*deckFilm.z*eave;
    }
    vec2 bend=vec2(plank.b-.5,.5-stock.b)*vec2(.0021,.0043);
    bend+=vec2(bath.r-.5,bath.a-.5)*.0031+ripple*.0058;
    mirrorUV+=bend*(1.-.62*film);
    float rough=mix(3.62,1.13,clamp(film*1.22,0.,1.))+.52*(sanding-.5);
    float lod=clamp(rough+log2(1./(512.*deckTexel.x)),.65,5.);
    vec2 dy=vec2(.0,deckTexel.y*exp2(lod)*.86);
    vec3 reflected=.54*textureLod(deckMirror,mirrorUV,lod).rgb;
    reflected+=.23*(textureLod(deckMirror,mirrorUV+dy,lod).rgb+textureLod(deckMirror,mirrorUV-dy,lod).rgb);
    reflected=min(reflected,vec3(3.8,3.43,3.04));
    float attenuation=1.-smoothstep(12.,31.,length(cameraPosition-aPlace));
    float sheen=(.026+.115*fresnel)*(.69+.39*sanding)*(.66+.42*eave);
    float veil=sheen+(.203+.41*fresnel)*film;
    float strength=deckFilm.x*rim*intact*attenuation*min(.66,veil);
    vec3 varnish=mix(vec3(.99,.76,.57),vec3(1.,.98,.95),wet);
    outgoingLight=mix(outgoingLight,reflected*varnish,strength);
  }
`
