// The riding train and the narrow ties are single sheets. Their unlit
// side receives a soft fraction of the light passing through the weave.
// Keep the original opaque depth/shadow passes and the same draw count.
export function saddleSilk(mesh,ties,amount){
 const m=mesh.material
 m.customProgramCacheKey=()=>ties?'rider-veil-v1':'rider-train-v1'
 m.onBeforeCompile=program=>{
  program.uniforms.riderSilk=amount
  program.fragmentShader=program.fragmentShader
    .replace('void main() {','uniform float riderSilk;\nvoid main() {')
    .replace('#include <opaque_fragment>',`
     #if NUM_DIR_LIGHTS > 0
      if (riderSilk>0.) {
        // The scroll, dark locks, boots and stirrups share these draws.
        // Limit the light transport to pale neutral threads.
        float ivory=min(diffuseColor.g,diffuseColor.b);
        float thread=smoothstep(.35,.63,ivory)*riderSilk;
        float facing=dot(nonPerturbedNormal,directionalLights[0].direction);
        float backlit=smoothstep(-.08,.82,-facing);
        float grazing=1.-abs(dot(nonPerturbedNormal,normalize(vViewPosition)));
        vec3 scatter=vec3(.66,.74,1.)*.074+
          vec3(1.,.855,.667)*min(vec3(1.35),directionalLights[0].color*.31)*
          (.055+.94*backlit)*(.83+.17*grazing);
        float falloff=1.-smoothstep(.13,.77,dot(outgoingLight,vec3(.24,.68,.08)));
        outgoingLight+=diffuseColor.rgb*scatter*thread*falloff;
      }
     #endif
     #include <opaque_fragment>`)
 }
}
