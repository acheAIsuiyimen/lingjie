import {setPortraitSkin} from './portrait-skin.js'
import {balanceDye} from './portrait-dye.js'
import {enrich,gameLocks,specializeReader} from './portrait.js'
import * as T from 'three'
import {clamp,smooth} from './actors-rig.js'

// Low-frequency self-shadow in the rest pose. Splat the mesh along seven
// axes and sample BOTH hemispheres. Shared UV edges stay continuous. This
// takes place only at asset installation and uses no off-screen renders.
function exposure(g,k,back){
  const p=g.attributes.position.array,n=g.attributes.normal.array
  const count=p.length/3,N=111
  const shade=new Float32Array(count),weight=new Float32Array(count)
  const low=new Float32Array(N*N),high=new Float32Array(N*N)
  const index=new Uint16Array(count),depth=new Float32Array(count)
  g.computeBoundingBox()
  const centre=g.boundingBox.getCenter(new T.Vector3())
  const unit=(N-4)/Math.max(1e-5,g.boundingBox.getSize(new T.Vector3()).length())
  for(const a of [[0,0,1],[0,1,0],[1,0,0],[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1]]){
    const u=new T.Vector3(...a).normalize()
    const v=new T.Vector3(u.y, -u.x,0)
    if(!v.lengthSq())v.set(1,0,0)
    v.normalize()
    const w=u.clone().cross(v)
    low.fill(Infinity);high.fill(-Infinity)
    for(let i=0,j=0;i<count;i++,j+=3){
      const x=p[j]-centre.x,y=p[j+1]-centre.y,z=p[j+2]-centre.z
      const row=~~(N*.5+(v.x*x+v.y*y+v.z*z)*unit),col=~~(N*.5+(w.x*x+w.y*y+w.z*z)*unit)
      const aim=index[i]=row*N+col
      const d=depth[i]=(u.x*x+u.y*y+u.z*z)*unit
      if(d>high[aim])high[aim]=d
      if(d<low[aim])low[aim]=d
    }
    for(let i=0,j=0;i<count;i++,j+=3){
      const facing=n[j]*u.x+n[j+1]*u.y+n[j+2]*u.z
      const q=index[i],gap=facing>0?high[q]-depth[i]:depth[i]-low[q]
      const f=Math.abs(facing)
      shade[i]+=f*smooth(gap,1.13,3.67)
      weight[i]+=f
    }
  }
  for(let i=0;i<count;i++)shade[i]/=weight[i]||1
  // Relax once over one-ring neighbours to keep the fields broad and clean.
  const tmp=new Float32Array(count),idx=g.index?.array
  if(idx){
    weight.fill(0)
    for(let t=0;t<idx.length;t+=3){
      const a=idx[t],b=idx[t+1],c=idx[t+2]
      tmp[a]+=shade[b]+shade[c];tmp[b]+=shade[a]+shade[c];tmp[c]+=shade[a]+shade[b]
      weight[a]+=2;weight[b]+=2;weight[c]+=2
    }
  }
  const out=new Uint8Array(count)
  for(let i=0,j=0;i<count;i++,j+=3){
    const x=p[j],y=p[j+1],z=p[j+2]
    let factor=1-.47*(.34*shade[i]+.66*tmp[i]/(weight[i]||1))
    if(k){
      // Soft darkening where the saddle rests against the animal.
      const d=x*x*4.8+z*z*3.1
      factor*=1-.38*smooth(d,1.54,.25)*smooth(y,back-.53,back-.07)
    }else factor*=.69+.31*smooth(y,0,.282)
    out[i]=Number.isFinite(factor)?Math.round(clamp(factor,.34,1)*255):255
  }
  g.setAttribute('openness',new T.BufferAttribute(out,1,true))
}

