import {dyeUniforms,dyes,dyeBegin,dyeSurface,balanceDye} from './portrait-dye.js'
import {readerFace} from './reader-face.js'
import * as T from 'three'
import {dress,damask} from './embroidery.js'
// Per-subject landmarks measured on a 420 mm orthographic head field.
// Coordinates follow the undeformed surface; the generated eye lobe responds
// to camera and light. Neither the mesh UV nor its original PBR is overwritten.
export const faces=[
 [64.4,204,31.8,10.66,-.092,331,43.6,1.7,0],
 [79.7,352,37,15.4,-.129,489,54,2.8,1],
 [76.5,355,35,12.8,-.124,486,43,3.1,1],
 [80,271,36,0,-.166,403,51,2.1,1],
 [65.3,260,29.7,9.6,-.081,389,48,1.4,0],
 [75,214,32.5,6.7,-.0825,359,59,1.7,0]
]
// Lift, tail rise, half length and taper at the centre of each brow.
const brows=[[24.8,6,36,4.65],[49,4.1,44,4.9],[50,9.6,44,4.5],[45,8.4,45,5.6],[27,9.1,40,6.6],[39,3.6,46,9.6]]
const irides=[0x90674d,0x91613d,0x7f5441,0x88776d,0x79503b,0x664c41]
// A shared clock keeps both eyes and all material slots in phase, even
// when shadows, reflection cameras and the main view run at different rates.
const gazes=faces.map(()=>new T.Vector3())
export function portraitLife(s){
 const e=T.MathUtils.smootherstep
 for(let i=0;i<gazes.length;i++){
   if(i===3||s.photo){gazes[i].set(0,0,0);continue}
   const t=(s.previewWalk?s.rideTime:s.t)+i*2.17
   const sec=t%(10.9+i*.11)
   const at=sec<4.6?sec-2.37:sec-(6.78+i*.14)
   const blink=e(at,-.091,0)*(1-e(at,.021,.185))
   const glance=e(sec,.91,1.08)-e(sec,2.32,2.49)-e(sec,4.85,4.96)+e(sec,6.72,6.88)
   if(i===0&&s.lampStudy){
     const {time,reach}=s.lampStudy
     gazes[i].set(-3.27+.22*Math.sin(time*3.1),3.1-4.45*reach-1.6*e(time,4,9),blink)
     continue
   }
   if(i===0&&s.previewWalk&&!s.previewArc&&s.walkScene===0){
     // The gaze lifts just before the head follows. Small lead-in saccade,
     // followed by a softer return through the blink.
     const up=e(sec,.85,1.05),turn=e(sec,2.26,2.46)
     gazes[i].set(-1.83+3.82*up-3.19*turn+.21*Math.sin(t*3.7),2.14-2.2*up+.75*turn+.16*Math.cos(t*2.53),blink)
     continue
   }
   gazes[i].set(1.84*glance+.43*Math.sin(t*2.9),.92*Math.abs(glance)+.32*Math.cos(t*3.12),blink)
 }
}
const iris=`
uniform vec3 gazeLJ;
uniform vec4 eyeLJ;
uniform vec4 faceLJ;
uniform vec4 browLJ;
uniform vec3 teaLJ;
uniform vec3 inkLJ;
varying vec3 localLJ;
float spotLJ(vec2 p,float r,float width){return 1.-smoothstep(r-width,r+width,length(p));}
float velvetLJ(float a){return exp(-a*a);}
float velvet2LJ(float a,float b){
 #ifdef LJ_READER
  return exp(-(a*a+b*b));
 #else
  return velvetLJ(a)*velvetLJ(b);
 #endif
}
// Curved wisps on the inked brow and tapered lash roots. Derivative
// filtering removes individual strands when the eyelid spans a few pixels.
void browHairLJ(vec2 v,float cover,float aa,float lady,inout vec3 paint){
 float x=v.x/browLJ.z;
 float crest=v.y+browLJ.x+browLJ.y*x-(6.+lady*3.)*x*x;
 float taper=smoothstep(-1.16,-.52,x)*(1.-smoothstep(.16,1.04,x));
 float ink=velvetLJ(crest/(.46+browLJ.w*(.24+.76*taper)));
 float hair=v.x+.30*crest*(x+1.8)+.023*crest*crest;
 float fil=sin(hair*2.35+.45*sin(hair*.54))+sin(hair*3.07-.132*crest);
 float reveal=1.-smoothstep(.6,1.4,aa);
 float sweep=smoothstep(.009,.11,paint.r);
 float width=1.-smoothstep(.80,1.07,abs(x));
 vec3 color=mix(vec3(.022,.011,.009),vec3(.081,.032,.026),lady);
 paint=mix(paint,color,cover*width*ink*(.23+.36*taper+.044*fil*reveal)*(.65+.35*sweep));
}
vec2 pupilCoordLJ(vec2 v,float opening,float localX){
 return (vec2(v.x+2.,v.y+opening*.21)-gazeLJ.xy*vec2(-sign(localX),1.))/max(12.6,opening*1.28);
}
void enamelLJ(vec3 pos,inout vec3 paint,inout float gloss,inout float metal,out vec3 sparkle){
 sparkle=vec3(0.);
 vec2 c=vec2(-pos.x,.75-pos.y)*2142.85714;
 c.y+=270.;
 float aa=max(.55,max(fwidth(c.y),fwidth(c.x))*.49);
 float cover=(1.-smoothstep(5.8,14.,aa))*(1.-smoothstep(.014,.031,abs(pos.z-faceLJ.x)));
 if(cover<.002||abs(c.x)>170.||abs(c.y-eyeLJ.y)>227.)return;
 float lady=faceLJ.w;
 float size=eyeLJ.z;
 vec2 v=vec2(abs(c.x)-eyeLJ.x,c.y-eyeLJ.y);
 float u=v.x/size;
 float ar=clamp(1.-u*u,0.,1.);
 float y=v.y+u*(2.+2.6*lady);
 float opening=eyeLJ.w*(1.-.107*lady);
 float crown=pow(ar,.82);
 float top=-opening*crown;
 float lower=opening*crown*.77;
 float restLJ=top;top=mix(top,lower,gazeLJ.z);
 browHairLJ(v,cover,aa,lady,paint);
 // Tinted vermilion and a small reflection on the everted lower lip.
 vec2 lip=vec2(c.x/faceLJ.z,(c.y-faceLJ.y)/13.);
 float fx=abs(lip.x);
 float taper=1.-smoothstep(.12,1.07,fx);
 float seam=lip.y+.122*velvetLJ((fx-.24)*6.)-.097*velvetLJ(fx*6.);
 float soft=cover*(1.-smoothstep(.81,1.09,fx))*velvetLJ(seam/(.18+.82*taper));
 vec3 stain=mix(vec3(.19,.057,.038),vec3(.33,.038,.043),lady);
 float reader=1.-smoothstep(.15,.35,abs(eyeLJ.x-68.));
 stain=mix(stain,vec3(.245,.073,.056),reader);
 float quiet=1.-step(.1,opening);
 float pigment=soft*(.267+.278*lady+.215*reader);
 // Let a warm glaze lift dark texture seams while retaining the cupid's bow.
 stain=mix(stain,vec3(.426,.104,.092),lady*(.36+.26*quiet));
 float glaze=cover*lady*(1.-smoothstep(.67,1.16,fx))*velvetLJ(seam/(.48+1.02*taper));
 paint=mix(paint,vec3(.493,.169,.153),glaze*(.27+.23*quiet));
 paint=mix(paint,stain,pigment*(.74+.26*smoothstep(-.4,.9,seam)));
 paint*=1.-(.22-.045*lady)*soft*velvetLJ(seam*5.3);
 gloss=mix(gloss,.444,.69*soft);
 float glossLine=velvetLJ((seam-.49+.17*fx)*6.5)*(1.-smoothstep(.28,.66,fx));
 sparkle+=soft*glossLine*vec3(.115,.076,.06)*(.28+.42*lady+.34*sin(17.*lip.x));
 if(abs(v.y)>43.||abs(u)>1.44)return;
 float socket=(1.-smoothstep(1.,1.36,abs(u)))*(1.-smoothstep(12.,32.,v.y));
 float border=1.-smoothstep(1.-aa/size,1.+aa/size,abs(u));
 float depth=1.-smoothstep(.006,.015,abs(pos.z-faceLJ.x-.005*u));
 float mask=socket*cover*depth;
 float closeLine=y-6.*crown+2.;
 float baseLine=opening<.1?closeLine:y-top;
 float fold=velvetLJ((baseLine+8.+1.8*ar)*.57);
 float edgeGlow=velvetLJ((baseLine+5.)*.73);
 float feather=(1.-smoothstep(.7,1.4,aa))*smoothstep(-.72,.84,u);
 float hairs=pow(.5+.5*cos(1.66*(v.x+.45*baseLine)+.84*sin(.63*v.x)),3.);
 float shadow=mask*border;
 paint*=1.-shadow*(.17*fold+.31*feather*hairs*velvetLJ((baseLine+4.)*.33));
 sparkle+=shadow*edgeGlow*vec3(.018,.010,.008)*(.46+.17*lady);
 // Avoid a hard white ridge from baked highlights above the lash line.
 float archLJ=mask*border*velvetLJ((baseLine+7.)*.108);
 paint=mix(paint,inkLJ*vec3(.74,.58,.61),archLJ*lady*(.49+.19*quiet));
 if(lady>.5){
    float kohl=border*mask*velvetLJ((baseLine+1.18)*.38);
    float rose=mask*velvetLJ((y+12.)*.048)*velvetLJ((u-.67)*1.25);
    paint*=1.-vec3(.067,.24,.172)*rose;
    paint=mix(paint,vec3(.046,.016,.015),kohl*.72);
    float endLJ=mask*smoothstep(.30,.87,u)*(1.-smoothstep(.95,1.22,u));
    float tipLine=velvetLJ((y+1.+8.*(u-.965))*.83);
    paint=mix(paint,vec3(.062,.019,.017),endLJ*tipLine*.67*(1.-quiet));
 }
 if(opening<.1){
   // Closed lids retain the character's meditative expression.
   float rest=velvetLJ(closeLine/8.4)*mask*border;
   paint=mix(paint,vec3(.40,.181,.146),rest*.65);
   float liner=velvetLJ(closeLine/(1.18+1.51*ar))*border;
   paint=mix(paint,vec3(.025,.009,.013),mask*liner*.91);
   return;
 }
 float lift=smoothstep(lower-2.,lower+7.,y)*mask*(1.-.32*lady);
 paint=mix(paint,inkLJ,clamp(lift*(.51+.27*lady),0.,1.));
 float eye=border*smoothstep(top-aa,top+aa,y)*(1.-smoothstep(lower-aa,lower+aa,y));
 eye*=1.-smoothstep(.79,.998,gazeLJ.z);
 float up=1.-smoothstep(1.2,3.4+aa,abs(y-top+1.8));
 float down=(1.-smoothstep(0.,2.1+aa,abs(y-lower-1.5)))*.28;
 float radius=max(12.6,opening*1.28);
 vec2 coord=pupilCoordLJ(v,opening,pos.x);
 float r=length(coord);
 float micro=aa/radius;
 float shade=mix(.26,.91,smoothstep(top,lower+1.,y));
 vec3 white=mix(vec3(.31,.164,.132),vec3(.479,.412,.372),smoothstep(.0,.54,crown))*shade;
 float iris=spotLJ(coord,.97,micro);
 float theta=atan(coord.y,coord.x+.00001);
 float veins=(sin(theta*29.+r*4.)+.76*sin(theta*43.-r*2.+.5*cos(theta*19.)))*(1.-smoothstep(.031,.104,micro));
 vec3 hazel=mix(vec3(.026,.012,.011),teaLJ,smoothstep(-.51,.75,coord.y));
 hazel*=.61+.39*shade+.14*veins;
 hazel=mix(hazel,vec3(.012,.005,.006),smoothstep(.76,.97,r));
 hazel=mix(hazel,vec3(.006,.003,.005),spotLJ(coord,.472,micro));
 hazel+=vec3(.039,.019,.011)*velvetLJ((r-.584)*15.)*shade;
 vec3 base=mix(white,hazel,iris);
 float lid=clamp((up*.90+down*.82)*border,0.,1.);
 float vmask=mask*smoothstep(-1.32,-.2,u+1.);
 if(gazeLJ.z>.002){
   float upper=vmask*border*smoothstep(restLJ-8.-aa,restLJ-3.,y)*(1.-smoothstep(top-aa,top+aa+1.,y));
   float blend=smoothstep(.0,.5,gazeLJ.z);
   vec3 petal=inkLJ*(.65+.14*crown-.08*fold-.19*velvetLJ((y-top)*.32));
   paint=mix(paint,petal,upper*blend);
 }
 paint=mix(paint,vec3(.033,.011,.012),vmask*lid);
 paint=mix(paint,base,eye*vmask);
 metal*=1.-eye*vmask;
 gloss=mix(gloss,.54,vmask*eye);
 vec2 lamp=vec2(-.31,-.32);
 #if NUM_DIR_LIGHTS > 0
   lamp.x=-.40*directionalLights[0].direction.x*sign(c.x);
   lamp.y=-.14-.27*directionalLights[0].direction.y;
 #endif
 float shine=spotLJ((coord-lamp)*vec2(.94,1.22),.116,micro)+.40*spotLJ(coord+lamp-.13,.064,micro);
 float film=velvetLJ((coord.y+.33-.19*coord.x+.26*r*r)*5.)*velvetLJ((coord.x+.07)*1.4);
 float wet=velvetLJ((y-lower-1.46)*1.28)*smoothstep(-.68,.04,u)*(1.-smoothstep(.15,.84,u));
 sparkle+=vmask*wet*vec3(.109,.066,.058);
 sparkle+=vmask*eye*film*vec3(.037,.048,.063);
 float arc=smoothstep(.13,.76,coord.y)*exp(-40.*(r-.73)*(r-.73));
 sparkle+=vmask*eye*(vec3(.047,.046,.05)*(1.-iris)+iris*(shine*vec3(.94,.86,.71)+vec3(.058,.025,.011)*arc+.055*vec3(.82,.85,1.)*exp(-4.*length(coord-lamp))));
}`
// Use the same landmarks for studio and moving heads. Leave facial hair,
// jewellery and the distant LOD in the source materials. The orbital mask
// separates reflected highlights from the iris response in strong backlight.
const complexionLJ=`
vec4 porcelainLJ(vec3 p,inout vec3 base,inout float rough,inout float metallic,inout vec3 ns,vec3 smoothN,out float relief){
 relief=0.;
 vec2 pt=vec2(abs(p.x),.75-p.y)*2142.85714;
 pt.y+=270.-eyeLJ.y;
 float aa=max(fwidth(pt.x),fwidth(pt.y));
 float mask=(1.-smoothstep(.021,.042,abs(p.z-faceLJ.x)))*(1.-smoothstep(6.,19.,aa));
 if(mask<.001||pt.x>166.||abs(pt.y)>227.)return vec4(0.);
 float h=faceLJ.y-eyeLJ.y;
 float y=pt.y/h,x=pt.x/eyeLJ.x;
 float female=faceLJ.w;
 float chroma=smoothstep(.024,.13,base.r-base.b)*smoothstep(.049,.258,base.r);
 float oval=mask*(1.-smoothstep(1.36,2.,x))*(1.-smoothstep(.80,1.07,abs(y-.34)));
 float tissue=chroma*oval;
 float nose=velvet2LJ(x*5.2,(y-.35)*3.2);
 float flank=velvet2LJ((x-.244)*7.8,(y-.37)*3.9);
 float nostril=velvet2LJ((x-.255)*10.5,(y-.669)*19.);
 float cheek=velvet2LJ((x-.995)*1.97,(y-.416)*4.2);
 float orbital=velvet2LJ((x-.839)*2.46,(y+.044)*6.4);
 float apple=clamp(cheek*(.63+.37*female),0.,1.);
 vec3 warm=vec3(.055,-.037,-.018)*apple+vec3(.039,.021,.008)*nose;
 float philtrum=velvet2LJ(x*9.,(y-.809)*13.);
 float lightSide=velvet2LJ((x-.119)*15.,(y-.812)*10.);
 base*=1.+tissue*(.032*lightSide-.067*philtrum);
 base*=vec3(1.)+tissue*(warm-vec3(.109*flank+.139*nostril+.086*orbital));
 metallic*=1.-.98*tissue;
 rough=mix(rough,.652-.097*nose-.041*cheek,.72*tissue);
 ns=normalize(mix(ns,smoothN,tissue*.41));
 float lipX=pt.x/faceLJ.z;
 float lipY=(pt.y-h)/13.+.122*velvetLJ((lipX-.24)*6.)-.097*velvetLJ(lipX*6.);
 float lip=mask*(1.-smoothstep(.59,1.09,lipX))*velvetLJ(lipY*1.29);
 float bare=1.-step(6.2,browLJ.w);
 float crease=lip*velvetLJ(lipY*5.45);
 base*=vec3(1.)-vec3(.048,.079,.063)*crease*(.77+.38*bare);
 // Recover the seam and moustache where the scene's wrap light
 // overwhelms the dark pigment. The cabinet has its own beard lighting.
 float under=velvetLJ((y-.941-.076*lipX)*8.2)*(1.-smoothstep(.78,1.43,lipX));
 float whiskers=mask*(1.-bare)*under*(1.-smoothstep(.13,.44,base.r));
 float wing=velvet2LJ((y-.675)*17.,(x-.225)*9.1);
 relief=min(.49,.38*crease+.31*whiskers+.17*mask*wing);
 // Respect the closed lashes on C04, including across the moving rig.
 float u=(pt.x-eyeLJ.x)/eyeLJ.z;
 float v=pt.y+u*(2.+female*2.6);
 float e=eyeLJ.w*(1.-.107*female);
 #ifdef LJ_READER
 // Through the entire blink the lid lies within +/- e. Keep a margin
 // beyond the 2.6 + .55 * aa feather before skipping the pupil and lid.
 if(abs(u)>=1.07||abs(v)>e+3.+.55*aa||abs(p.z-faceLJ.x-.005*u)>=.015)
    return vec4(tissue,0.,0.,lip*(.43+.57*bare));
 #endif
 float top=pow(clamp(1.-u*u,0.,1.),.82);
 float band=e<.1?abs(v-6.*top+2.)-3.:abs(v+(.115-.885*gazeLJ.z)*e*top)-.885*e*top*(1.-gazeLJ.z);
 float lid=mask*(1.-smoothstep(.83,1.07,abs(u)))*(1.-smoothstep(-1.,2.6+.55*aa,band));
 lid*=1.-smoothstep(.006,.015,abs(p.z-faceLJ.x-.005*u));
 vec2 c=pupilCoordLJ(vec2(pt.x-eyeLJ.x,pt.y),e,p.x);
 float pupil=lid*(1.-gazeLJ.z)*(1.-smoothstep(.32,.66,length(c)))*step(.1,e);
 return vec4(tissue,lid,pupil,lip*(.43+.57*bare));
}
void finishLJ(inout vec3 light,vec3 albedo,vec4 zones){
 if(dot(zones,vec4(1.))<.002)return;
 float lum=dot(light,vec3(.213,.715,.072));
 vec3 hue=albedo/max(.044,dot(albedo,vec3(.213,.715,.072)));
 float low=1.-smoothstep(.045,.53,lum);
 // Retain the pigment of the lips under broad indirect lighting.
 light*=mix(vec3(1.),clamp(hue,vec3(.26),vec3(1.64)),low*(.118*zones.x+.38*zones.w));
 light*=1.-zones.w*(.01+.026*low);
 // Clamp the broad metallic reflection only. The two small corneal
 // reflections will be added afterwards, still following the key light.
 vec3 irisLimit=albedo*vec3(1.07,1.02,1.)+vec3(.016,.011,.009);
 light=mix(light,min(light,irisLimit),mix(.93,.57,1.-step(.1,eyeLJ.w))*zones.y);
 light*=1.-.48*zones.z;
}
`
const colours=[0xdcaea2,0xeea69a,0xe6b4b1,0xdab4b0,0xb37d64,0xb77a5b]
// Both C01 programs have private cache keys. Give the compiler the fixed
// landmarks and outfit ID so it can eliminate other subjects' branches.
// Gaze, bind transform, pigments, light and all sampler bindings stay live.
export function specializeReader(shader){
 const literal=v=>Number.isInteger(v)?v.toFixed(1):String(v)
 shader.fragmentShader='#define LJ_READER\n'+shader.fragmentShader.replace(
   /uniform vec4 (gownLJ|eyeLJ|faceLJ|browLJ);/g,(_,name)=>{
     const values=shader.uniforms[name].value.toArray().map(literal)
     return 'const vec4 '+name+'=vec4('+values.join(',')+');'
   })
}
export function enrich(shader,i,matrix,zone='face'){
 dress(shader,i)
 dyeUniforms(shader,i)
 const [x,y,w,h,z,lip,r,thickness,style]=faces[i]
 Object.assign(shader.uniforms,{
   gazeLJ:{value:matrix?new T.Vector3():gazes[i]},eyeLJ:{value:new T.Vector4(x,y,w,h)},faceLJ:{value:new T.Vector4(z,lip,r,style)},
   inkLJ:{value:new T.Color(colours[i])},
   browLJ:{value:new T.Vector4(...brows[i])},teaLJ:{value:new T.Color(irides[i])}
 })
 if(matrix)shader.uniforms.plateLJ={value:matrix}
 shader.vertexShader='varying vec3 localLJ;'+(matrix?'uniform mat4 plateLJ;':'')+'\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nlocalLJ='+(matrix?'(plateLJ*vec4(position,1.)).xyz':'position*(1.881/1.8)-vec3(0.,.9405,0.)')+';')
 // Other regions have no eyelids, irises or mobile lip highlights.
 // Keep the same vertex code across the border, including skinning.
 if(zone!=='face'){
   const coat=zone==='cloth'
   shader.fragmentShader=shader.fragmentShader
    .replace('void main() {',damask+iris.slice(0,iris.indexOf('void enamelLJ'))+dyes+'\nvoid main() {')
    .replace('#include <map_fragment>','#include <map_fragment>'+(coat?'':dyeBegin))
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      embroider(localLJ,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal,vViewPosition);
      vec4 planesLJ=vec4(0.);
      ${coat?'':`vec3 catchLight=vec3(0.);float reliefLJ=0.;${dyeSurface}`}`)
   return
 }
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',damask+(i===0?iris.slice(0,iris.indexOf('void enamelLJ'))+readerFace:iris)+complexionLJ+dyes+'\nvoid main() {')
  .replace('#include <map_fragment>','#include <map_fragment>'+dyeBegin)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   embroider(localLJ,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal,vViewPosition);
   vec3 catchLight;
   enamelLJ(localLJ,diffuseColor.rgb,roughnessFactor,metalnessFactor,catchLight);
   float reliefLJ;
   vec4 planesLJ=porcelainLJ(localLJ,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal,nonPerturbedNormal,reliefLJ);
   ${dyeSurface}
  `)
  .replace('#include <opaque_fragment>',`finishLJ(outgoingLight,diffuseColor.rgb,planesLJ);
   ${matrix?'':'outgoingLight*=1.-reliefLJ*(1.-smoothstep(.072,.368,outgoingLight.g));'}
   if(gownLJ.z<.5){
     // Preserve the natural vermilion and the volume of the lower lip in
     // warm backlight, which washes out the albedo on the game rig.
     vec2 mouthLJ=vec2(abs(localLJ.x),.75-localLJ.y)*2142.85714;
     float xLipLJ=mouthLJ.x/faceLJ.z;
     float vLipLJ=mouthLJ.y+270.-faceLJ.y;
     float lensLJ=1.-smoothstep(.0021,.007,length(fwidth(localLJ)));
     if(gazeLJ.z>.08&&abs(vLipLJ+127.)<31.){
       // Reduce the baked ridge on a fully lowered lid. Leave the actual
       // moving lash and the warm reflected shadow under the brow intact.
       float uLJ=(mouthLJ.x-eyeLJ.x)/eyeLJ.z;
       float yLJ=vLipLJ+127.+2.86*uLJ;
       float lidLJ=pow(max(0.,1.-uLJ*uLJ),.82);
       float ynLJ=mix(-eyeLJ.w*lidLJ,(.762*eyeLJ.w-.94)*lidLJ,gazeLJ.z);
       float softenLJ=smoothstep(.08,.87,gazeLJ.z)*lensLJ*(1.-smoothstep(.75,1.09,abs(uLJ)));
       softenLJ*=smoothstep(-23.,-11.5,yLJ)*(1.-smoothstep(ynLJ-4.,ynLJ-1.6,yLJ));
       softenLJ*=1.-smoothstep(.006,.012,abs(localLJ.z+.089-.004*uLJ));
       // Keep the closed orbital dome continuous. The baked open-eye
       // highlights and a hard rim would otherwise survive on the lid.
       float curveLJ=velvetLJ((yLJ+3.6)*.094)*lidLJ;
       float lightLJ=.18+.82*smoothstep(.28,3.65,length(directionalLights[0].color));
       float fallLJ=.92-.116*sign(localLJ.x)+.1*uLJ;
       vec3 domeLJ=vec3(.239,.110,.071)*lightLJ*fallLJ*(.57+.36*curveLJ+.12*smoothstep(-13.,1.,yLJ));
       outgoingLight=mix(outgoingLight,domeLJ,softenLJ*.98);
     }
     if(xLipLJ<1.22&&abs(vLipLJ)<32.&&lensLJ>.002){
       float bowLJ=velvetLJ((xLipLJ-.239)*5.7);
       float seamLJ=vLipLJ+1.51*bowLJ-1.05*velvetLJ(xLipLJ*7.2)+.87*xLipLJ*xLipLJ;
       float lobeLJ=1.-smoothstep(.12,1.108,xLipLJ);
       float turnLJ=smoothstep(-.6,2.4,seamLJ);
       float deepLJ=mix(10.41+2.2*bowLJ,14.97,turnLJ);
       float spanLJ=2.31+deepLJ*lobeLJ;
       float maskLJ=(1.-smoothstep(.59*spanLJ,1.28*spanLJ,abs(seamLJ)))*(1.-smoothstep(.78,1.05,xLipLJ));
       maskLJ*=lensLJ*(1.-smoothstep(.012,.022,abs(localLJ.z+.1)));
       float adaption=smoothstep(.012,.32,outgoingLight.r);
       vec3 tintLJ=mix(vec3(.229,.075,.065),vec3(.398,.149,.111),turnLJ)*(.43+.87*adaption);
       float openingLJ=velvetLJ(seamLJ*.58);
       outgoingLight=mix(outgoingLight,tintLJ,.379*maskLJ*(1.-.9*openingLJ));
       outgoingLight*=1.-maskLJ*vec3(.018,.063,.081);
     }
     outgoingLight*=1.+planesLJ.x*vec3(.028,.013,-.008);
   }
   outgoingLight+=catchLight*${matrix?'1.':'(.73+.25*smoothstep(.03,.28,outgoingLight.r))'};
   #include <opaque_fragment>`)
}
// Both views resolve the same parting, fringe and whiskers in bind space.
// Filter by pixel footprint so moving heads don't shimmer in the distance.
const tresses=`
   // Directional bundles sweep out from the part and turn behind the ear.
   // Use projected derivatives to suppress widths below one texel.
   vec3 strandP=vec3(abs(localLJ.x),localLJ.y-cheekY,localLJ.z-faceLJ.x);
   // All scalp and beard weights are zero for the lower robe. The extra
   // 80 mm of margin keeps derivative quads clear of the falloff.
   float readerLJ=1.-step(.5,gownLJ.z);
   float pull=0.,longP=0.,sideP=0.,flow=0.,fineFibre=0.,etch=0.;
   float silver=1.-step(.01,eyeLJ.w),silkLocks=0.,beard=0.,whisker=0.;
   if(localLJ.y>.43){
   float behind=smoothstep(-.006,.071,strandP.z);
   float scalp=smoothstep(.023,.061,strandP.y);
   float temples=smoothstep(.052,.079,strandP.x);
   float drape=1.-smoothstep(-.085,-.043,strandP.y);
   float fringe=1.-smoothstep(-.026,-.007,strandP.z);
   float crownMask=max(max(scalp,temples),fringe*(1.-smoothstep(.054,.082,-strandP.z)))*(1.-smoothstep(.104,.185,strandP.y));
   float salt=smoothstep(.86,.995,diffuseColor.b/max(.0001,diffuseColor.r));
   float coiffure=smoothstep(-.191,-.061,strandP.y)*max(crownMask,behind);
   float hairTone=mix(hair,max(hair,salt*.95*(1.-smoothstep(.23,.52,v))),silver);
   float nearLocks=1.-smoothstep(.0018,.0046,length(fwidth(localLJ)));
   silkLocks=max(coiffure*hairTone,areasLJ.y)*nearLocks;
   pull=smoothstep(-.048,.041,strandP.y+strandP.z*.23)*(1.-.78*drape);
   pull*=1.-silver*(1.-temples)*(1.-behind);
   longP=strandP.x+.094*strandP.z+.14*strandP.y+.0041*sin(strandP.y*38.+strandP.z*24.+strandP.x*13.);
   vec2 partG=vec2((strandP.x-.042)*.90,strandP.y-.016+.17*strandP.z);
   sideP=length(partG)+.0067*sin(strandP.x*41.+strandP.y*24.-.31);
   float frontP=strandP.x-.52*strandP.y+.40*strandP.z+.0042*sin(strandP.y*41.);
   float fallLJ=(1.-smoothstep(.007,.056,strandP.z))*(1.-smoothstep(.039,.078,strandP.x));
   float sideFall=1.-smoothstep(.016,.045,strandP.x);
   float drapeLJ=fallLJ*(1.-silver)*(1.-smoothstep(.059,.138,strandP.y));
   float switchLJ=mix(.85*sideFall,.08,step(.5,faceLJ.w));
   float catchLJ=(1.-smoothstep(.1,.4,abs(eyeLJ.x-76.5)))*.76*sideFall;
   pull*=1.-drapeLJ*max(switchLJ,catchLJ);
   float fringeLJ=readerLJ*(1.-smoothstep(.048,.075,strandP.x))*(1.-smoothstep(.000,.029,strandP.z))*(1.-smoothstep(.033,.074,strandP.y));
   pull*=1.-.91*fringeLJ;
   longP=mix(longP,frontP,.26*drapeLJ*(1.-fringeLJ));
   float bandLJ=readerLJ*smoothstep(.037,.053,strandP.x)*(1.-smoothstep(.021,.062,strandP.z))*(1.-smoothstep(.033,.074,abs(strandP.y+.016)));
   float coolLJ=1.-smoothstep(.022,.14,diffuseColor.r-diffuseColor.b);
   diffuseColor.rgb*=1.-.61*bandLJ*coolLJ;
   silkLocks*=1.-.23*readerLJ;
   vec2 lockC=vec2(longP,sideP);
   lockC+=.00043*sin(lockC*257.+vec2(0.,.891)+strandP.y*26.)+.00027*cos(lockC*644.+strandP.x*27.);
   vec2 flowFilter=1.-smoothstep(vec2(.00035),vec2(.00116),fwidth(lockC));
   vec2 filament=vec2(0.),folds=vec2(0.);
   vec2 foldFilter=1.-smoothstep(vec2(.0014),vec2(.004),fwidth(lockC));
   if(silkLocks>.00001){
     filament=(.41*sin(lockC*2153.+.34*cos(lockC*1237.))+.37*sin(lockC*3241.-1.05)+.22*sin(lockC*5136.+.54))*flowFilter;
     folds=(.51*sin(lockC*457.)+.34*sin(lockC*761.+.66)+.15*sin(lockC*1129.))*foldFilter;
   }
   float bundle=mix(folds.x,folds.y,pull);
   fineFibre=mix(filament.x,filament.y,pull);
   flow=(.152*fineFibre+.063*bundle)*silkLocks;
   diffuseColor.rgb*=1.+flow*.41;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.07,1.063,1.014)+vec3(.027,.026,.019),silver*silkLocks*.83);
   etch=clamp((.316+.072*fineFibre+.043*bundle)*silkLocks,0.,1.);
   roughnessFactor=mix(roughnessFactor,.528-.105*flow,silkLocks);
   float chin=2142.85714*(.75-yHead)+270.-faceLJ.y;
   float beardGate=step(6.2,browLJ.w)*(1.-smoothstep(.025,.039,strandP.x))*(1.-smoothstep(.003,.017,strandP.z));
   beardGate*=1.-smoothstep(.062,.213,v);
   float beardArea=beardGate*(smoothstep(37.,67.,chin)*(1.-smoothstep(108.,139.,chin))+.79*velvetLJ((chin+13.-270.*strandP.x)*.088));
   float swoop=strandP.x*(1.+.0023*chin)+.0016*sin(.073*chin+strandP.x*207.);
   whisker=0.;
   if(beardArea>.00001)whisker=sin(2637.*swoop+.26*chin)+sin(3341.*swoop+.04*chin);
   beard=beardArea*(1.-smoothstep(.00041,.0011,fwidth(swoop)));
   diffuseColor.rgb*=1.+.059*beard*whisker;
   }
`
export const gameLocks=`
   float cheekY=.75-(eyeLJ.y-270.)*.00046667;
   float yHead=localLJ.y;
   float v=dot(diffuseColor.rgb,vec3(.23,.69,.08));
   float hair=smoothstep(.447,.608,localLJ.y)*(1.-smoothstep(.022,.112,v));
   ${tresses}
`
export function jewelry(m,plate,idx,gaze){
 m.normalScale?.setScalar(.62)
 m.customProgramCacheKey=()=> 'cabinet-cloth-v3'+(idx===0?'-reader-v2':'')
 m.onBeforeCompile=s=>{
  enrich(s,idx,plate)
  if(gaze)s.uniforms.gazeLJ.value=gaze
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float region=smoothstep(.447,.608,localLJ.y);
   float yHead=localLJ.y;
   
   float v=dot(diffuseColor.rgb,vec3(.23,.69,.08));
   float warm=diffuseColor.r-diffuseColor.b;
   float red=smoothstep(.14,.46,diffuseColor.r-diffuseColor.g);
   float leaf=smoothstep(.095,.31,warm)*smoothstep(.13,.26,diffuseColor.g)*(1.-red);
   // Brocade is laid on the original cloth, fading to the base weave where it turns.
   float cheekY=.75-(eyeLJ.y-270.)*.00046667;
   float faceSpace=(1.-smoothstep(.058,.088,abs(localLJ.x)))*(1.-smoothstep(.040,.061,abs(yHead-cheekY+.025)))*step(localLJ.z,-.01);
   float neckline=1.-smoothstep(.548,.618,yHead);
   float shoulders=(1.-smoothstep(.029,.034,abs(eyeLJ.x-76.5)))*smoothstep(.421,.472,yHead)*neckline;
   float flesh=max(max(faceSpace,shoulders),.98*smoothstep(.06,.135,v)*smoothstep(.05,.13,warm)*region);
   float gold=max(leaf,metalnessFactor*.49)*(1.-flesh);
   float skin=flesh*smoothstep(.04,.22,v)*(1.-areasLJ.y);
   float hair=max(areasLJ.y,region*(1.-smoothstep(.022,.116,v)));
   float silk=(1.-region)*(1.-gold);
   vec2 loom=localLJ.xy*vec2(2670.,1980.)+localLJ.z*vec2(663.,-520.);
   vec2 visible=1.-smoothstep(vec2(.61),vec2(2.39),fwidth(loom));
   float spun=dot(visible,sin(loom))*.5;
   diffuseColor.rgb*=1.+silk*spun*.039;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.03,.986,.976),skin);
   normal=normalize(mix(normal,nonPerturbedNormal,clamp(.82*skin+.23*hair,0.,1.)));
   if(eyeLJ.x>75.&&eyeLJ.x<80.5&&localLJ.y<.42&&localLJ.z<-.03){
    vec2 piece=vec2(abs(localLJ.x),localLJ.y);
    float fine=1.-smoothstep(.0009,.004,length(fwidth(piece)));
    vec2 a=piece*vec2(13.,11.);
    a.x+=.20*sin(a.y*3.1);
    a.y+=.47*floor(a.x);
    vec2 petal=fract(a)-.5;
    float phi=atan(petal.y,petal.x+.0001);
    float ring=length(petal);
    float lobe=.234+.073*cos(5.*phi+a.y*.47);
    float edge=abs(ring-lobe);
    float wire=exp(-2400.*edge*edge)+.7*exp(-2000.*pow(abs(ring-lobe*.58),2.));
    float thread=sin(227.*ring+6.*phi);
    float pollen=(1.-smoothstep(.033,.063,ring));
    float field=smoothstep(.12,.33,v)*(1.-smoothstep(.34,.442,yHead))*(.82+.15*thread);
    float motif=min(1.,.61*wire+.87*pollen);
    float stitch=fine*field*motif;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.53,.227),.56*stitch);
    roughnessFactor-=stitch*.124;metalnessFactor+=stitch*.43;
   }
   float cheek=exp(-1343.*pow(abs(abs(localLJ.x)-.042),2.)-2550.*pow(abs(yHead-cheekY+.018),2.));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.997,.968,.955),skin*faceLJ.w*cheek);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.565,.321,.241),.059*skin*faceLJ.w);
   roughnessFactor=clamp(mix(roughnessFactor,.665-.252*gold-.087*hair-.096*skin+.033*spun,.78),.26,.86);
   metalnessFactor=clamp(.13*metalnessFactor+.73*gold,0.,.91)*(1.-flesh);
   ${tresses}
   float skinPlane=skin*(1.-silkLocks);
   float noseBridge=velvetLJ(localLJ.x*113.)*velvetLJ((strandP.y+.019)*28.);
   float cheekPlane=velvetLJ((strandP.x-.038)*44.)*velvetLJ((strandP.y+.025)*62.);
   roughnessFactor=mix(roughnessFactor,.683-.113*noseBridge-.044*cheekPlane,skinPlane);
   diffuseColor.rgb*=1.+skinPlane*(vec3(.015,.003,-.009)*noseBridge+vec3(.019,.006,.008)*cheekPlane);
  `).replace('#include <opaque_fragment>',`
   vec3 V=normalize(vViewPosition),K=directionalLights[0].direction;
   vec3 n=normalize(mix(normal,nonPerturbedNormal,.26));
   float rim=pow(max(0.,1.-abs(dot(n,V))),2.16);
   float back=smoothstep(-.4,.61,dot(n,directionalLights[1].direction));
   float glint=pow(max(0.,dot(n,normalize(K+V))),10.);
   float soft=1.-smoothstep(-.44,.78,dot(n,K));
   outgoingLight+=skin*diffuseColor.rgb*vec3(.237,.154,.135)*soft;
   outgoingLight+=skin*(.026+.09*soft)*diffuseColor.rgb;
   outgoingLight+=hair*vec3(.004,.004,.005);
   float hairGlint=pow(max(0.,dot(n,normalize(K+V))),4.);
   float sweepG=velvetLJ((strandP.y-.052+.028*sin(strandP.x*53.)-.25*strandP.z)*45.);
   float sheenG=(.28+.48*sweepG+.36*hairGlint)*(.45+.55*back);
   vec3 amberG=mix(vec3(.047,.052,.073),vec3(.125,.074,.043),back);
   outgoingLight+=amberG*etch*sheenG*(.51+.39*hairGlint);
   outgoingLight+=vec3(.011,.008,.006)*beard*(.49+.25*whisker);
   outgoingLight+=rim*mix(vec3(.041,.068,.102),vec3(.57,.29,.118),back)*(.32+.21*hair+.44*silk+.55*gold)*(.9+.74*flow);
   // Diffuse bounce below the cheekbone with a restrained glint on the nose.
   float turnFace=smoothstep(-.12,.97,dot(K,n));
   outgoingLight+=skinPlane*(1.-turnFace)*vec3(.021,.009,.005)*smoothstep(.069,.275,v);
   outgoingLight+=skinPlane*(.024*noseBridge+.016*cheekPlane)*vec3(1.,.82,.71)*glint;
   outgoingLight+=glint*(vec3(.092,.054,.025)*gold+vec3(.023,.017,.012)*silk);
   outgoingLight+=diffuseColor.rgb*vec3(.062,.045,.037)*silk;
   #include <opaque_fragment>`)
  balanceDye(s)
  if(idx===0)specializeReader(s)
 }
}
