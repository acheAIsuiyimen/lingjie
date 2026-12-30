// C01. Study-space pigment and optical response. All bounds are in the metric
// portrait grid, so the same lids and highlights follow the rig and the bust.
export const readerFace=`
void enamelLJ(vec3 pos,inout vec3 paint,inout float gloss,inout float metal,out vec3 sparkle){
 sparkle=vec3(0.);
 vec2 p=vec2(abs(pos.x),.75-pos.y)*2142.85714;
 p.y+=270.-eyeLJ.y;
 float aa=max(.54,.49*max(fwidth(p.x),fwidth(p.y)));
 float z=pos.z-faceLJ.x;
 float cover=(1.-smoothstep(6.,16.,aa))*(1.-smoothstep(.021,.037,abs(z)));
 if(cover<.002||p.x>155.||abs(p.y)>219.)return;
 float h=faceLJ.y-eyeLJ.y;
 // Tufts break up the straight boundary of the scan at the hairline.
 // The hairline is zero beyond x=58 or ridge>=14, even at the trough
 // of both sine waves (ridge >= p.y + 92.8).
 if(p.y< -78.&&p.x<58.){
   float ridge=p.y+98.7+3.1*sin(pos.x*184.+.85)+2.8*sin(p.x*.052);
   float mist=1.-smoothstep(-5.,14.,ridge);
   float roots=smoothstep(.021,.199,paint.r)*(1.-smoothstep(29.,58.,p.x));
   float fibres=.05*(1.-smoothstep(.84,1.56,aa))*sin(.83*p.x-.46*p.y+1.72*sin(.28*p.x));
   paint=mix(paint,vec3(.045,.024,.017),roots*mist*(.78+fibres)*cover);
 }
 vec2 v=vec2(p.x-eyeLJ.x,p.y);
 float u=v.x/eyeLJ.z;
 float a=abs(u);
 float skin=cover*smoothstep(.025,.21,paint.r)*smoothstep(.003,.092,paint.r-paint.b);
 float blush=velvet2LJ((v.x-10.)*.021,(v.y-39.)*.032);
 paint*=vec3(1.)+skin*(vec3(.017,-.002,-.009)+vec3(.036,-.016,-.014)*blush);
 // Match the mouth opening on the mesh. Taper both lips into the corners,
 // leaving a narrow break between the two raised rolls.
 float x=p.x/faceLJ.z;
 if(x<1.37&&abs(p.y-h)<38.){
   float phil=velvetLJ((x-.235)*5.7);
   float y=p.y-h+1.51*phil-1.05*velvetLJ(x*7.2)+.87*x*x;
   float edge=(1.-smoothstep(.72,1.12,x))*cover;
   float thick=1.-smoothstep(.03,1.13,x);
   float upper=velvetLJ((y+3.5*thick)/(2.95+4.03*thick+1.52*phil));
   float lower=velvetLJ((y-4.27*thick)/(1.95+6.48*thick));
   float roll=smoothstep(-1.22,2.3,y);
   vec3 lip=mix(vec3(.371,.124,.102),vec3(.566,.235,.178),roll);
   float layer=edge*mix(upper,lower,roll);
   paint=mix(paint,lip,layer*(.795+.11*thick));
   float fold=velvetLJ(y/(.96+.57*thick+.21*aa));
   paint=mix(paint,vec3(.091,.021,.015),.59*edge*fold);
   float flash=velvet2LJ((y-6.+2.42*x)*.44,(x-.22)*3.41);
   sparkle+=vec3(.054,.03,.019)*flash*edge;
   gloss=mix(gloss,.416+.061*fold,.72*layer);
 }
 if(abs(p.y)>51.||a>1.58)return;
 float crown=pow(clamp(1.-u*u,0.,1.),.82);
 // Isolate skin from fringe at the temple. The outer corner recedes in depth.
 float depth=1.-smoothstep(.0064,.0116,abs(z-(.004+.00425*u+.00042*min(0.,p.y+3.))));
 float mask=cover*depth*(1.-smoothstep(1.08,1.51,a));
 float eyeWidth=1.-smoothstep(.96-aa/eyeLJ.z,1.+aa/eyeLJ.z,a);
 float arch=1.-smoothstep(23.,44.,-p.y);
 float socket=mask*arch*(1.-smoothstep(10.,29.,p.y));
 float y=v.y+u*2.86;
 float blink=gazeLJ.z;
 float lower=.762*eyeLJ.w*crown;
 float top=mix(-eyeLJ.w*crown,lower-.94*crown,blink);
 float line=y-top;
 // Paint out baked black rims before opening the eyelids, so closed eyes
 // carry skin pigment and a single tapering line, with no second outline.
 float bed=(1.-smoothstep(.81,1.34,a))*(1.-smoothstep(14.,28.,abs(y+1.6)));
 float clean=mask*bed*(.74+.22*blink);
 vec3 lidSkin=inkLJ*vec3(.84,.763,.748);
 lidSkin*=.803+.17*crown+.083*smoothstep(-4.,12.,y);
 paint=mix(paint,lidSkin,clean);
 float browBase=velvetLJ((y+24.)*.077);
 paint=mix(paint,inkLJ*.71,socket*browBase*.164);
 browHairLJ(v,mask*.89,aa,0.,paint);
 float at=v.x/38.;
 float archY=v.y+24.+at*6.4-3.7*at*at;
 float taper=smoothstep(-1.07,-.64,at)*(1.-smoothstep(.22,1.11,at));
 float density=velvetLJ(archY/(1.52+4.01*taper))*(1.-smoothstep(.87,1.08,abs(at)));
 float fibre=sin(1.63*(v.x-.49*archY*(1.+at))+.34*sin(v.x*.83))*(1.-smoothstep(.83,1.42,aa));
 float hairs=cover*(1.-smoothstep(.008,.0134,abs(z-.0047*u+.0017)));
 paint=mix(paint,vec3(.047,.023,.017),hairs*density*(.292+.258*taper+.062*fibre));
 
 if(a>1.26||abs(p.y)>29.)return;
 float lid=mask*eyeWidth;
 float lift=velvetLJ((line+5.3+1.47*crown-4.*blink)/(1.27+.48*aa));
 float feather=velvetLJ((line+2.31)*.213);
 paint*=1.-lid*(.113*lift*(1.-blink)+(.35-.13*blink)*feather);
 float waterLine=lid*velvetLJ((y-lower-.6)/1.8)*(1.-.86*blink)*smoothstep(-1.,.3,u);
 paint=mix(paint,vec3(.188,.071,.044),waterLine*.5);
 float wet=velvetLJ((y-lower-1.18)/(1.023+.18*aa))*crown*(1.-blink);
 sparkle+=lid*wet*vec3(.077,.039,.03);
 float lash=velvetLJ((line+.72)/(1.62+.62*crown+.29*aa));
 float rootShade=(.81+.165*smoothstep(-.86,.37,u))*(1.-.105*blink);
 paint=mix(paint,vec3(.032,.013,.011),lid*lash*rootShade);
 float eye=lid*smoothstep(top-aa,top+aa,y)*(1.-smoothstep(lower-aa,lower+aa,y))*(1.-smoothstep(.68,.97,blink));
 // The socket still absorbs light under a closed lid. Only the cornea,
 // pupil and iris depend on the aperture. No derivatives follow this exit.
 metal*=1.-socket;
 if(eye<=0.)return;
 vec2 coord=pupilCoordLJ(v,eyeLJ.w,pos.x);
 float r=length(coord);
 float micro=aa/max(12.6,eyeLJ.w*1.28);
 float shade=.33+.61*smoothstep(top,lower+1.,y);
 vec3 white=mix(vec3(.262,.121,.107),vec3(.514,.434,.376),smoothstep(.14,.73,crown))*shade;
 float iris=spotLJ(coord,.947,micro);
 float theta=atan(coord.y,coord.x+.00001);
 float fibres=(sin(theta*29.+r*4.)+.81*sin(theta*43.-r*2.+.5*cos(theta*19.)))*(1.-smoothstep(.032,.093,micro));
 vec3 irisPigment=mix(vec3(.024,.012,.008),teaLJ*.93,smoothstep(-.44,.87,coord.y));
 irisPigment*=.58+.42*shade+.117*fibres;
 irisPigment=mix(irisPigment,vec3(.012,.005,.004),smoothstep(.74,.98,r));
 irisPigment=mix(irisPigment,vec3(.004,.002,.002),spotLJ(coord,.48,micro));
 paint=mix(paint,mix(white,irisPigment,iris),eye);
 gloss=mix(gloss,.56,eye);
 // The apparent position of the reflected key and the catchlight both track
 // the half vector in the camera frame. Foreshorten the reflection at grazing
 // angles. Falloff also removes the highlight as the upper lid closes.
 vec3 l=normalize(vec3(.68,.62,.42));
 #if NUM_DIR_LIGHTS > 0
  l=directionalLights[0].direction;
 #endif
 vec3 halfL=normalize(l+normalize(vViewPosition)+vec3(0.,0.,.00001));
 vec2 lamp=halfL.xy*vec2(-sign(pos.x)*.51,-.46)-vec2(0.,.087);
 float glint=spotLJ((coord-lamp)*vec2(.91,1.24),.132,micro);
 float wash=velvet2LJ((coord.y+.36+.19*coord.x+.26*r*r)*5.,(coord.x+.06)*1.5);
 float arc=smoothstep(.16,.81,coord.y)*velvetLJ((r-.712)*7.);
 sparkle+=eye*(vec3(.039,.031,.031)*(1.-iris)+iris*(vec3(.045,.059,.071)*wash+vec3(.091,.046,.023)*arc+vec3(.94,.818,.699)*glint));
}`