const facets=`
  float sheenMask=.0;
  float scaleMask=.0;
  #if CREATURE == 5
    // Use arc-length on the skull, rather than a cylinder centred on the
    // torso. Preserve facial recesses and separate ivory locks from the hide.
    float zD=bindPoint.z;
    float headD=(1.-smoothstep(-3.04,-2.41,zD))*smoothstep(2.05,2.45,bindPoint.y);
    vec2 centreD=vec2(0.,1.52+.58*cos((zD+.04)*1.053));
    centreD=mix(centreD,vec2(-.122+.146*(zD+4.3),2.73+.218*(zD+4.4)),headD);
    vec2 sectionD=bindPoint.xy-centreD;
    float aroundD=atan(sectionD.x,sectionD.y);
    float alongD=zD+headD*(.14*sectionD.y+.19*sectionD.x);
    vec2 uvD=vec2(aroundD*6.048,alongD*13.62);
    vec2 footprint=fwidth(uvD);
    float jade=smoothstep(-.008,.031,diffuseColor.g-diffuseColor.r);
    float hideD=1.-smoothstep(.16,.39,diffuseColor.r);
    jade=max(jade,.74*headD*hideD*smoothstep(.015,.089,diffuseColor.g));
    float fadeD=(1.-smoothstep(.21,.54,max(footprint.x,footprint.y)));
    float glaze=jade*headD;
    float brightness=dot(diffuseColor.rgb,vec3(.21,.66,.13));
    vec3 turquoise=vec3(.032,.088,.146)*(.48+.55*smoothstep(.008,.145,brightness));
    diffuseColor.rgb=mix(diffuseColor.rgb,turquoise,glaze*.81);
    scaleMask=jade*fadeD;
    // Offset each row and retain just one crescent highlight per scale.
    uvD.x+=.5*mod(floor(uvD.y),2.);
    vec2 cell=fract(uvD)-.5;
    float crescent=cell.y-.83*cell.x*cell.x;
    float bevel=exp(-72.*(crescent-.034)*(crescent-.034));
    float groove=exp(-264.*(crescent-.153)*(crescent-.153));
    float shell=1.-smoothstep(.31,.51,abs(cell.x));
    sheenMask=scaleMask*shell*bevel;
    float fineD=sin(cell.y*71.+cell.x*cell.x*52.);
    float lipD=smoothstep(.002,.1,crescent)*(1.-smoothstep(.096,.204,crescent));
    float carved=(.32*lipD+.13*bevel-.2*groove)*scaleMask*shell;
    vec3 dxD=dFdx(-vViewPosition),dyD=dFdy(-vViewPosition);
    vec3 tangentD=cross(dyD,normal),bitangentD=cross(normal,dxD);
    float divD=dot(dxD,tangentD);
    vec3 slopeD=dFdx(carved)*tangentD+dFdy(carved)*bitangentD;
    normal=normalize(normal-.0068*sign(divD)*slopeD/max(.00000001,abs(divD)));
    diffuseColor.rgb*=1.+scaleMask*shell*(.26*bevel-.494*groove+.023*fineD);
    diffuseColor.rgb+=scaleMask*shell*lipD*vec3(.028,.041,.028);
    normal=normalize(mix(normal,nonPerturbedNormal,.14*(1.-scaleMask)));
    roughnessFactor=mix(roughnessFactor,.481-.056*bevel,scaleMask);
    metalnessFactor=mix(metalnessFactor,.172,scaleMask);
    // Measured eye landmarks on this asymmetric head. Keep the original
    // upper lid, add a recessed amber iris, dark pupil and a wet catchlight.
    vec3 landmark=bindPoint.x<0.?vec3(-.349,2.931,-4.206):vec3(.09,2.9,-4.266);
    vec3 pD=bindPoint-landmark;
    vec2 eyeD=vec2((pD.z+.39*abs(bindPoint.x)-.39*abs(landmark.x))/.091,
                 (pD.y-.298*pD.z)/.032);
    float eyeR=length(eyeD);
    float pupilFade=(1.-smoothstep(.86,1.14,eyeR))*(1.-smoothstep(.042,.074,abs(pD.x)));
    vec2 irisD=eyeD*vec2(1.89,1.1);
    float irD=length(irisD);
    float irisMask=1.-smoothstep(.77,.96,irD);
    float darkD=1.-smoothstep(.42,.49,length(irisD*vec2(1.54,.84)));
    vec3 amber=mix(vec3(.023,.009,.004),vec3(.354,.15,.03),irisMask*(.81-.31*eyeD.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(amber,vec3(.003,.005,.008),darkD),pupilFade);
    roughnessFactor=mix(roughnessFactor,.29,pupilFade);
    float eyeLight=pupilFade*(1.-smoothstep(.074,.178,length(irisD-vec2(-.24,.217))));
  #elif CREATURE == 1
    // Vane streaks follow the inward sweep of the wing. Suppress at distance.
    float plume=smoothstep(.488,.886,abs(bindPoint.x))+smoothstep(.897,1.446,bindPoint.z);
    float quill=(abs(bindPoint.x)*.614+bindPoint.y*.57+bindPoint.z*1.08)*131.;
    float strand=sin(quill)*(1.-smoothstep(.61,2.5,fwidth(quill)));
    sheenMask=min(1.,plume);
    diffuseColor.rgb*=1.+.058*strand*sheenMask;
    roughnessFactor=mix(roughnessFactor,.53-.04*strand,sheenMask);
  #elif CREATURE == 2
    sheenMask=smoothstep(.04,.22,diffuseColor.b-diffuseColor.r);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,1.38,1.19),sheenMask);
    roughnessFactor=mix(roughnessFactor,.326,sheenMask);
  #elif CREATURE == 3 || CREATURE == 4
    sheenMask=1.-smoothstep(1.72,2.39,bindPoint.y);
    roughnessFactor=max(.552,mix(roughnessFactor,.783,sheenMask));
    metalnessFactor*=.118;
  #else
    sheenMask=1.-smoothstep(1.376,1.524,bindPoint.y);
    float fibre=smoothstep(.035,.26,dot(diffuseColor.rgb,vec3(.213,.715,.072)));
    float cap=smoothstep(1.29,1.502,bindPoint.y);
    float faceMask=cap*smoothstep(.027,.128,diffuseColor.r-diffuseColor.b)*smoothstep(.096,.445,diffuseColor.r);
    float locks=cap*(1.-smoothstep(.011,.059,dot(diffuseColor.rgb,vec3(.299,.587,.114))));
    float brocade=smoothstep(.054,.194,diffuseColor.r-diffuseColor.b)*smoothstep(.136,.362,diffuseColor.g)*sheenMask;
    // A continuous silk sheen follows the nap. Stop evaluating thread detail
    // as soon as it approaches the pixel footprint.
    vec2 weft=vec2(bindPoint.y*1398.,(bindPoint.x+bindPoint.z*.74)*1194.);
    vec2 filterMask=1.-smoothstep(vec2(.61),vec2(2.98),fwidth(weft));
    float weave=dot(filterMask,cos(weft))*.5;
    float silk=sheenMask*(1.-brocade*.66);
    normal=normalize(mix(normal,nonPerturbedNormal,faceMask*.513+locks*.14));
    diffuseColor.rgb*=1.+(.035+.029*fibre)*silk*weave;
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.042,.987,.946),faceMask);
    roughnessFactor=mix(.623+.096*(1.-fibre)-weave*.052*silk,roughnessFactor,.29);
    roughnessFactor=mix(roughnessFactor,.538+locks*.11,clamp(faceMask+locks,0.,1.));
    roughnessFactor=mix(roughnessFactor,.411,brocade);
    metalnessFactor=metalnessFactor*mix(.056,.53,brocade)+.119*brocade;
  #endif
  roughnessFactor=clamp(roughnessFactor,.3,.884);
`

