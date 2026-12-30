// Both the groves and soil are lit by the same openings in the clouds.
// Channel coordinates follow the actual mesh section, including the far bends.
const common=`
 uniform vec3 uKey,uInk;
 uniform float uDay,uPhase,uDusk,uStorm,uFrost;
 uniform sampler2D noiseTex;
 vec3 earthNoise(vec2 p){
    vec2 f=fract(p);
    return texture2D(noiseTex,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb;
 }
 float cloudLight(vec3 p){
   vec2 q=p.xz*.0036+uPhase*vec2(.0032,-.0012)+p.y*.00081;
   float f=earthNoise(q).g*.73+earthNoise(q*2.87).b*.27;
   // Intersect the ray to the sun with the middle plane of the sky bridge.
   float t=(310.-p.z)/min(-.12,uKey.z);
   vec2 arc=p.xy-vec2(-580.,335.)+uKey.xy*t;
   float shade=(1.-smoothstep(23.,67.,abs(length(arc)-330.)))*smoothstep(-75.,5.,arc.y)*smoothstep(.0,.3,-uKey.z)*step(0.,t);
   return (.23+.92*smoothstep(.23,.61,f))*(1.-.81*shade);
 }
 vec3 upland(vec3 c,vec3 p,float d) {
   float aerial=1.-exp2(-max(d-115.,0.)*(.00021+.000251*smoothstep(420.,3220.,d)+.0006*uStorm));
   float daze=clamp(1.-(p.y-75.)*.006,0.,1.)*smoothstep(370.,1230.,d);
   vec3 air=mix(vec3(.077,.169,.298)*uDay,uInk*.62,.37);
   air+=vec3(.118,.086,.055)*daze*(.4+.72*uDusk)*uDay;
   air*=.82+.18*smoothstep(.12,1.,uDay);
   air+=vec3(.003,.009,.022)*smoothstep(.0,.86,1.-uDay);
   return mix(c,air,min(.88,aerial+.059*daze));
 }
`
export const valleyVertex=`
 attribute vec3 section;
 varying vec3 p,N,tint,crossing;
 varying vec2 parcel;
 void main(){
   p=position;N=normal;tint=color;parcel=uv;crossing=section;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
export const valleyFragment=common+`
 varying vec3 p,N,tint,crossing;
 varying vec2 parcel;
 uniform sampler2D undergrowth;
 uniform vec2 northSpan;
 float margin(float distance,float spread,float pixel){
    return 1.-smoothstep(max(0.,spread-.55*pixel),spread+.57*pixel,distance);
 }
 void main(){
   // Several kilometres out a crest can be less than one depth unit
   // ahead of its far side. Do not let that far side repaint the nearer
   // slope. A reversed span disables this outside the continuous strip.
   if(!gl_FrontFacing && parcel.x==0. && p.y>=65. &&
       p.x>northSpan.x && p.x<northSpan.y)discard;
   float d=distance(cameraPosition,p);
   vec3 nn=normalize(N);
   float key=max(.0,dot(nn,uKey));
   float sunbreak=cloudLight(p);
   vec3 warm=mix(vec3(1.03,.967,.794),vec3(1.51,.81,.368),uDusk);
   vec3 sky=mix(vec3(.196,.245,.35),vec3(.306,.364,.434),uStorm);
   vec3 direct=warm*sunbreak*(1.-.74*uStorm);
   vec3 col;
   vec2 shadeUV=(p.xz+vec2(1328.,-90.))/vec2(1536.,3072.);
   vec3 contact=texture2D(undergrowth,shadeUV).rgb;
   vec2 px=fwidth(p.xz);
   float pixel=clamp(max(px.x,px.y),.03,11.);
   float face=parcel.x;
   if(face>1.){
      // Walls, swept tiles, lantern windows, painted wood and stone piers.
      vec3 surface=tint*parcel.y;
      if(face>2.8&&face<3.15)surface=mix(surface,vec3(.713,.766,.789),.77*uFrost);
      col=surface*(sky+key*direct)*uDay;
      if(face>3.65&&face<4.15)col+=vec3(3.25,1.259,.262)*parcel.y*pow(1.-uDay,2.);
      if(face<2.4)col+=surface*vec3(.36,.19,.055)*contact.g*pow(1.-uDay,2.);
   }else{
     vec3 fine=earthNoise(p.xz*.162+33.);
     vec3 reeds=earthNoise(p.xz*mat2(.261,-.374,.374,.261)+.014*p.y);
     vec3 tilth=earthNoise(mat2(.283,-.162,.162,.283)*p.xz+.38*fine.rg);
     vec3 groves=earthNoise(p.xz*.029+11.);
     vec3 broad=earthNoise(p.xz*.0089+p.y*.013);
     float offset=crossing.x;
     float bank=abs(offset)-crossing.y;
     float edge=bank+(groves.r-.5)*13.+(fine.b-.5)*4.4+(reeds.r-.5)*1.2;
     float h=crossing.z;
     float crossfade=1.-smoothstep(.8,5.,pixel);
     float path=abs(bank-10.1-8.*broad.y-4.*groves.x);
     vec3 soil=tint*(.625+.45*groves.g+.26*broad.r+.16*fine.r);
     // Small granitic scarps follow the slope. Cool occlusion in the folds.
     float shelf=smoothstep(.264,.686,1.-nn.y+.43*groves.b+.15*fine.g)*smoothstep(13.,63.,h);
     vec3 stone=mix(vec3(.081,.094,.080),vec3(.254,.202,.127),.44*fine.b+.56*broad.g);
     soil=mix(soil,stone,shelf);
     if(bank<221.&&h<34.){
       // Long terraced runs rise from the winding banks; staggered short sides
       // and sinuous silt lines keep the two valley banks independent.
       float fields=(1.-smoothstep(8.,29.,h))*smoothstep(7.,23.,bank);
       float contour=bank*.024+h*.114+1.16*broad.g+.127*groves.b+.0069*p.x+.15*groves.x;
       float course=p.z*.033-.005*p.x+.63*broad.b+.16*groves.r;
       vec2 plot=vec2(contour,course+.56*floor(contour));
       vec3 dye=texture2D(noiseTex,(floor(plot)+vec2(97.5,19.5)+step(.0,offset)*27.)/256.).rgb;
       float berm=min(abs(fract(contour+.5)-.5)*15.,abs(fract(plot.y+.5)-.5)*41.);
       float ridge=margin(berm,.34,pixel)*(.19+.69*crossfade);
       vec3 crop=mix(vec3(.081,.151,.044),vec3(.273,.275,.085),clamp(dye.r*.54+broad.g*.62-.12,.0,1.));
       crop=mix(crop,vec3(.069,.148,.128),.73*smoothstep(.75,.984,dye.b));
       float meadow=1.-smoothstep(.43,.79,.45*broad.y+.35*groves.r+.2*fine.r);
       crop=mix(crop,vec3(.092,.178,.047),meadow*.82);
       crop*=.69+.21*groves.b+.28*fine.b+.24*tilth.g+.167*reeds.b;
       crop*=.84+.227*smoothstep(.29,.68,.60*reeds.r+.40*tilth.g);
       soil=mix(soil,crop*(1.-ridge*.25),fields*(.98-.50*contact.r));
       float walk=margin(path,1.06,pixel)*(.37+.61*crossfade);
       soil=mix(soil,vec3(.341,.247,.130),max(.98*contact.b,walk));
       vec3 silt=mix(vec3(.037,.088,.06),vec3(.40,.341,.199),.56*groves.g+.31*fine.g+.23*broad.g);
       soil=mix(soil,silt,1.-smoothstep(.6+groves.r*3.,9.5,edge));
     }
     // Rock layers visible through canopy gaps. Cluster the highlights
     // along the cliff faces rather than applying grain across the image.
     float cliffT=earthNoise(p.xz*vec2(.19,.17)+.029*vec2(p.y,-p.y)).g;
     float stratum=earthNoise(p.xz*.08+p.y*vec2(.109,-.17)).b;
     float fracture= .31*reeds.r+.38*cliffT+.31*stratum;
     soil*=mix(1.,.47+1.21*smoothstep(.23,.76,fracture),.893*shelf);
     soil=mix(soil,vec3(.34,.308,.22),smoothstep(.56,.742,fracture)*.44*shelf);
     soil=mix(soil,vec3(.74,.799,.846),uFrost*smoothstep(.35,.86,nn.y)*.77);
     // The occlusion atlas is shared with trees and the village. A second
     // offset follows the sun, so the roofs pick up a moving cast shadow.
     vec2 shift=uKey.xz/vec2(1536.,3072.)/(uKey.y+.35);
     float occluded=texture2D(undergrowth,shadeUV+5.6*shift).r;
     float beam=key*(1.-.88*occluded);
     col=soil*(sky+direct*beam)*(1.-.6*contact.r)*uDay;
     col+=vec3(.557,.195,.03)*contact.g*pow(1.-uDay,3.);
     if(edge<3.5){
       float depth=smoothstep(-.6,3.+5.*broad.r,-edge);
       vec3 eye=normalize(cameraPosition-p);
       float grazing=1.-max(.0,eye.y);
       // Reflection is interrupted by wooded spurs. Pencil-thin ripples
       // are integrated away as the camera climbs above the river.
       vec3 flow=earthNoise(vec2(p.x*.125,p.z*.39-.25*uPhase));
       float ripple=(flow.g-.5)*crossfade;
       float smoothWater=1.-smoothstep(.65,2.23,px.y);
       float mirror=mix(.49,earthNoise(vec2(p.x*.211+flow.y*.14,p.z*.86-.38*uPhase)).r,smoothWater);
       float flicker=smoothstep(.57,.84,.54*mirror+.46*flow.r)*(.34+.48*smoothWater);
       float glare=.095+.55*grazing*grazing+.152*sunbreak+.138*ripple;
       glare*=.32+.68*smoothstep(.15,.89,broad.g+.28*groves.r);
       vec3 reflection=mix(vec3(.027,.068,.081)*uDay,uInk,glare);
       vec3 bed=mix(vec3(.159,.282,.188),vec3(.014,.089,.087),depth)*(.74+.35*groves.b)*uDay;
       vec3 water=mix(bed,reflection,.50+.37*grazing);
       water+=vec3(.149,.184,.196)*uDay*sunbreak*(.21+.65*grazing)*(1.-.8*depth);
       vec3 H=normalize(uKey+eye);
       float shine=pow(clamp(H.y+.012*ripple,.0,1.),96.);
       water+=warm*shine*sunbreak*uDay*(.37+.61*flow.b)*(.5+.25*crossfade);
       water*=.872+.132*flow.g+.12*mirror;
       water+= (vec3(.137,.158,.189)+warm*.253*uDusk)*flicker*sunbreak*(.72+.41*grazing)*uDay;
       water*=1.-.79*occluded;
       water+=vec3(.56,.219,.056)*contact.g*pow(1.-uDay,2.);
       float blur=.35+.36*pixel;
       col=mix(col,water,1.-smoothstep(-blur,blur,edge));
     }
   }
   if(face<1.)col+=vec3(.003,.009,.018)*(1.-uDay)*(1.-.7*contact.r)*(.51+.49*key);
   gl_FragColor=vec4(upland(col,p,d),1.);
 }`
export const crownsVertex=common+`
 attribute vec3 centre,tint,dimensions;
 varying vec2 circle,sunSide;
 varying vec3 shade,topLeaf;
 varying float variant;
 void main(){
   vec4 view=modelViewMatrix*vec4(centre,1.);
   float d=length(view.xyz);
   circle=position.xy;variant=dimensions.y;
   vec3 sun=(viewMatrix*vec4(uKey,0.)).xyz;
   sunSide=sun.xy;
   float key=clamp(uKey.y*.59+dimensions.z+.38,.19,1.);
   float light=key*cloudLight(centre)*(1.-.77*uStorm);
   vec3 base=mix(tint,vec3(.39,.466,.512),.31*uFrost);
   shade=upland(base*vec3(.28,.38,.45)*uDay,centre,d);
   topLeaf=upland(base*uDay*(vec3(.5,.61,.77)+light*mix(vec3(1.32,1.13,.78),vec3(2.1,1.13,.441),uDusk)),centre,d);
   view.xy+=circle*dimensions.x;
   gl_Position=projectionMatrix*view;
 }`
export const crownsFragment=`
 uniform sampler2D noiseTex;
 varying vec2 circle,sunSide;
 varying vec3 shade,topLeaf;
 varying float variant;
 void main(){
   vec3 leaf=texture2D(noiseTex,circle*.023+variant).rgb;
   vec3 scatter=texture2D(noiseTex,circle*.061+variant).rgb;
   float r=dot(circle,circle);
   if(r>.388+.44*leaf.r+.18*scatter.b+.222*leaf.g)discard;
   float sun=smoothstep(-.25,.75,.36*circle.y+.58*dot(sunSide,circle)+.63*leaf.g+.34*scatter.r-.34*r-.27);
   gl_FragColor=vec4(mix(shade,topLeaf,sun),1.);
 }`
