import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math,turn=2*PI
// Flush cut brass and stone strips. A single, opaque, shadow receiving
// draw with a minute depth offset, so that the joints don't shimmer.
function pavement(){
 const p=[],c=[],idx=[],tint=new T.Color()
 function draw(n,width,col,curve){
   tint.set(col)
   let last
   for(let i=0;i<=n;i++){
     const u=i/n,[x,z]=curve(u),a=curve(u-.0001),b=curve(u+.0001)
     const r=Math.atan2(b[1]-a[1],b[0]-a[0]),v=p.length/3
     const k=typeof width==='function'?width(u):width
     const l=.885+.115*cos(x*3.3+z*.77)
     for(const s of [-1,1]){
       p.push(x+s*k*sin(r)*.5,0,z-s*k*cos(r)*.5)
       c.push(l*tint.r,l*tint.g,l*tint.b)
     }
     if(i)idx.push(last,v,last+1,v,v+1,last+1)
     last=v
   }
 }
 const brass=0xdba762,dark=0x594334,bone=0xf3d699
 const polar=(r,b)=>[sin(b)*r,cos(b)*r]
 for(const [r,w,col] of [[.39,.063,brass],[1.08,.065,dark],[1.18,.034,bone],[3.43,.041,brass],[3.58,.076,dark],[3.69,.051,bone],[4.08,.156,dark],[4.24,.055,brass],[4.31,.028,bone]]){
   draw(148,w,col,u=>polar(r,u*turn))
 }
 for(let j=0;j<24;j++){
   const theta=j*turn/24
   const p=(r,a)=>polar(r,theta+a*turn/24)
   for(const s of [-1,1]){
     draw(22,u=>.022+.08*sin(PI*u),brass,u=>p(1.23+2.09*u,s*(.42*sin(u*PI)+.032*(1-u))))
     draw(12,u=>.065*sin(u*PI),bone,u=>p(1.35+1.54*u,s*.21*sin(u*PI)))
     draw(9,u=>.1*sin(u*PI),j%2?dark:brass,u=>p(3.86+s*.111*sin(u*PI),u-.5))
   }
   draw(7,u=>.051*sin(u*PI),brass,u=>p(.46+.536*u,0))
 }
 for(let j=0;j<8;j++)draw(10,u=>.053*sin(u*PI),bone,u=>polar(.318*u,j*PI/4))
 for(const s of [-1,1]){
   for(const [x,w,col] of [[4.81,.054,brass],[4.951,.124,dark],[5.41,.045,bone],[5.49,.093,brass]]){
     draw(32,w,col,u=>[s*x,32.58*u-19.68])
   }
   for(let k=0;k<30;k++)draw(22,.047,brass,u=>[s*(5.21+.139*cos(turn*u)),(u+k)*1.085-19.68])
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(c,3))
 geom.setIndex(idx);geom.computeVertexNormals()
 const m=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.44,emissive:0x432511,emissiveIntensity:.5,polygonOffset:true,polygonOffsetFactor:-.6,polygonOffsetUnits:-2}))
 m.position.set(0,642.002,-468.1)
 m.receiveShadow=true
 m.name='抱月门 · 莲心铜错'
 return m
}
// Gilt thread and cut hems use one material across the four recessed
// banners. The rods remain fixed. Motion increases towards the free end.
function pennants(){
 const base=[],rods=[],phase=[]
 for(const z of [-475.14,-458.04])for(const side of [-1,1]){
   const x=8.15*side
   const rod=new T.CylinderGeometry(.055,.055,2.01,12).rotateZ(PI/2).translate(x,651.54,z)
   rods.push(rod)
   for(const d of [-1,1])rods.push(new T.SphereGeometry(.104,14,9).translate(x+d*1.02,651.54,z))
   const g=new T.PlaneGeometry(1.58,6.15,40,32)
   const u=g.attributes.uv
   for(let i=0;i<u.count;i++){
     const a=u.getX(i)-.5,b=1-u.getY(i)
     const notch=Math.pow(Math.max(0,1-Math.abs(a)*2),1.5)
     g.attributes.position.setXYZ(i,x+a*1.58,651.54-6.15*b+.82*notch*b**7,z)
     phase.push(side+(z< -470?1.5:5))
   }
   base.push(g)
 }
 const g=mergeGeometries(base)
 g.setAttribute('beat',new T.Float32BufferAttribute(phase,1))
 const pole=new T.Mesh(mergeGeometries(rods),new T.MeshStandardMaterial({color:0xb47d39,roughness:.43,metalness:.47}))
 const paint=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.65,metalness:.12})
 const time={value:0}
 paint.onBeforeCompile=shader=>{
   shader.uniforms.airTime=time
   shader.fragmentShader='varying vec2 loom;\n'+`
    float lineWork(float d,float w){
      float a=max(fwidth(d)*.65,.0008);
      return 1.-smoothstep(w-a,w+a,abs(d));
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    float x=abs(loom.x-.5),v=loom.y;
    vec2 p=vec2(x,(v-.734)*3.89);
    float r=length(p),theta=atan(p.y,p.x);
    float rim=max(lineWork(x-.476,.012),lineWork(x-.439,.005));
    float hem=max(lineWork(v-.023,.006),lineWork(v-.052,.002));
    float halo=max(lineWork(r-.293,.009),lineWork(r-.322,.004));
    float petal=abs(sin(theta*5.));
    halo=max(halo,lineWork(r-.058-.187*petal,.009));
    halo=max(halo,lineWork(r,.054));
    float trail=max(lineWork(x-.193+.164*cos(13.6*v-1.29),.011),lineWork(x-.102+.079*cos(13.6*v-1.29),.006));
    float gold=max(max(rim,hem),max(halo,trail*smoothstep(.092,.144,v)*(1.-smoothstep(.55,.626,v))));
    diffuseColor.rgb=mix(vec3(.23,.009,.012),vec3(.93,.489,.147),gold);
   `)
   shader.vertexShader='varying vec2 loom; uniform float airTime; attribute float beat;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     loom=uv;float drop=1.-uv.y;
     float angle=uv.x*18.+beat+drop*.91*sin(airTime*1.48-drop*3.+beat);
     float air=sin(airTime*1.32+beat-3.*drop+1.65*uv.x);
     objectNormal=normalize(vec3(-.72*cos(angle)*(.25+.75*drop)+.18*drop*air,.077*drop*air,1.));
    `)
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     transformed.x+=.17*drop*drop*air;
     transformed.y+=drop*drop*(.072*air+.037*cos(angle));
     transformed.z+=.061*sin(angle)*(.25+.75*drop)-drop*drop*(.24+.172*air);
    `)
 }
 const flags=new T.Mesh(g,paint)
 flags.receiveShadow=pole.receiveShadow=true
 pole.name='铜钩';flags.name='日月垂旌'
 return {pole,flags,time}
}
export function jadeGate(scene){
 const body=new T.Group(),{pole,flags,time}=pennants()
 body.name='抱月门 · 风仪'
 body.add(pavement(),pole,flags)
 scene.add(body)
 return s=>{
   const a=s.camera.position
   body.visible=a.x*a.x+(a.y-646)**2+(a.z+469)**2<85*85
   if(body.visible)time.value=s.previewRide?s.rideTime:s.t
 }
}
