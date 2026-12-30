import * as T from 'three'

// A tile of curved filaments in physical lock coordinates, shared by
// all six hair materials. R is a group of strands, G is their lobe shift.
// Both channels need to converge to a neutral mean at a distance.
let hair
export function silkField(){
 if(hair)return hair
 const w=1024,h=256,bytes=new Uint8Array(2*w*h)
 const {sin,cos,round,PI}=Math
 for(let j=0;j<h;j++){
  const v=2*PI*(j+.5)/h
  const a=sin(v),b=cos(v),c=sin(v*2+.7)
  for(let i=0;i<w;i++){
   const u=2*PI*(i+.5)/w
   const wave=u+.037*sin(3*u+.47*a)+.019*sin(8*u-.42*b)+.012*a+.009*c
   const q=wave+.0054*cos(19*wave+.82*a)+.0037*sin(37*wave+.71*b)
   const fibre=.41*cos(113*q+.42*b)+.29*sin(177*q-.59*c)+.18*sin(268*q+.34*a)+.12*cos(73*q-.74*a)
   const bundle=.46*sin(13*wave-.51*b)+.30*sin(27*wave+.231*c)+.24*cos(41*wave+.45*a)
   const pair=2*(i+w*j)
   bytes[pair]=round(128+74*fibre+46*bundle)
   bytes[pair+1]=round(128+39*fibre-51*bundle+33*sin(7*wave+.67*b))
  }
 }
 hair=new T.DataTexture(bytes,w,h,T.RGFormat)
 hair.name='梳纹 · 长丝'
 hair.wrapS=hair.wrapT=T.RepeatWrapping
 hair.generateMipmaps=true;hair.minFilter=T.LinearMipmapLinearFilter
 hair.magFilter=T.LinearFilter;hair.anisotropy=4
 hair.needsUpdate=true
 return hair
}

