import {silkField,weaveHead} from './portrait-weave.js'
import * as T from 'three'
// A single shared two-panel data map per actor, not a retouch on a camera frame.
// Loaded in parallel with the GLB and shared between the two renderers.
const fields=new Map(),loading=new Map()
export function preloadDye(id){
 if(!/^C0[1-6]$/.test(id)||!globalThis.DecompressionStream)return
 if(!loading.has(id))loading.set(id,(async()=>{
   const res=await fetch('assets/lod/dye-'+id+'.vol')
   if(!res.ok)throw Error(String(res.status))
   const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   if(raw.byteLength!==1024*512*4)throw Error('portrait dimensions')
   const tex=new T.DataTexture(new Uint8Array(raw),1024,512)
   tex.name='Dye '+id
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
   tex.generateMipmaps=true;tex.needsUpdate=true
   fields.set(Number(id.slice(1))-1,tex)
 })().catch(e=>{console.warn('portrait map',id,e);loading.delete(id)}))
 return loading.get(id)
}
export function dyeUniforms(s,i){
 const tx=fields.get(i)
 s.uniforms.dyeMapLJ={value:tx||null}
 s.uniforms.hasDyeLJ={value:!!tx}
 s.uniforms.silkFieldLJ={value:silkField()}
}
// Final albedo lives in the same linear working space as Three's base map.
// Only the hair pigment is reconstructed across spill. Reflectance, contact
// shadows and the colour of direct light remain tied to the moving head.
export const dyes=`
uniform sampler2D dyeMapLJ;
uniform bool hasDyeLJ;
${weaveHead}
vec3 recolourLJ(inout vec3 base,vec3 p){
 float cy=.75-(eyeLJ.y-270.)*.00046666667;
 vec3 q=(p-vec3(0.,cy,faceLJ.x))*1000.;
 vec2 st=q.xy*vec2(1./512.,1./320.)+vec2(.25,.50);
 vec2 dx=dFdx(st),dy=dFdy(st);
 float x=abs(q.x),y=q.y,z=q.z;
 if(!hasDyeLJ||y< -268.||y>159.||x>126.||z>237.||z< -62.)return vec3(0.);
 if(gownLJ.z<.5&&y< -90.){
   // Follow the overlapping bands of ivory silk at the reader's neckline.
   float ht=clamp((-y-100.)/105.,0.,1.);
   float collar=smoothstep(-259.,-191.,y)*(1.-smoothstep(-129.,-101.,y));
   collar*=1.-smoothstep(12.,20.,abs(x-max(3.,43.-.448*(-y-100.))));
   collar*=1.-smoothstep(11.,18.,abs(z-(71.-61.*ht)));
   float fabric=dot(base,vec3(.2,.71,.09));
   collar*=smoothstep(.12,.41,fabric)*(1.-smoothstep(.144,.293,base.r-base.b));
   base=mix(base,vec3(.774,.704,.641)*(.81+.21*fabric),collar*.86);
 }
 if(abs(gownLJ.z-3.)<.5&&y< -91.){
    // Remove the grey baked relief behind the articulated gold setting.
    float n=smoothstep(-207.,-161.,y)*(1.-smoothstep(-119.,-93.,y));
    n*=(1.-smoothstep(36.,53.,x))*smoothstep(23.,45.,z)*(1.-smoothstep(96.,153.,z));
    base=mix(base,vec3(.687,.445,.379)*(.91+.16*base.g),.71*n);
    if(y< -116.)return vec3(n*.86,0.,0.);
 }
 if(y< -159.)return vec3(0.);
 vec4 pigment=textureGrad(dyeMapLJ,st,dx,dy);
 vec4 cut=textureGrad(dyeMapLJ,st+vec2(.5,0.),dx,dy);
 float lockLJ=0.,warmEnds=0.,shellTint=0.;
 float reader=1.-step(.5,gownLJ.z);
 float su=1.-step(.5,abs(gownLJ.z-3.));
 float elder=step(4.5,gownLJ.z);
 float v=dot(base,vec3(.226,.697,.077));
 float red=base.r-base.b;
 float dark=1.-smoothstep(.052,.185,v);
 float dyed=(1.-smoothstep(101.,125.,x))*(1.-smoothstep(119.,156.,y))*smoothstep(-153.,-103.,y);
 float fore=cut.b*(1.-smoothstep(-2.4,1.6,z-(cut.r*85.-45.)));
 float side=cut.g*(1.-smoothstep(cut.a*170.-6.,cut.a*170.+3.,z));
 float rear=smoothstep(41.,78.,z)*smoothstep(-67.,35.,y);
 float scalp=1.-smoothstep(74.,139.,y);
 float trinket=smoothstep(57.,85.,y)*smoothstep(.042,.205,v)+smoothstep(78.,100.,x)*smoothstep(.042,.21,v);
 float crest=smoothstep(80.,115.,y)+smoothstep(80.,108.,x);
 if(su>.5)trinket=clamp(crest,0.,1.)*smoothstep(.17,.37,v);
 float fringe=max(fore,side)*(1.-clamp(trinket,0.,1.));
 // At this point the elder's hair parts high above the brow, revealing
 // more forehead. At the temples the eyebrow is grey, not a dark lock.
 fringe*=1.-elder*smoothstep(.036,.135,v);
 if(reader>.5){
    // The scan put skin colour on the camera-right temple lock, even
    // where it crosses the outer lid. Restrict dye by depth: a section
    // through this curl reaches the cheek just behind its back surface.
    if(q.x< -32.&&q.x> -65.&&y<39.&&y> -36.){
       float ridge=45.67+y*(-.365+y*(.00748+.000266*y));
       float arc=x-ridge;
       float boundary=4.17+y*(-.5845+y*(.01002-.000088*y))+.36*arc;
       float curlDepth=1.-smoothstep(boundary-1.32,boundary+.48,z);
       float trail=smoothstep(-34.,-16.,y)*(1.-smoothstep(21.,38.,y));
       float strand=(1.-smoothstep(3.65,6.98,abs(arc-.74)))*trail;
       float u=arc+.054*y+.51*sin(.108*y);
       float aa=1.-smoothstep(.001,.0024,length(dx)+length(dy));
       float comb=.51*sin(2.54*u)+.22*sin(4.12*u+1.)+.24*sin(1.33*u);
       fringe=max(fringe,curlDepth*strand);
       lockLJ=curlDepth*strand*(.21+.092*sin(1.24*u)+.24*comb*aa);
    }
    float stray=(1.-smoothstep(1.03,2.28,abs(q.x-14.-.24*max(y,0.))))*
       smoothstep(-5.,.2,y)*(1.-smoothstep(11.,18.,y))*(1.-smoothstep(-9.,-7.,z));
    fringe=max(fringe,.967*stray);
    if(y>18.&&z< -8.){
       float loose=(1.-smoothstep(.35,1.82,abs(q.x+23.2+.75*sin(.22*y))))*smoothstep(18.,35.,y)*(1.-smoothstep(-11.,-8.,z));
       fringe=max(fringe,loose*.86);
    }
    // All hanging curls and ear masks fade out by y=-11 mm. Their
    // nearest extent in depth is the cheek circle tangent to z=0.
    if(y< -11.&&z>0.){
       float t=clamp((-y-27.)/42.,0.,1.);
       float arch=sin(3.14*t);
       float tip=1.-smoothstep(.66,.996,t);
       vec2 curl=vec2(53.-11.7*t+1.97*arch,22.+17.*t+4.*arch);
       float wisp=1.-smoothstep(.27,3.2,length((vec2(x,z)-curl)*vec2(1.,1.28)));

       // Keep the tip on the visible surface, not on the cheek behind it.
       if(q.x>0.){
         vec2 a=vec2(53.5-12.3*t+2.25*arch,22.8+16.6*t+4.9*arch);
         float hook=1.-smoothstep(1.1,3.35,length((vec2(x,z)-a)*vec2(1.,1.2)));
         wisp=max(.76*wisp,.991*hook);
         tip=1.-smoothstep(.78,1.,t);
       }else{
         // The last few mm separate from the jaw. Keep the pigment on
         // the filament to the end, not on the cheek behind its tip.
         float end=smoothstep(58.,70.,-y);
         vec2 trailing=vec2(54.2+.321*(y+28.),21.8+18.*t+5.3*arch);
         trailing.x-=1.2*end;
         float strand=1.-smoothstep(.74,1.65,length((vec2(x,z)-trailing)*vec2(1.,.92)));
         wisp=max(.78*wisp,strand);
         tip=.943-.51*smoothstep(65.5,71.3,-y);
       }
       float ear=smoothstep(53.,59.,x)*smoothstep(44.,53.,z)*(1.-smoothstep(64.,77.,z))*smoothstep(-133.,-94.,y)*(1.-smoothstep(-39.,-27.,y));
       float cheek=step(0.,q.x)*(1.-smoothstep(3.2,5.8,length(vec2(x-45.8+3.6*t*t,z-5.8-7.6*t))))*smoothstep(-69.,-61.,y);
       ear*=.81+.12*smoothstep(-89.,-54.,y);
       // Carry the broad swept temple curls to the ear, where pale
       // source texels were visible through the ends of the locks.
       float sweptTip=smoothstep(60.,66.,x)*smoothstep(32.,47.,z)*
         (1.-smoothstep(71.,77.,z))*smoothstep(-37.,-29.,y)*(1.-smoothstep(-17.,-11.,y));
       ear=max(ear,.986*sweptTip);
       fringe=max(fringe,max(max(wisp*tip,cheek*.974)*(1.-smoothstep(-23.,-16.,y)),ear));
    }
 }
 if(abs(gownLJ.z-1.)<.5){
   // C02's two narrow locks in front of each lobe were captured
   // with the colour of the neck. Follow both in section, preserving
   // the ear above, the jaw behind and the hanging pearl ornaments.
   float down=-y;
   float line=x+.27*down+.095*max(0.,down-55.);
   float outer=smoothstep(73.76,74.36,line);
   float band=smoothstep(55.,57.,z)*(1.-smoothstep(85.,87.,z));
   float roots=smoothstep(25.,35.,down)*(1.-smoothstep(98.,101.,down));
   float eartail=outer*band*roots;
   float wave=smoothstep(65.,67.,x)*(1.-smoothstep(66.,69.7,z))*
     smoothstep(28.,51.,z)*smoothstep(3.,13.,down)*(1.-smoothstep(28.,36.,down));
   // Two dark spill patches on the concha behind the fine temple curl.
   // Preserve the actual shadow, high rim and attached hair in front.
   float bowl=smoothstep(68.,74.,z)*(1.-smoothstep(98.,105.,z))*
     smoothstep(1.,7.,down)*(1.-smoothstep(18.,25.,down));
   shellTint=bowl*smoothstep(61.,67.,x)*(1.-smoothstep(74.,78.,x));
   warmEnds=eartail*smoothstep(22.,44.,down)*(.68+.32*smoothstep(70.,80.,z));
   fringe=max(fringe,.996*max(eartail,wave));
 }
 if(abs(gownLJ.z-2.)<.5){
   // Recess of the sculpted curl above the brow. Keep the pallor of
   // the brow bone, which is several mm behind this short loose tip.
   float forelock=smoothstep(18.,29.,y)*(1.-smoothstep(48.,63.,y))*
     (1.-smoothstep(-21.,-16.5,z))*smoothstep(7.,21.,x);
   fringe=max(fringe,forelock*.96);
   float swept=1.-smoothstep(1.3,4.75,abs(x-(15.3+.46*(y-25.))));
   fringe=max(fringe,.92*swept*smoothstep(19.,24.,y)*(1.-smoothstep(41.,54.,y))*(1.-smoothstep(-14.,-9.,z)));
 }
 if(abs(gownLJ.z-4.)<.5){
   float w=smoothstep(17.,28.,y)*(1.-smoothstep(44.,57.,y));
   float forelock=(1.-smoothstep(1.23,6.1,abs(abs(q.x)-27.4-(y-29.)*.30)))*(1.-smoothstep(-14.,-9.7,z));
   fringe=max(fringe,w*forelock*.70);
 }
 // Keep the central planes of the two swept chignons continuous.
 // Leave the circlet, inlaid petals and skin in front of these masses.
 float coiffure=step(.5,gownLJ.z)*(1.-step(2.5,gownLJ.z));
 float band=coiffure*smoothstep(8.,28.,x)*(1.-smoothstep(77.,96.,x))
    *smoothstep(7.,39.,y+.41*x)*(1.-smoothstep(76.,93.,y))
    *(1.-smoothstep(.042,.096,v))*(1.-smoothstep(-.02,.024,red-.02));
 float hair=max(.93*band,max(fringe,max(rear,cut.g)*dark*.92))*dyed;
 hair*=1.-.925*shellTint;
 base=mix(base,vec3(.419,.191,.153),shellTint*.78*(1.-smoothstep(.013,.19,v)));
 float root=smoothstep(.63,.97,hair);
 float protect=smoothstep(-22.,-7.,y)*(1.-smoothstep(33.,56.,y))*smoothstep(24.,45.,x);
 float bare=smoothstep(.018,.151,v);
 float skin=pigment.a*bare*(1.-smoothstep(23.,63.,z))*(1.-smoothstep(.06,.67,hair));
 // Reserve the brow, earrings and the forehead ornament. Sleeves, lips,
 // eyes and chins are not part of the chroma smoothing pass.
 vec3 target=pow(max(vec3(.001),(pigment.rgb+.055)/1.055),vec3(2.4));
 float lv=dot(target,vec3(.226,.697,.077));
 float ratio=clamp((v+.031)/(lv+.031),.54,1.42);
 float amount=(.64+.12*reader-.245*elder)*(1.-.53*protect);
 skin*=1.-.74*reader*protect*(1.-smoothstep(.076,.277,v));
 skin*=1.-.85*smoothstep(.018,.084,red)*smoothstep(54.,67.,x)*(1.-smoothstep(-89.,-47.,y));
 base=mix(base,target*(.875+.125*ratio),amount*skin);
 if(reader>.5){
   float jaw=(1.-smoothstep(22.,32.,x))*smoothstep(-135.,-106.,y)*(1.-smoothstep(-88.,-72.,y));
   jaw*=smoothstep(21.,33.,z)*(1.-smoothstep(51.,64.,z))*smoothstep(.055,.161,red)*smoothstep(.075,.21,v);
   skin=max(skin,.544*jaw*(1.-hair));
 }
 float ash=su*clamp(max(fringe,cut.g*dark)*1.23,0.,1.)*scalp;
 float fall=smoothstep(0.,.22,v);
 vec3 ink=mix(vec3(.016,.013,.014),vec3(.019,.017,.019),elder);
 ink*=.6+.70*smoothstep(0.,.034,v)+.22*fall;
 ink*=1.+lockLJ;
 // Thin hair catches warm light transmitted from the cheek. Use one
 // pigment along the length, independent of the scan's mottled albedo.
 ink=mix(ink,vec3(.125,.064,.043),warmEnds);
 vec3 moon=mix(vec3(.122,.121,.121),vec3(.255,.25,.244),smoothstep(-37.,65.,54.-z));
 moon*=.87+.212*smoothstep(.022,.33,v);
 vec3 colour=mix(ink,moon,clamp(ash*1.25,0.,1.));
 float a=clamp(hair*(.85+.138*root),0.,1.);
 base=mix(base,colour,a);
 return vec3(skin,hair,ash);
}
// Curved, tapered whiskers mapped to the two adult male chin sculpts.
// Their key-light and shadow response still come from the physical shader.
float goateeLJ(inout vec3 paint){
 if(gownLJ.z<3.5)return 0.;
 vec2 b=vec2(localLJ.x,.75-localLJ.y)*1000.;
 b.y+=(270.-faceLJ.y)*.466666667;
 float x=abs(b.x),h=b.y,z=(localLJ.z-faceLJ.x)*1000.;
 float old=step(4.5,gownLJ.z);
 float part=b.x*(1.-.0048*h)+.86*sin(.16*b.x+.10*h)+.19*h*sign(b.x);
 float width=fwidth(part);
 if(h< -19.||h>74.||x>48.||z>21.)return 0.;
 float bleach=1.-smoothstep(.24,1.04,width);
 float fibre=bleach*(.138*sin(4.14*part)+.114*sin(7.3*part+.47)+.087*sin(5.55*part-.12*h));
 float side=1.-smoothstep(10.+old*4.,29.+old*12.,x);
 float t=h+10.6-.18*x-.0045*x*x;
 float lip=side*velvetLJ(t/(5.9-.103*x))*smoothstep(-5.,7.,x);
 float chin=1.-smoothstep(7.+old*4.,28.+old*13.,x);
 float tuft=smoothstep(14.+old*3.,31.+old*8.,h+abs(x)*.2)*(1.-smoothstep(48.+old*11.,62.+old*10.,h))*chin;
 float mask=max(.588*lip,.63*tuft)*(1.-smoothstep(.8,18.,z));
 mask*=1.+.46*fibre;
 vec3 a=mix(vec3(.037,.024,.022),vec3(.097,.080,.072),old);
 vec3 c=mix(a,a*vec3(1.73,1.61,1.47)+vec3(.021,.025,.032),tuft*old);
 float shadow=old*tuft*(1.-smoothstep(.008,.137,paint.r-paint.b))*(1.-smoothstep(.16,.46,paint.r));
 paint=mix(paint,vec3(.202,.158,.133)*(.95+.47*fibre),.76*shadow);
 float salt=tuft*(1.-smoothstep(.028,.161,paint.g))*(1.-smoothstep(.7,18.,z));
 paint+=salt*vec3(.035,.026,.022)*(.71+1.37*fibre);
 paint=mix(paint,c*(1.+fibre*2.14),mask*vec3(.88,.80,.72));
 return mask;
}
void balanceLJ(inout vec3 light,vec3 areas,vec4 features,vec3 surface){
 if(areas.x+areas.y<.001)return;
 float shade=dot(light,vec3(.213,.715,.072));
 float flesh=areas.x*(1.-features.y)*(1.-features.w);
 float cold=1.-smoothstep(.028,.224,shade);
 // A little warm bounce on the shadowed side of the neck and orbital plane.
 vec3 fill=vec3(1.277,.941,.794)+cold*vec3(.036,-.004,-.035);
 light=mix(light,fill*shade,(.256+.177*cold)*flesh);
 light+=flesh*vec3(.027,.014,.009)*smoothstep(.003,.053,shade)*(1.-smoothstep(.115,.44,shade));
 // A diffuse return from the open sky. The occlusion, pigment and
 // curvature here belong to the head in study space, not the screen.
 if(flesh>.003){
   vec3 q=(localLJ-vec3(0.,.75-(eyeLJ.y-270.)*.000466667,faceLJ.x))*1000.;
   float side=smoothstep(-.765,.967,dot(surface,vec3(-.762,.501,.411)));
   float hollow=velvet2LJ((abs(q.x)-29.)/19.,(q.y+18.)/19.);
   float arch=velvet2LJ((q.x+2.)/6.7,(q.y+23.)/18.);
   float chin=velvet2LJ(q.x/28.,(q.y+89.)/21.);
   float fade=smoothstep(.008,.096,shade)*(1.-smoothstep(.42,1.06,shade));
   float open=flesh*fade*(1.-smoothstep(46.,85.,q.z));
   float warm=side*(.52+.48*side);
   light*=1.+open*(warm-.53)*vec3(.34,.32,.29);
   vec3 bounce=mix(vec3(.023,.019,.021),vec3(.148,.094,.063),warm);
   light+=open*(bounce*(.62+.28*hollow+.49*arch+.3*chin)+vec3(.023,.009,.006)*chin);
   light+=open*vec3(.061,.036,.024)*arch*side;
 }
 float pearl=clamp(areas.z*1.61,0.,1.);
 vec3 reflectance=mix(vec3(1.047,1.,.977),vec3(1.076,1.01,.956),pearl);
 float limit=mix(.1,.68,pearl);
 vec3 locks=mix(light,reflectance*shade,.33+.26*pearl);
 locks/=1.+max(0.,shade-limit)*mix(2.46,.7,pearl);
 float gloss=1.-smoothstep(.01,.112,shade);
 locks+=vec3(.005,.0048,.005)*gloss*smoothstep(.001,.016,shade);
 light=mix(light,locks,areas.y);
}`
export const dyeBegin=`
 vec3 areasLJ=recolourLJ(diffuseColor.rgb,localLJ);
 vec3 baseDyeLJ=diffuseColor.rgb;
`
export const dyeSurface=`
 float whiskersLJ=goateeLJ(diffuseColor.rgb);
 planesLJ*=1.-whiskersLJ;
 float cleanLJ=areasLJ.y;
 if(cleanLJ>.001){
    float edge=smoothstep(.08,.85,cleanLJ);
    diffuseColor.rgb=mix(diffuseColor.rgb,baseDyeLJ,edge);
    catchLight*=1.-edge;
    planesLJ*=1.-edge;
    reliefLJ*=1.-edge;
 }
 float pigmentWeight=max(cleanLJ,areasLJ.x);
 roughnessFactor=mix(roughnessFactor,.642-.089*cleanLJ,pigmentWeight);
 metalnessFactor*=1.-pigmentWeight;
 normal=normalize(mix(normal,nonPerturbedNormal,.53*cleanLJ+.37*areasLJ.x));
`
export function balanceDye(s){
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','balanceLJ(outgoingLight,areasLJ,planesLJ,nonPerturbedNormal);outgoingLight*=1.-.19*whiskersLJ;\nshadeHairLJ(outgoingLight,nonPerturbedNormal,localLJ,areasLJ,silver,dot(diffuseColor.rgb,vec3(.21,.72,.07)));\n#include <opaque_fragment>')
}
