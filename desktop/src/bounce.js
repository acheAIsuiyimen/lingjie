import * as T from 'three'
// Additional material programs share the light field of their owner.
// Either the light installation or the optional index load can finish first.
const lightBindings=new WeakMap(),variants=new WeakMap()
export function inheritBounce(owner,programs){
 const list=variants.get(owner)||[]
 list.push(...programs);variants.set(owner,list)
 lightBindings.get(owner)?.({material:programs})
}
// Positions and strides mirror production/bounce.cpp. Four radiance slabs
// share one filtered 3D texture. Interpolate lighting, never the shadow map.
const functions=`
uniform highp sampler3D ljVolume;
uniform vec3 ljSunBounce;
uniform vec3 ljSkyBounce;
uniform vec2 ljWeights;
uniform vec4 ljPalm;
uniform float ljStrength,ljNight;
vec2 ljLamp(vec3 p,vec3 N,vec3 beam){
 float d=dot(p,p);
 vec3 l=p*inversesqrt(max(.001,d));
 float incidence=max(0.,dot(N,l));
 return vec2(.11+incidence,pow(max(0.,dot(beam,l)),14.)*incidence)/(1.15+d);
}
void ljIndirect(inout ReflectedLight ref, vec3 albedo, vec3 N){
 vec3 world=cameraPosition+(-vViewPosition*mat3(viewMatrix));
 bool hall=world.y>600.&&world.z< -555.;
 bool gate=world.y>600.&&!hall;
 vec3 scale=hall?vec3(.75):gate?vec3(2.25,5.,1.5):vec3(1.6875,1.5,1.75);
 vec3 p=(world-(hall?vec3(-24.,649.4,-626.):gate?vec3(-72.,637.,-493.):vec3(-54.,.14,-35.)))/scale;
 vec3 g=vec3(64.,16.,40.);
 vec3 edge=min(p,g-p);
 float weight=smoothstep(-1.,1.6,min(edge.x,edge.z))*smoothstep(-.74,.19,edge.y);
 vec3 wn=normalize(N*mat3(viewMatrix));
 if(ljPalm.w>0.){
   vec3 toLamp=ljPalm.xyz-world;
   float d2=dot(toLamp,toLamp);
   vec3 L=toLamp*inversesqrt(max(d2,.001));
   float power=ljPalm.w*.283/(d2+.063)*(1.-smoothstep(.62,2.8,d2));
   float wrap=max(.0,.28+.72*dot(wn,L));
   vec3 hue=vec3(1.,.513,.19);
   // Light is blocked by the closed third of the screen. Shape the
   // key at the actual window, then let the moving wick restore colour.
   vec3 across=vec3(.811,.184,.555);
   float side=smoothstep(-.32,.88,dot(wn,across));
   float openSide=smoothstep(-.36,.24,dot(world-vec3(-91.3,651.,-610.46),across));
   float sunlit=.28+.47*side+.25*openSide;
   ref.directDiffuse*=sunlit;ref.directSpecular*=sunlit;
   ref.indirectDiffuse*=.49+.31*side;
   ref.indirectSpecular*=.66;
   ref.directDiffuse+=albedo*hue*power*(wrap+.055);
   vec3 beam=reflect(normalize(world-cameraPosition),wn);
   ref.directSpecular+=hue*power*wrap*.056*pow(max(0.,dot(beam,L)),18.);
 }
 if(weight<.001)return;
 vec3 q=clamp(p+wn*.57,vec3(0.),g);
 q=(q+vec3(.5+(hall?0.:gate?65.:130.),.5,.5))/vec3(195.,17.,164.);
 vec4 base=texture(ljVolume,q);
 vec3 dx=vec3(0.,0.,.25);
 vec3 a=texture(ljVolume,q+dx*(1.+ljWeights.x)).rgb;
 vec3 b=texture(ljVolume,q+dx*(2.+ljWeights.x)).rgb;
 vec3 rad=(mix(a*a,b*b,ljWeights.y)*ljSunBounce+base.rgb*base.rgb*ljSkyBounce)/3.;
 float openness=smoothstep(.015,.84,base.a);
 float access=mix(.48,1.,openness);
 float side=1.-.35*max(wn.y,0.);
 ref.indirectDiffuse*=mix(1.,access,weight);
 ref.indirectSpecular*=mix(1.,.46+.54*access,weight);
 ref.indirectDiffuse+=weight*ljStrength*albedo*rad*side;
 if(hall&&abs(world.x)<22.&&world.y<660.){
  vec3 beam=reflect(normalize(world-cameraPosition),wn);
  vec3 loc=world;loc.x=abs(loc.x);
  float mirror=sign(world.x);wn.x*=mirror;beam.x*=mirror;
  vec2 lamps=vec2(0.);
  if(loc.x<6.5){
   lamps+=ljLamp(vec3(4.38,654.67,-608.09)-loc,wn,beam);
   lamps+=ljLamp(vec3(4.38,654.67,-614.1)-loc,wn,beam);
   lamps+=ljLamp(vec3(4.38,654.67,-619.7)-loc,wn,beam);
   lamps*=1.-smoothstep(4.98,6.3,loc.x);
  }
  float openWing=smoothstep(-607.8,-606.9,world.z)*smoothstep(2.,6.,loc.x);
  lamps+=openWing*(ljLamp(vec3(8.3,655.4,-606.5)-loc,wn,beam)+ljLamp(vec3(15.9,655.4,-606.5)-loc,wn,beam));
  ref.directDiffuse+=weight*albedo*lamps.x*vec3(3.12,1.36,.46);
  ref.directSpecular+=weight*lamps.y*(.53+.47*albedo)*vec3(.29,.117,.036);
 }
}`
export function lightField(arch,sky){
 const texture=new T.Data3DTexture(new Uint8Array(195*17*164*4),195,17,164)
 texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 const strength={value:1},sun=new T.Color(),skyColor=new T.Color(),weights=new T.Vector2()
 const uniforms={ljPalm:{value:new T.Vector4(0,0,0,0)},ljNight:{value:0},ljVolume:{value:texture},ljSunBounce:{value:sun},ljSkyBounce:{value:skyColor},ljWeights:{value:weights},ljStrength:strength}
 const ready=fetch('assets/bounce.vol').then(async r=>{
  const data=new Uint8Array(await r.arrayBuffer())
  if(!r.ok||data.length!==195*17*164*4)throw Error('Invalid radiance grid')
  texture.image.data.set(data);texture.needsUpdate=true
 }).catch(e=>{console.warn(e);texture.image.data.fill(255);texture.needsUpdate=true;strength.value=0})
 const installed=new WeakSet()
 function bind(o){
  for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   if(!mat?.isMeshStandardMaterial||installed.has(mat))continue
   installed.add(mat)
   lightBindings.set(mat,bind)
   if(variants.has(mat))bind({material:variants.get(mat)})
   const base=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'|probes4'
   mat.onBeforeCompile=(s,r)=>{
    base.call(mat,s,r)
    Object.assign(s.uniforms,uniforms)
    s.fragmentShader=s.fragmentShader.replace('void main() {',functions+'\nvoid main() {')
     .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nljIndirect(reflectedLight,material.diffuseColor,nonPerturbedNormal);')
    if(s.fragmentShader.includes('varying float openSurface;'))s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // The sea of clouds is a cool reflector below a sunlit rider.
      // Limit the effect to the open sky, following the broad planes
      // of the garment instead of amplifying each strand of the normal map.
      float ljAltitude=cameraPosition.y-(vViewPosition*mat3(viewMatrix)).y;
      float ljAbove=smoothstep(380.,637.,ljAltitude);
      vec3 ljN=normalize(nonPerturbedNormal*mat3(viewMatrix));
      float ljDown=1.-smoothstep(-.62,.52,ljN.y);
      float ljBroad=dot(plane,keyDir);
      float ljBright=smoothstep(.12,.74,clothLum);
      float ljClear=clamp(.23*ljSunBounce.g,0.,1.)*ljAbove;
      float ljBack=max(0.,-dot(keyDir,viewRay));
      float ljFold=smoothstep(.25,.87,openSurface);
      float ljFringe=pow(1.-clamp(abs(dot(plane,viewRay)),0.,1.),2.7);
      vec3 ljSkyFill=vec3(.047,.078,.124)*diffuseColor.rgb*ljDown;
      vec3 ljEdge=vec3(1.,.764,.458)*(.057+.43*ljBack)*ljFringe;
      ljEdge*=smoothstep(-.18,.48,ljBroad)*(.33+.67*stableRim);
      vec3 ljBody=outgoingLight*mix(vec3(.892,.925,.991),vec3(1.008,.993,.972),smoothstep(-.16,.65,ljBroad));
      // Retain value separation in ivory forms near white cloud.
      ljBody*=1.-ljBright*(.054+.047*ljDown);
      outgoingLight=mix(outgoingLight,ljBody+(ljSkyFill+ljEdge)*ljFold,ljClear);
      // Cool reflected moonlight on the unlit face of silk and fur.
      // The smaller warm return comes from the red pavilions below.
      vec3 ljNightFill=vec3(.061,.092,.156)*(.54+.54*ljDown);
      vec3 ljSilver=vec3(.462,.642,.938)*ljFringe*(.36+.64*stableRim)*smoothstep(-.36,.53,ljBroad);
      vec3 ljLantern=vec3(.096,.041,.013)*smoothstep(.23,.74,ljDown)*(.26+.74*ljBright);
      outgoingLight+=ljNight*ljAbove*ljFold*((ljNightFill+ljLantern)*diffuseColor.rgb+ljSilver);
      if(ljPalm.w>0.){
        vec3 ljW=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 toLamp=ljPalm.xyz-ljW;
        float radius2=dot(toLamp,toLamp);
        float incident=ljPalm.w*.172/(.097+radius2);
        vec3 ljRay=normalize(toLamp);
        float turned=smoothstep(-.31,.83,dot(ljN,ljRay));
        float rim=smoothstep(-.19,.78,dot(ljN,vec3(.56,.47,.682)));
        float silkGlow=ljFold*(.24+.76*ljBright);
        vec3 windowLight=vec3(1.,.574,.221)*rim;
        outgoingLight*=mix(vec3(.74,.73,.723),vec3(1.,.974,.929),turned);
        outgoingLight+=windowLight*ljFold*(ljFringe*.385+.034*ljBright);
        // Radiance drops away with distance from the little silk flame.
        // The near hand receives a much softer wrap from the whole shade.
        float rake=dot(ljN,ljRay);
        float warmEdge=(.39+.61*ljFringe)*smoothstep(-.41,.93,rake);
        float ivory=ljBright*ljFold;
        outgoingLight+=vec3(.36,.162,.051)*incident*warmEdge*silkGlow;
        outgoingLight+=vec3(.961,.534,.197)*ljFold*ljFringe*turned*ljPalm.w*(.34+.66*ivory);
        outgoingLight+=vec3(.089,.042,.013)*ivory*ljPalm.w*pow(max(rake,0.),4.);
        outgoingLight+=vec3(.014,.020,.035)*ivory*(1.-turned);
        // Through-light in the crossed layers of unlined silk. Account for
        // distance along the arm and the path through each folded edge.
        vec3 local=ljW-vec3(-91.30,650.,-610.46);
        float forearm=smoothstep(.12,.406,local.x)*smoothstep(.25,.57,local.y);
        float paperThin=.232+.94*ljFringe;
        float wick=ljPalm.w/(.23+radius2);
        float veil=forearm*ivory*wick;
        float edgeLit=smoothstep(-.72,.54,dot(ljN,vec3(.44,.672,.596)));
        outgoingLight*=1.-.135*(1.-edgeLit)*forearm;
        outgoingLight+=vec3(.721,.315,.106)*veil*paperThin*(.52+.48*edgeLit);
        outgoingLight+=vec3(.078,.029,.006)*ljPalm.w*ljFringe*edgeLit;
        
      }
      #include <opaque_fragment>`)
   }
   mat.needsUpdate=true
  }
 }
 const wood=arch.group.getObjectByName('天一书楼 / 丹楹')
 if(wood)bind(wood)
 const seen=new WeakSet()
 function update(s,actors){
  for(const id in actors.models){
   const actor=actors.models[id]
   if(!actor||seen.has(actor))continue
   seen.add(actor);actor.group.traverse(bind)
  }
  if(arch.gateModel&&!seen.has(arch.gateModel)){
   seen.add(arch.gateModel);arch.gateModel.traverse(bind)
  }
  if(s.lampStudy)uniforms.ljPalm.value.copy(s.lampStudy.light)
  else uniforms.ljPalm.value.w=0
  uniforms.ljNight.value=s.night*(1.-.68*s.overcast)
  const h=Math.min(2,Math.max(0,1+(s.hour-12)/4.7))
  weights.set(h>=1?1:0,h>=1?h-1:h)
  sun.copy(sky.sun.color).multiplyScalar(.74*sky.sun.intensity*(1-s.night))
  skyColor.copy(sky.dome.color).multiplyScalar(.98*sky.dome.intensity)
 }
 return {update,ready,strength,texture}
}