// The guide sweeps and glints are evaluated in bind space. Screen derivatives
// reconstruct the moving tangent in eye space without an extra vertex buffer.
export const weaveHead=`
uniform sampler2D silkFieldLJ;
void shadeHairLJ(inout vec3 radiance,vec3 normalLJ,vec3 restLJ,vec3 regionLJ,float silverLJ,float lumLJ){
 vec3 p=restLJ-vec3(0.,.75-(eyeLJ.y-270.)*.0004666667,faceLJ.x);
 // Project the pixel footprint onto the view plane. Raw derivative
 // lengths tend to infinity on grazing triangles, leaving hard holes
 // in the hair sheen where the temple rolls away from the lens.
 vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
 vec3 V=normalize(vViewPosition);
 float footprint=sqrt(abs(dot(cross(dx,dy),V)));
 float near=1.-smoothstep(.00122,.00362,footprint);
 if(near<=.0001||p.y<-.185||p.y>.172||p.z<-.08||abs(p.x)>.148)return;
 float x=abs(p.x),y=p.y,z=p.z;
 float brow=smoothstep(.018,.071,y);
 float ear=smoothstep(.053,.084,x);
 float back=smoothstep(.064,.115,z);
 float top=1.-smoothstep(.102,.138,y);
 float roots=max(max(ear,brow),back)*top;
 float dark=1.-smoothstep(.028,.09,lumLJ);
 float ashSide=smoothstep(.053,.064,x)*(1.-smoothstep(.073,.086,x))*
     smoothstep(-.115,-.07,y)*(1.-smoothstep(.022,.096,z));
 float ashFringe=smoothstep(.012,.041,y)*(1.-smoothstep(.067,.085,y))*
     (1.-smoothstep(.05,.078,x))*(1.-smoothstep(-.009,.012,z));
 float milky=silverLJ*max(ashSide,ashFringe)*(1.-smoothstep(.28,.41,lumLJ));
 float mask=max(milky,max(regionLJ.y,roots*dark))*near;
 float crest=1.-smoothstep(.074,.118,x);
 float c=1.-smoothstep(.073,.102,y+.15*z);
 // Keep the metalwork and enamel flowers bright, including dark undersides.
 float cover=mix(.93,.31+.62*crest*c,step(.5,gownLJ.z));
 float inFront=(1.-smoothstep(-.002,.039,z));
 float temple=x+.08*z-.146*y+.0032*sin(51.*y+22.*z+sign(p.x));
 float centre=x/(1.+smoothstep(.02,.114,y)*.66)+.09*z+.0014*sin(29.*y+sign(p.x))+.04*y;
 float crown=smoothstep(.023,.055,y)*(1.-smoothstep(.007,.044,x))*(1.-smoothstep(.047,.12,z));
 temple=mix(temple,centre,crown);
 float turn=y+.25*x-.195*z+.004*sin(37.*z+15.*x+sign(p.x));
 float layered=length(vec2((x-.014)*.99,y-.025+.10*z))+.0022*sin(x*41.+y*24.-.39);
 float falls=1.-smoothstep(-.043,.012,y);
 float bangs=(1.-smoothstep(.012,.041,x))*(1.-smoothstep(.021,.06,y))*inFront;
 float curtain=clamp(max(crown,max(bangs,falls))+silverLJ*(1.-ear)*inFront,0.,1.);
 float tuck=smoothstep(.036,.093,z)*smoothstep(.014,.079,x);
 float group=mix(layered,turn,tuck);
 vec2 across=vec2(temple,group);
 vec2 along=vec2(y-.25*z,x+.68*z-.45*y);
 vec2 ax=vec2(temple/.078,along.x/.134);
 vec2 ay=vec2(group/.084,along.y/.129);
 vec2 da=dFdx(across),db=dFdy(across);
 vec2 axX=dFdx(ax),axY=dFdy(ax),ayX=dFdx(ay),ayY=dFdy(ay);
 if(mask<.003)return;
 #ifdef LJ_READER
 // Only the transition needs both filtered fibre lookups. Gradients are
 // taken on the continuous coordinates above, before any texture branch.
 vec2 strokes=vec2(0.);
 if(curtain<1.)strokes=textureGrad(silkFieldLJ,ay,ayX,ayY).rg;
 if(curtain>0.)strokes=mix(strokes,textureGrad(silkFieldLJ,ax,axX,axY).rg,curtain);
 strokes=strokes*2.-1.;
 #else
 vec2 strokes=mix(textureGrad(silkFieldLJ,ay,ayX,ayY).rg,textureGrad(silkFieldLJ,ax,axX,axY).rg,curtain)*2.-1.;
 #endif
 vec3 a=normalize(dx*db.x-dy*da.x+vec3(0.,1.e-11,0.));
 vec3 b=normalize(dx*db.y-dy*da.y+vec3(0.,1.e-11,0.));
 // Transport the two directions from the triangle plane to the smooth
 // normal plane. This keeps the satin lobe continuous on a sparse LOD.
 vec3 N=normalize(normalLJ);
 vec3 flatAxis=normalize(cross(dx,dy)+1.e-11*N);
 flatAxis*=dot(flatAxis,N)<0.?-1.:1.;
 vec3 K=(N+flatAxis)/(1.+max(0.,dot(flatAxis,N)));
 a=normalize(a-dot(a,N)*K+N*1.e-8);
 b=normalize(b-dot(b,N)*K+N*1.e-8);
 vec3 L=normalize(vec3(.61,.68,.38));
 vec3 source=vec3(1.);
 #if NUM_DIR_LIGHTS > 0
   L=directionalLights[0].direction;source=directionalLights[0].color;
 #endif
 vec3 H=normalize(L+V+vec3(0.,0.,.00001));
 float off=strokes.g*.132;
 float t=mix(abs(dot(b,H)),abs(dot(a,H)),curtain);
 float glint=velvetLJ(3.67*(t-.087+off));
 float silk=velvetLJ(2.26*(t-.14-.48*off));
 float key=smoothstep(-.69,.979,dot(normalLJ,L));
 float swept=step(.5,gownLJ.z)*(1.-step(2.5,gownLJ.z))*
     smoothstep(.007,.033,x)*smoothstep(.014,.067,y+.31*x)*
     (1.-smoothstep(.072,.108,y))*(1.-smoothstep(.083,.122,x));
 float satin=velvetLJ((y-.052+.61*x-.27*z)*35.)*(.71+.29*key);
 float rim=1.-clamp(dot(V,normalLJ),0.,1.);
 float shadow=dot(radiance,vec3(.213,.715,.072));
 float sheen=(.37*silk+.16*glint+.36*rim*rim+.12);
 sheen=mix(sheen,.182+.106*silk+.519*satin,swept*.97);
 float strength=clamp(length(source)*.24,.035,1.);
 vec3 sunlight=mix(vec3(.95,.84,.76),source/max(.006,length(source))*1.732,.41);
 vec3 reflected=mix(vec3(.46,.59,.82),sunlight,.23+.72*key);
 float lift=(.39+.53*key+.31*rim)*(.32+.68*smoothstep(.002,.063,shadow));
 vec3 bounce=reflected*strength*sheen*lift*(1.+.71*strokes.r+.34*strokes.g);
 float white=clamp(silverLJ*max(milky,max(regionLJ.z,regionLJ.y)),0.,1.);
 vec3 mids=mix(vec3(.020,.016,.017),vec3(.256,.244,.239),white);
 mids*=strength*(.61+.52*key)+.08;
 float highlight=smoothstep(.041,.31,shadow);
 vec3 clean=mix(radiance,mids,.344-.159*highlight+.184*white);
 vec3 mass=mids*(.817+.426*satin)+vec3(.0042,.0046,.006)*strength;
 clean=mix(clean,mass,swept*.71*(1.-highlight));
 float wave=velvetLJ((y-.043+.26*x-.17*z)*33.);
 clean+=white*strength*vec3(.062,.059,.054)*wave*(.43+.57*key);
 clean*=1.+(.222-.096*white)*strokes.r;
 clean+=bounce*(.068+.057*white);
 // The free ends transmit light from the jaw even in side shadow.
 // Limit to dyed fibres in front of the ear. The lobe stays unlit by
 // this return, and metal pins retain their own gloss.
 if(gownLJ.z<1.5&&y<-.023&&z>.043&&z<.092){
   float lady=step(.5,gownLJ.z);
   float drop=-y;
   float fall=smoothstep(.023,.047,drop)*(1.-smoothstep(.089,.111,drop));
   float start=mix(.046,.053,lady);
   float band=smoothstep(start,start+.007,z)*
      (1.-smoothstep(.067+.017*lady,.076+.015*lady,z));
   float ink=fall*band*regionLJ.y*(1.-smoothstep(.029,.122,shadow));
   float tipLight=(.68+.32*key)*(.34+.66*strength)*(.92+.33*strokes.r);
   vec3 warmth=mix(vec3(.022,.016,.014),vec3(.077,.045,.032),lady);
   clean+=warmth*ink*tipLight;
 }
 radiance=mix(radiance,clean,mask*cover);
}
`