const shimmers=`
  // Silks, keratin and fur have different grazing reflections. Use the
  // current key (including moonlight) without touching global scene lights.
  vec3 viewRay=normalize(vViewPosition);
  vec3 keyDir=vec3(.65,.76,0.);
  vec3 keyColor=vec3(1.);
  #if NUM_DIR_LIGHTS > 0
    keyDir=directionalLights[0].direction;
    keyColor=directionalLights[0].color;
  #endif
  vec3 plane=normalize(mix(nonPerturbedNormal,normal,.28));
  // High-frequency hair cards and fur tufts can cross several tangents
  // within one pixel. Broaden the response there and gate its intensity.
  float edgeLight=pow(1.-clamp(abs(dot(viewRay,plane)),0.,1.),2.08);
  float stableRim=1.-smoothstep(.081,.661,geometryRoughness);
  edgeLight*=mix(.167,1.,stableRim);
  float facing=dot(plane,keyDir);
  float forwardScatter=pow(clamp(-dot(viewRay,keyDir),0.,1.),2.);
  vec3 upperSky=vec3(.46,.682,.947);
  float edgeAmount=(.039+.143*smoothstep(-.29,.694,facing))*(1.+forwardScatter*.762);
  vec3 gleam=upperSky*.041+keyColor*edgeAmount;
  float clothLum=dot(diffuseColor.rgb,vec3(.213,.715,.072));
  outgoingLight*=mix(vec3(.677,.702,.786),vec3(1.),smoothstep(-.81,.56,facing));
  outgoingLight*=openSurface;
  #if CREATURE == 5
    outgoingLight+=eyeLight*vec3(1.37,1.17,.9)+pupilFade*irisMask*(1.-darkD)*vec3(.088,.032,.007);
    // A small jade highlight below the leading rim, cut off at the scale seam.
    outgoingLight+=sheenMask*keyColor*vec3(.005,.013,.015)*smoothstep(-.1,.99,facing);
    // Moonlit jade has a broad green sky reflection along the crest.
    float moonD=1.-smoothstep(.54,1.48,keyColor.r);
    vec3 upD=mat3(viewMatrix)[1];
    float crestD=smoothstep(-.43,.91,dot(plane,upD));
    float fringeD=1.-abs(dot(plane,viewRay));
    vec3 pearlD=vec3(.057,.137,.145)*scaleMask+vec3(.15,.164,.18)*smoothstep(.23,.71,clothLum);
    outgoingLight+=pearlD*(.035+.42*moonD)*crestD*openSurface*(.27+.73*fringeD);
    gleam+=vec3(.046,.138,.159)*scaleMask+moonD*vec3(.093,.141,.183)*stableRim;
  #elif CREATURE == 2
    float pool=max(0.,dot(reflect(-viewRay,plane),normalize(vec3(.17,.831,.482))));
    outgoingLight+=sheenMask*vec3(.03,.189,.272)*pow(pool,5.);
    gleam+=vec3(.055,.239,.328)*sheenMask;
  #elif CREATURE == 1
    float thin=smoothstep(-.16,.879,-facing)*(.199+forwardScatter);
    outgoingLight+=sheenMask*thin*keyColor*vec3(.109,.081,.049)*clothLum;
  #elif CREATURE == 3 || CREATURE == 4
    gleam*=mix(.164,.817,smoothstep(.015,.58,clothLum));
    // Broad backscatter in the coat rather than a plastic point lobe.
    float nap=smoothstep(-.43,.67,facing+.48)*forwardScatter;
    outgoingLight+=(.073*diffuseColor.rgb+nap*(.02+.21*edgeLight)*keyColor*sqrt(diffuseColor.rgb))*openSurface;
    #if CREATURE == 3
      outgoingLight+=vec3(.017,.024,.037)*openSurface*(.47+max(0.,dot(plane,mat3(viewMatrix)[1])));
    #endif
  #else
  #ifdef PLAIN_SILK_LJ
    // This region ends below both the neck and the tip of the hair.
    // Retain the same textile, embroidery and grazing light at full resolution.
    float g=dot(normal,normalize(keyDir+viewRay));
    outgoingLight+=silk*keyColor*openSurface*(.014+.057*fibre)*smoothstep(.04,.32,facing)*pow(max(g,0.),13.);
    gleam+=vec3(.057,.036,.02)*brocade;
    gleam*=mix(.088,.844,smoothstep(.017,.43,clothLum));
    outgoingLight+=.046*diffuseColor.rgb*openSurface;
    float readerLJ=1.;
  #else
    ${gameLocks}
    float coatHair=smoothstep(1.38,1.546,bindPoint.y)*(1.-smoothstep(.037,.158,clothLum));
    float skin=smoothstep(1.414,1.549,bindPoint.y)*smoothstep(.04,.139,diffuseColor.r-diffuseColor.b)*(1.-areasLJ.y);
    float wrap=1.-smoothstep(-.06,.84,facing);
    float scatter=exp(-4.31*abs(facing+.19));
    vec3 faceLight=vec3(.082,.051,.041)*(.59+.188*length(keyColor));
    outgoingLight+=(faceLight*wrap+vec3(.056,.012,.007)*scatter*forwardScatter)*skin*openSurface;
    // Wrap cool gallery skylight round the cheek opposite the sun. Retain
    // the contact shadow at the hairline and the hue of the original paint.
    vec3 fillLJ=readerLJ>.5?normalize(mat3(viewMatrix)*vec3(.56,.41,-.73)):normalize(vec3(-.56,.41,.73));
    float softKey=clamp(dot(plane,fillLJ)*.71+.38,0.,1.);
    float energy=dot(outgoingLight,vec3(.264,.643,.093));
    float pigment=skin*smoothstep(.05,.28,clothLum);
    vec3 fill=mix(vec3(.037,.042,.065),vec3(.173,.127,.105),softKey);
    outgoingLight+=fill*openSurface*pigment*(1.-smoothstep(.14,.62,energy))*(.35+.55*min(1.,length(keyColor)*.27));
    outgoingLight/=1.+pigment*.44*max(energy-.41,0.);
    vec3 hDir=normalize(keyDir+viewRay);
    float g=dot(normal,hDir);
    // Reconstruct the hair tangent from the local parting on the skinned
    // surface. Only the resolved strands use the narrow highlight.
    vec2 grad=vec2(dFdx(longP),dFdy(longP))*(1.-pull)+vec2(dFdx(sideP),dFdy(sideP))*pull;
    vec3 curl=dFdx(vViewPosition)*grad.y-dFdy(vViewPosition)*grad.x;
    vec3 axis=normalize(curl+vec3(.0,1.e-10,.0));
    float hairG=dot(hDir,axis);
    float lightBand=pow(clamp(1.-hairG*hairG,0.,1.),11.);
    float brushed=(.58+.19*lightBand+.36*pow(max(g,0.),4.));
    vec3 pearl=mix(vec3(.042,.048,.066),vec3(.125,.084,.057),smoothstep(.1,.95,facing));
    float highlighted=pow(clamp(1.-pow(abs(hairG),2.),.0,1.),27.);
    float sheenStrength=(.25+stableRim*.75)*openSurface;
    outgoingLight+=keyColor*locks*.009*pow(max(g,0.),4.)*sheenStrength;
    outgoingLight+=vec3(.016,.013,.011)*beard*(.45+.21*whisker);
    outgoingLight+=silk*keyColor*openSurface*(.014+.057*fibre)*smoothstep(.04,.32,facing)*pow(max(g,0.),13.);
    // Prevent split gold streaks in black hair under a low sun.
    float fibreMask=coatHair*(1.-.89*skin)*(1.-silver*silkLocks);
    float amber=dot(outgoingLight,vec3(.23,.64,.13));
    vec3 ebony=mix(outgoingLight,amber*vec3(.90,.94,1.06),.47);
    outgoingLight=mix(outgoingLight,ebony/(1.+4.7*amber)+vec3(.004,.005,.009)*openSurface,fibreMask);
    outgoingLight*=1.+flow*.51;
    outgoingLight+=etch*sheenStrength*brushed*(pearl*(.52+.38*highlighted)+keyColor*.009*highlighted);
    outgoingLight+=silver*silkLocks*vec3(.033,.031,.021)*openSurface;
    gleam+=vec3(.053,.072,.11)*coatHair+vec3(.057,.036,.02)*brocade;
    gleam*=mix(.088,.844,smoothstep(.017,.43,clothLum))*(1.-.37*coatHair);
    outgoingLight+=.046*diffuseColor.rgb*openSurface;
  #endif
    if(readerLJ>.5){
    #ifndef PLAIN_SILK_LJ
      // Bounce from the gilt gate and a wide key. Keep the shadow under
      // the fringe and the orbital planes independent of the sky fill.
      float headL=smoothstep(.568,.693,yHead)*(1.-smoothstep(.13,.194,abs(localLJ.x)));
      float keySide=smoothstep(-.52,.887,dot(plane,normalize(mat3(viewMatrix)*vec3(.86,.49,-.42))));
      float softEdge=smoothstep(.12,.91,dot(plane,normalize(mat3(viewMatrix)*vec3(-.77,.41,.42))));
      float availability=headL*openSurface*clamp(length(keyColor)*.28,0.,1.);
      float tissueR=availability*max(.42*planesLJ.x,skin)*(1.-planesLJ.y);
      outgoingLight*=1.+tissueR*mix(vec3(-.142,-.156,-.174),vec3(.142,.071,.004),keySide);
      outgoingLight+=vec3(.141,.058,.018)*tissueR*keySide*keySide;
      float satinLJ=availability*fibreMask*(1.-planesLJ.y);
      outgoingLight+=vec3(.022,.015,.012)*satinLJ*(.46+.88*keySide);
      outgoingLight*=1.+vec3(.073,.023,-.045)*satinLJ;
      float aureole=availability*softEdge*stableRim*coatHair;
      outgoingLight+=vec3(.081,.041,.016)*aureole*(.38+1.79*edgeLight+.31*fineFibre);
      outgoingLight+=vec3(.044,.022,.009)*tissueR*edgeLight;
    #endif
      // The open side of the library runs east-west. Silk receives
      // narrow warm raking light here, while the deep eave and the
      // book stacks block most of the surrounding sky. World anchored.
      vec3 eaveP=cameraPosition-vViewPosition*mat3(viewMatrix);
      float library=(1.-smoothstep(19.,24.,abs(eaveP.x)))*
        (1.-smoothstep(4.4,6.6,abs(eaveP.z+603.)))*
        (1.-smoothstep(2.9,4.9,abs(eaveP.y-651.)));
      // The west window faces the sunset, 91 m from the central
      // reading room. Keep its bounce on this bay and off the roof.
      float west=(1.-smoothstep(2.7,4.9,abs(eaveP.x+91.3)))*
        (1.-smoothstep(2.6,4.15,abs(eaveP.z+610.46)))*
        (1.-smoothstep(1.6,2.85,abs(eaveP.y-651.)));
      library=max(library,west);
      if(library>.001){
        float dayL=library*smoothstep(.7,3.8,length(keyColor));
        vec3 verandaN=plane*mat3(viewMatrix);
        float graze=dot(verandaN,normalize(mix(vec3(-.67,.39,.94),vec3(-.39,.48,1.),west)));
        float returnLight=smoothstep(.09,.9,graze);
        float clothL=smoothstep(.068,.405,clothLum)*(1.-smoothstep(1.39,1.54,bindPoint.y));
      #ifdef PLAIN_SILK_LJ
        float skinL=0.,shadeHead=0.;
      #else
        float skinL=max(planesLJ.x,pigment);
        float shadeHead=smoothstep(1.38,1.55,bindPoint.y);
      #endif
        float lightSkin=smoothstep(.32,.967,verandaN.z+.18*verandaN.y-.217*verandaN.x);
        vec3 absorb=mix(vec3(.881,.813,.7),vec3(.443,.362,.294),shadeHead);
        absorb+=skinL*lightSkin*vec3(.41,.357,.284);
        absorb=mix(absorb,mix(vec3(.747,.755,.827),vec3(.424,.418,.481),shadeHead)+skinL*lightSkin*vec3(.258,.197,.128),west);
        outgoingLight*=mix(vec3(1.),absorb,dayL);
        float cut=smoothstep(.17,.79,graze)*(.32+.68*returnLight);
        float glossL=stableRim*edgeLight+.32*pow(max(0.,graze),5.);
        outgoingLight+=dayL*openSurface*(
          clothL*diffuseColor.rgb*mix(vec3(2.76,1.69,.886),vec3(1.67,1.08,.625),west)*cut*(.49+.87*glossL)
          +vec3(.249,.109,.044)*lightSkin*skinL*(1.-west*.36)
          #ifndef PLAIN_SILK_LJ
          +vec3(.67,.315,.081)*glossL*returnLight*(.27+.73*lightBand)*coatHair
          +west*vec3(.157,.084,.041)*coatHair*cut*(.51+.49*lightBand)
          #endif
        );
        #ifndef PLAIN_SILK_LJ
        float sideLight=smoothstep(-.04,.88,dot(verandaN,vec3(.31,.43,.837)));
        float softFace=west*skinL*shadeHead;
        outgoingLight*=mix(vec3(1.),mix(vec3(.748,.738,.804),vec3(1.082,1.013,.979),sideLight),softFace);
        outgoingLight+=vec3(.297,.125,.046)*sideLight*softFace*openSurface;
        float wisp=returnLight*west*coatHair*openSurface;
        outgoingLight+=wisp*vec3(.28,.148,.067)*(.38+.71*lightBand)*(.36+edgeLight*2.8);
        #endif
        gleam*=1.-.75*dayL*shadeHead;
      }
    }
   #ifndef PLAIN_SILK_LJ
    float brightLip=planesLJ.w*faceLJ.w*openSurface;
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.09,.86,.83)+vec3(.043,.008,.006),brightLip);
    outgoingLight+=vec3(.019,.009,.006)*planesLJ.x*wrap*openSurface;
    float blush=velvetLJ((strandP.x-.038)*49.)*velvetLJ((strandP.y+.027)*61.)*faceLJ.w*planesLJ.x;
    outgoingLight*=1.+vec3(.027,-.015,-.004)*blush;
   #endif
  #endif
  outgoingLight+=gleam*edgeLight*openSurface;
`
export function finishSurface(g,material,k=0,back=0,subject=-1){
  if(!g.userData.prebound)exposure(g,k,back)
  for(const mat of [material].flat()){
    if(!mat.isMeshStandardMaterial)continue
    mat.normalScale?.setScalar(k?.726:.53)
    finishProgram(mat,k,subject)
  }
}
export function finishProgram(mat,k,subject,zone='face'){
    mat.customProgramCacheKey=()=> 'lingjie-lustre-'+k+(subject===0?'-reader-v2':'')+'-'+zone
    mat.onBeforeCompile=shader=>{
      const channels='varying float openSurface;varying vec3 bindPoint;\n'
      shader.vertexShader=channels+'attribute float openness;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nopenSurface=openness;bindPoint=position;')
      shader.fragmentShader=channels+'#define CREATURE '+k+'\n'+shader.fragmentShader
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+facets)
        .replace('#include <opaque_fragment>',shimmers+'\n#include <opaque_fragment>')
      if(subject>=0){
        enrich(shader,subject,null,zone)
        if(zone==='cloth')shader.fragmentShader='#define PLAIN_SILK_LJ\n'+shader.fragmentShader
        else balanceDye(shader)
        if(subject===0)specializeReader(shader)
      }
    }
    if(subject===0)setPortraitSkin(mat)
}
