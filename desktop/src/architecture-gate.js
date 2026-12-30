import * as THREE from 'three'
import {selectiveIndex} from './architecture-visibility.js'
import {finishes,surfaceRelief} from './architecture-finishes.js'

// The red wall and actual tile ends share Tripo's own tangent-space PBR set.
// A broad cool shadow and slit in the cloud bank continue through the adjacent
// hand-built door leaves. The relief remains subtle on the plaster.
function dress(mat,shared){
  const m=mat.clone()
  m.name='抱月门 / 朱砂与琉瓦'
  m.metalness=.54
  m.roughness=.93
  m.normalScale?.setScalar(.60)
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared,{finishAtlas:{value:finishes()}})
    shader.vertexShader='varying vec3 gateXYZ;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ngateXYZ=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=surfaceRelief+'varying vec3 gateXYZ;uniform float aDusk;uniform float dustSnow;uniform float rainGlass;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=gateXYZ;
        vec4 grit=texture2D(finishAtlas,vec2(w.x+.39*w.z,w.y+.31*w.z)*.29);
        float wall=1.-smoothstep(707.84,708.25,w.y);
        float glow=0.;
        vec3 age=diffuseColor.rgb;
        float light=(1.-aDusk)*(1.-rainGlass*.73)*(1.-.56*dustSnow);
        float coat=clamp((age.r-age.b)*3.8,0.,1.);
        vec3 red=age*vec3(1.13,1.18,1.15)+vec3(.027,.004,.002)*coat;
        red*=1.+.13*(grit.g-.5)+.09*(grit.r-.5);
        if(w.z< -470.01){
          float diag=w.y+w.x*.423+.72*(-w.z-470.)+.57*(grit.r-.5);
          float lift=smoothstep(642.,648.,w.y);
          float slice=(1.-smoothstep(678.8,681.6,diag))*smoothstep(633.,662.,diag);
          float projected=smoothstep(0.,1.,slice)*lift*(1.-smoothstep(703.6,708.,w.y));
          red*=mix(.78,1.08,projected)*(.48+.52*lift);
          glow=light*projected*1.14;
        }else{
          float slope=w.y-.59*w.x;
          glow=.78*light*smoothstep(561.,611.,slope)*(1.-smoothstep(649.,652.,slope));
        }
        vec3 enamel=age*mix(vec3(.57,.59,.64),vec3(.99,.87,.73),smoothstep(.08,.27,age.r));
        diffuseColor.rgb=mix(enamel,red,wall);
        vec3 grainN=inverseTransformDirection(normalize(vNormal),viewMatrix);
        float snow=dustSnow*smoothstep(.43,.87,grainN.y)*(.77+.23*grit.r);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.22*rainGlass),vec3(.76,.8,.83),snow);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.12*wall-.23*rainGlass+.3*snow,.32,1.);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=reliefNormal(normal,-vViewPosition,(grit.g-.5)*(.009+.009*wall),4.6);
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float slit=mix(1.,.14+1.84*glow,light*wall);
        reflectedLight.directDiffuse*=slit;
        reflectedLight.directSpecular*=.53+.47*slit;
        reflectedLight.indirectDiffuse*=.85+.15*glow;
      `)
  }
  m.customProgramCacheKey=()=> 'lingjie-gate-a03-1'
  return m
}

export const bookBells=[
  {x:-90.34,y:652.36,z:-619.47,scale:1.32,name:'天一书楼 / 云铃'},
  {x:5.61,y:654.68,z:-601.67,scale:1.214,name:'天一书楼 / 东铃'},
  {x:-17.2,y:653.58,z:-601.67,scale:1.558,name:'天一书楼 / 西铃'}
]

export function gateInlay(group,proxy,shared){
  const restore=[]
  const bells=bookBells.map(b=>({...b,low:group.getObjectByName(b.name)}))
  function attachBells(source){
    if(!source)return
    const bronze=source.clone(true)
    bronze.traverse(m=>{
      if(!m.isMesh)return
      const mat=m.material.clone()
      mat.name='天一书楼 / 錾铜古铃'
      mat.color.setRGB(1.34,1.17,.97)
      mat.metalness=.61;mat.roughness=.80
      mat.normalScale?.setScalar(.86)
      mat.emissiveMap=mat.map
      mat.emissive.setRGB(.024,.013,.007)
      mat.envMapIntensity=1.24
      m.material=mat
      m.receiveShadow=m.castShadow=true
    })
    for(const b of bells){
      const copy=bronze.clone(true)
      copy.position.set(b.x,b.y,b.z)
      copy.scale.setScalar(b.scale)
      copy.rotation.y=b.x>0?.05:-.71
      copy.name=b.name+' / 兽面錾铜'
      copy.traverse(m=>{if(m.isMesh)restore.push(selectiveIndex(m,.46))})
      b.high=copy
      b.low.visible=false
      group.add(copy)
    }
  }
  let pending=null,model=null
  const box=new THREE.Box3(new THREE.Vector3(-69.5,642,-476.2),new THREE.Vector3(69.5,735.3,-452.8))
  proxy.userData.gateProxy=true
  function mountGate(load){
    if(pending)return pending
    const gate=Promise.resolve(load('A03-open')).then(scene=>{
      if(!scene)return null
      model=scene.clone(true)
      model.position.set(0,642,-464.5)
      model.name='抱月门 / 琉瓦'
      model.traverse(o=>{
        if(!o.isMesh)return
        o.castShadow=true
        o.receiveShadow=true
        o.material=dress(o.material,shared)
        restore.push(selectiveIndex(o,7))
      })
      group.add(model)
      proxy.visible=false
      model.updateMatrixWorld(true)
      return model
    })
    pending=Promise.all([gate,Promise.resolve(load('A04')).then(attachBells)]).then(([model])=>model)
    return pending
  }
  function update(p){
    for(const reset of restore)reset?.()
    for(const b of bells)if(b.high){
      const high=p.distanceTo(b.high.position)<(b.high.visible?31:26)
      b.low.visible=!high
      b.high.visible=high
    }
    if(!model)return
    const d=box.distanceToPoint(p)
    // Whole-district fallback when even the bronze fittings are sub-pixel.
    const visible=d<(model.visible?342:315)
    model.visible=visible
    proxy.visible=!visible
    model.traverse(m=>{if(m.isMesh)m.castShadow=d<180})
  }
  return {mountGate,update,get model(){return model}}
}
