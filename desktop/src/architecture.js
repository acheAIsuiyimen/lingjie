import {trimStatic} from './frustum-ranges.js'
import {doorInlay} from './gate-silk.js'
import { sunwall,sunwallInterior } from './architecture-sunwall.js';
import { overlook,eaveBell } from './architecture-balcony.js';
import { cloister } from './architecture-cloister.js';
import * as THREE from 'three';
import { gateInlay,bookBells } from './architecture-gate.js';
import { leafSprays } from './terrain.js';
import { finishes, surfaceRelief } from './architecture-finishes.js';

// One indexed solid and one lit-paper mesh per block. Coordinates in metres.
const {sin,cos,PI,abs,pow,sqrt,hypot,max,min,floor,ceil} = Math;
const twin = [-1,1], C = new Map();
const lacquer = 0x9e3020, sunRed = 0xc84529, timber = 0x4c2821, redwood = 0x682d21,
      shadow = 0x24191a, gild = 0xc68a47, gold = 0xe8b569, jade = 0x295453,
      metal = 0x614327, ivory = 0xe2d1ad, stone = 0xcab999, slate = 0x374047,
      paving = 0x71685d;
const add = (a,b,n=1)=> [a[0]+n*b[0],a[1]+n*b[1],a[2]+n*b[2]];
const sub = (a,b)=>add(a,b,-1);
const mul = (a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const norm = a=>mul(a,1/(hypot(...a)||1));
const cross = ([a,b,c],[u,v,w])=>[b*w-c*v,c*u-a*w,a*v-b*u];
const mix = (a,b,t)=>a+(b-a)*t;
function rgb(hex) {
  if (!C.has(hex)) C.set(hex,new THREE.Color(hex));
  return C.get(hex);
}
class Loom {
  constructor(light=false) { this.light=light;this.points=[];this.colors=[];this.surface=[];this.bevel=[];this.seams=[];this.indices=[];this.ranges=[]; }
  point([x,y,z],c,v=1,s=0,t=0,k=0) {
    const col=rgb(c);
    this.points.push(x,y,z);this.colors.push(col.r*v,col.g*v,col.b*v);
    if(!k){
      if(c===gild||c===gold||c===metal||c===0x624930||c===0xb68c4e||c===0xa07849)k=7;
      else if(c===lacquer||c===redwood||c===sunRed||c===timber||c===0x732619)k=9;
      else if(c===ivory||c===stone||c===paving||c===0xb89e79)k=10;
    }
    this.surface.push(s,t,k);this.bevel.push(0,0);
  }
  quad(a,b,c,d,tone,low=1,high=low,k=0,sw=1,sh=1) {
    const i=this.points.length/3;
    this.point(a,tone,low,0,0,k);this.point(b,tone,low,sw,0,k);
    this.point(c,tone,high,sw,sh,k);this.point(d,tone,high,0,sh,k);
    this.indices.push(i,i+1,i+2, i,i+2,i+3);
    if(!this.light&&arguments.length>=9&&sw<64&&sh<64)for(let j=i*2;j<(i+4)*2;j+=2){
      this.bevel[j]=Math.round(sw*1024);this.bevel[j+1]=Math.round(sh*1024);
    }
  }
  grid(nx,ny,shape) {
    const i=this.points.length/3,w=nx+1;
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++) {
      shape(x/nx,y/ny,x,y);
      if (x && y) {
        const j=i+y*w+x;
        this.indices.push(j-w-1,j-w,j,j-w-1,j,j-1);
      }
    }
  }
  // By default the base and the underside are in occlusion.
  brick(x,y,z,w,h,d,c,ao=.83,k=0) {
    const mark=this.indices.length;
    const x0=x-w*.5,x1=x+w*.5,y0=y-h*.5,y1=y+h*.5,z0=z-d*.5,z1=z+d*.5;
    const a=[x0,y0,z0],b=[x1,y0,z0],e=[x1,y0,z1],f=[x0,y0,z1];
    const A=[x0,y1,z0],B=[x1,y1,z0],E=[x1,y1,z1],F=[x0,y1,z1];
    this.quad(b,a,A,B,c,ao,1,k,w,h); this.quad(f,e,E,F,c,ao,1,k,w,h);
    this.quad(a,f,F,A,c,ao,1,k,d,h); this.quad(e,b,B,E,c,ao,1,k,d,h);
    this.quad(F,E,B,A,c,1,1,k,w,d); this.quad(a,b,e,f,c,.55);
    this.ranges.push(mark,this.indices.length,max(w*h,w*d,d*h));
  }
  // Prism with an upright cross-section. Suitable for rails, arcades and rafters.
  bar(a,b,w,d,c,ao=.85) {
    const mark=this.indices.length;
    const dir=norm(sub(b,a)), ref=abs(dir[1])>.998?[1,0,0]:[0,1,0];
    const u=mul(norm(cross(dir,ref)),w/2),v=mul(norm(cross(u,dir)),d/2);
    const ring=[sub(mul(u,-1),v),sub(u,v),add(u,v),sub(v,u)];
    const aa=ring.map(pt=>add(a,pt)), bb=ring.map(pt=>add(b,pt)),span=hypot(...sub(b,a));
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(aa[i],bb[i],bb[j],aa[j],c,i===0?.55:ao,i===0?.55:1,0,span,i%2?d:w);}
    this.quad(...aa,c);this.quad(...bb,c);
    this.ranges.push(mark,this.indices.length,hypot(...sub(b,a))*max(w,d));
  }
  // profile = [[height,radius,relativeLight],...], bottom to top.
  turn(x,y,z,profile,segments,tone) {
    const mark=this.indices.length;
    if(!this.light) this.seams.push(this.points.length/3,segments,profile.length);
    this.grid(segments,profile.length-1,(u,v,i,j)=>{
      const [dy,r,light=1]=profile[j],a=u*2*PI;
      this.point([x+r*Math.sin(a),y+dy,z+r*Math.cos(a)],tone,light,u,v,this.light?11:0);
    });
    const r=profile.reduce((a,b)=>max(a,b[1]),0);
    this.ranges.push(mark,this.indices.length,r*2*max(2*r,profile.at(-1)[0]-profile[0][0]));
  }
  post(x,y,z,r,h,c,n=8,top=r,ao=.65) {
    this.turn(x,y,z,[[0,r,ao],[h,top,1]],n,c);
  }
  mesh(mat,name) {
    if(!this.indices.length)return;
    const g=new THREE.BufferGeometry();
    for(const [k,data] of [['position',this.points],['color',this.colors],['aSurface',this.surface]]) {
      g.setAttribute(k,new THREE.Float32BufferAttribute(data,3));
      data.length=0;
    }
    if(!this.light)g.setAttribute('aSize',new THREE.Uint16BufferAttribute(this.bevel,2));
    this.bevel.length=0;
    g.setIndex(this.indices);this.indices.length=0;
    g.computeVertexNormals();g.computeBoundingSphere();
    // Coincident first and last vertices have different texture coordinates.
    // Weld their normals, keeping the UV discontinuity for applied finishes.
    const normals=g.attributes.normal.array;
    for(let i=0;i<this.seams.length;i+=3){
      const start=this.seams[i],step=this.seams[i+1],len=this.seams[i+2];
      for(let row=0;row<len;row++){
        const j=3*(start+row*(step+1)),l=j+3*step;
        const x=normals[j]+normals[l],y=normals[j+1]+normals[l+1],z=normals[j+2]+normals[l+2],r=1/(hypot(x,y,z)||1);
        normals[j]=normals[l]=x*r;normals[j+1]=normals[l+1]=y*r;normals[j+2]=normals[l+2]=z*r;
      }
    }
    this.seams.length=0;
    const m=new THREE.Mesh(g,mat);m.name=name;
    m.castShadow=m.receiveShadow=true;
    m.matrixAutoUpdate=false;
    return m;
  }
}
// Metal leaf, polished lacquer, pine, plaster, masonry and tile share a
// single PBR draw per district. Grout and tile relief fade before aliasing.
function facadeMaterial(shared) {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,side:THREE.DoubleSide});
  mat.shadowSide=THREE.DoubleSide;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,shared);
    s.uniforms.finishAtlas={value:finishes()};
    s.vertexShader='attribute vec2 aSize; varying vec2 vSize; attribute vec3 aSurface; varying vec3 vSurface; varying vec3 aPlace;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurface=aSurface;vSize=aSize/1024.;aPlace=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=surfaceRelief+'varying vec2 vSize; varying vec3 vSurface; varying vec3 aPlace; uniform float dustSnow;uniform float rainGlass;uniform float aDusk;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvA=vSurface.xy;
        float k=vSurface.z;
        vec2 footprint=fwidth(uvA);
        vec3 w=aPlace;
        vec2 sg=w.xz+vec2(.53,-.94)*w.y;
        vec4 mineral=texture2D(finishAtlas,sg*.083);
        vec4 patina=texture2D(finishAtlas,mat2(.21,.18,-.18,.21)*sg);
        vec4 fine=texture2D(finishAtlas,sg*1.116);
        vec4 stock=texture2D(finishAtlas,vec2(w.x+.72*w.z,w.y+.28*w.z)*vec2(1.16,.18));
        vec4 plank=texture2D(finishAtlas,uvA*vec2(1.21,.18));
        float lanternWarm=0.;
        float highGrain=patina.g-.49;
        float lowGrain=mineral.r-.42;
        float fleck=fine.g-.49;
        float streak=stock.b-.49;
        float pixelSpan=length(fwidth(w));
        float reliefHeight=.0023*highGrain+.00056*fleck;
        float gloss=.81-highGrain*.21;
        float leafMetal=0.;
        float ao=1.;
        vec2 scale=vec2(.64,1.26);
        vec2 brick=uvA*scale;
        brick.x+=.5*mod(floor(brick.y),2.);
        vec4 block=texture2D(finishAtlas,(floor(brick)+.5)/73.);
        if(k>.5 && k<1.5) {
          vec2 uv=uvA;
          float repeatX=1.-smoothstep(.11,.64,footprint.x);
          float repeatY=1.-smoothstep(.15,.61,footprint.y);
          float lip=1.-smoothstep(.012,.094+footprint.y,abs(fract(uv.y+.5)-.5));
          float ridge=cos(uv.x*6.283185);
          float cap=pow(max(ridge,0.),3.);
          float profile=(.73*ridge+.91*cap)*repeatX;
          float pat=(patina.a-.52)*.31+highGrain*.24+lowGrain*.28;
          diffuseColor.rgb*=.91+.19*profile-.27*lip*repeatY+pat;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.83,.92),dustSnow*clamp(.89-.14*profile,0.,1.));
          reliefHeight+=profile*.019+.012*lip*repeatY;
          gloss=.586-highGrain*.3-.031*profile-rainGlass*.23;
        }else if(k>1.5 && k<2.5) {
          vec2 halfSize=footprint*scale;
          vec2 d=abs(fract(brick+.5)-.5);
          vec2 edge=1.-smoothstep(vec2(.001),vec2(.012,.022)+halfSize*.44,d);
          vec2 chamfer=1.-smoothstep(vec2(.001),vec2(.021,.048)+halfSize*.54,d);
          vec2 activeJoint=1.-smoothstep(vec2(.036),vec2(.32),halfSize);
          vec2 line=edge*activeJoint;
          float joints=max(line.x,line.y);
          float bevel=max(chamfer.x*activeJoint.x,chamfer.y*activeJoint.y);
          float flake=fine.a-.52;
          float variation=block.r-.42;
          float inclusions=.33*variation+.18*lowGrain+.17*highGrain+.24*(patina.a-.52)+.13*fleck+.12*flake;
          diffuseColor.rgb*=(1.-.48*joints-.15*bevel)*(1.+inclusions)*(1.-rainGlass*.27);
          diffuseColor.rgb*=vec3(1.+.08*variation,1.,1.-.14*variation);
          reliefHeight+=.011*variation+.00083*flake+.003*patina.a-.008*bevel-.003*joints;
          gloss=.82-.11*highGrain-.11*block.r+.1*bevel-.41*rainGlass;
          if(w.y<2.02 && abs(w.z)<37.) {
             float verge=smoothstep(.25,1.94,w.y);
             diffuseColor.rgb*=mix(vec3(.16,.3,.21),vec3(1.),verge);
             float shops=1.-smoothstep(25.,35.,abs(w.z));
             ao*=.54+.46*shops;
          }
          if(abs(w.x)<73.&&w.z< -454.&&w.z> -489.&&w.y>641.8&&w.y<642.12){
             vec2 offset=vec2(abs(w.x)-8.15,abs(w.z+464.95)-8.55);
             ao*=.32+.68*smoothstep(1.9,4.8,length(offset));
             ao*=.75+.25*smoothstep(6.2,12.,abs(w.z+464.9));
          }
        }else if(k>2.5 && k<3.5) {
          // Burnished cinnabar over lime. Larger undulations stay readable
          // across the 130 m approach without applying grain to the air.
          float wash=.39*lowGrain+.27*highGrain+.29*fleck+.32*(mineral.a-.52);
          diffuseColor.rgb*=1.04+wash;
          reliefHeight+=.055*lowGrain+.019*patina.a;
          gloss=.87-.24*highGrain-.24*rainGlass;
        }else if(k>3.5 && k<4.5) {
          float seam=(1.-smoothstep(.002,.032+footprint.x*1.2,abs(fract(uvA.x*2.75+.5)-.5)))*(1.-smoothstep(.048,.185,footprint.x));
          float boardHash=fract(sin(floor(uvA.x*2.75)*12.316)*1029.81);
          float knots=(plank.b-.49)*.69+(plank.a-.52)*.18;
          diffuseColor.rgb*=(.89+.21*boardHash+knots+.31*(plank.r-.42)+.13*fleck)*(1.-.59*seam);
          reliefHeight=.0011*plank.b+.00034*plank.g-.003*seam+.00092*patina.r;
          gloss=.598-.14*knots+.29*seam-.19*rainGlass;
          if(w.z< -599. && w.y>649.) {
            float flush=smoothstep(-610.,-600.,w.z);
            float pillar=min(1.,.18+.64*max(0.,length(vec2(abs(w.x)-5.,w.z+604.1))-.84));
            float bench=length(max(abs(vec2(w.x+3.45,w.z+605.24))-vec2(.57,1.13),vec2(0.)));
            ao*=(.27+.73*flush)*pillar*(.32+.68*smoothstep(0.,.78,bench));
          }
        }else if(k>5.5 && k<6.5) {
          float panel=fract(uvA.x*.67+.5);
          float seam=(1.-smoothstep(0.,.026+footprint.x*.5,min(panel,1.-panel)))*(1.-smoothstep(.24,.95,footprint.x));
          diffuseColor.rgb*=1.08+.33*lowGrain+.24*highGrain+.33*streak-.31*seam;
          reliefHeight+=.029*lowGrain-.018*seam+.009*streak;
          gloss=.587-.21*highGrain-.14*rainGlass;
          vec2 stud=vec2(abs(w.x)-23.,w.y-667.74);
          float studAO=length(mod(stud+vec2(1.64,2.135),vec2(3.28,4.27))-vec2(1.64,2.135));
          float rangeMask=length(vec2(stud.x,w.y-687.75));
          float bronzeArc=length(vec2(stud.x,w.y-678.52));
          float studs=smoothstep(8.6,10.2,rangeMask)*smoothstep(6.,7.,bronzeArc);
          if(w.y>666.6)ao*=1.-studs*.71*(1.-smoothstep(.32,1.24,studAO));
          ao*=.24+.76*smoothstep(.31,2.34,abs(bronzeArc-5.55));
          ao*=.32+.68*smoothstep(7.61,10.28,rangeMask);
        }else if(k>6.5 && k<7.5) {
          float age=smoothstep(.42,.78,mineral.r*.54+patina.r*.33+fine.a*.13);
          // A band of eight-petal chased flowers circles the doorway bell.
          if(w.y>655.72&&w.y<657.79&&w.z> -603.&&w.z< -600.5&&abs(w.x-5.61)<1.2) {
            vec2 motif=vec2(atan(w.z+601.67,w.x-5.61)*1.91,w.y-656.73);
            vec2 cell=vec2(fract(motif.x+.5)-.5,motif.y*1.32);
            float h=length(cell);
            float ringArc=abs(h-.295-.062*cos(8.*atan(cell.y,cell.x)));
            float polish=1.-smoothstep(.012,.033+pixelSpan,ringArc);
            float heart=1.-smoothstep(.062,.11,h);
            diffuseColor.rgb*=.68+1.11*polish+.63*heart;
            diffuseColor.rgb+=vec3(.12,.052,.016)*polish;
            reliefHeight+=.016*polish;
          }
          diffuseColor.rgb=mix(diffuseColor.rgb*1.25,vec3(.074,.149,.113),age*.48);
          diffuseColor.rgb*=1.+highGrain*.31+fleck*.29;
          reliefHeight+=.00142*patina.a+.00046*fine.g+.0023*lowGrain;
          gloss=.29+.26*age+.055*fleck-.072*rainGlass;
          leafMetal=.879-.41*age;
        }else if(k>7.5&&k<8.5) {
          diffuseColor.rgb*=1.+.36*lowGrain+.29*highGrain+.12*fleck;
          gloss=.57-.29*highGrain;
        }else if(k>8.5&&k<9.5) {
          diffuseColor.rgb*=(.924+.39*lowGrain+.35*highGrain+.37*streak+.12*fleck);
          gloss=.49+.14*highGrain-.12*rainGlass;
          reliefHeight=.00081*streak+.0012*highGrain+.00034*fleck+.007*lowGrain;
        }else if(k>12.5){
          // Long, barely visible vertical brush courses over lime plaster.
          // Keep the texture in world units, below the contrast of the light.
          vec2 pigment=vec2(w.x*.883+w.z*.47,w.y);
          vec4 coat=texture2D(finishAtlas,pigment*vec2(.091,.022));
          vec4 glaze=texture2D(finishAtlas,pigment*vec2(.017,.009));
          float hue=.29*(glaze.r-.5)+.31*(coat.b-.5)+.17*lowGrain+.13*highGrain;
          diffuseColor.rgb*=vec3(1.+hue,1.+hue*1.38,1.+hue*.71);
          reliefHeight=.019*coat.r+.004*highGrain;
          gloss=.89+.06*coat.b-.27*rainGlass;
        }else if(k>11.5){
          float chi=abs(uvA.x-.5);
          float border=smoothstep(.435,.47,chi);
          float band=1.-smoothstep(.012,.023,abs(uvA.y-.064));
          vec2 mark=vec2(uvA.x-.5,12.*(uvA.y-.15));
          float seal=1.-smoothstep(.023,.058,abs(length(mark)-.28));
          float gilding=max(max(band,border),seal);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.44,.15),.79*gilding);
          diffuseColor.rgb*=1.+.11*streak;
          leafMetal=.32*gilding;
          gloss=.58+.05*highGrain;
          lanternWarm=.19+.26*gilding;
        }else if(k>9.5) {
          diffuseColor.rgb*=.95+.34*(patina.a-.52)+.32*lowGrain+.36*fleck;
          gloss=.775-.17*highGrain-.28*rainGlass;
          reliefHeight+=.005*fine.a+.018*mineral.a;
        }else if(k>4.5) {
          vec2 lattice=abs(fract(uvA*vec2(3.65,1.95)+.5)-.5);
          vec2 beams=1.-smoothstep(vec2(.05,.035),vec2(.105,.07),lattice);
          float bars=max(beams.x,beams.y)*(1.-smoothstep(.05,.2,max(footprint.x,footprint.y)));
          diffuseColor.rgb*=1.-.8*bars;
          reliefHeight+=.021*bars;
        }else{
          diffuseColor.rgb*=.94+.21*lowGrain+.18*highGrain+.29*streak;
        }
        // A shallow polished arris on beams and stones. Dimensions are
        // carried in metres per face, independent of the pattern UV.
        float radius=min(.038,.103*min(vSize.x,vSize.y));
        if(radius>.001){
          vec2 clearance=min(vSize-uvA,uvA);
          float bevel=1.-smoothstep(0.,radius,min(clearance.x,clearance.y));
          float coverage=1.-smoothstep(.22,1.,pixelSpan/(4.*radius));
          reliefHeight-=bevel*radius*.36*coverage;
          gloss-=.068*bevel*coverage;
          ao*=1.+.14*bevel*coverage;
        }
        diffuseColor.rgb*=ao;
        // The sun clears a slit between two high clouds. Its projected edge
        // rises to camera right. Profiles further forward interrupt the shaft.
        float skyCut=0.;
        float terraceGlow=0.;
        float daylight=(1.-aDusk)*(1.-rainGlass*.73)*(1.-.56*dustSnow);
        if(w.z< -470.01 && w.z> -481.2 && w.y>=642. && w.y<710. && abs(w.x)<69.){
          float depth=max(0.,-w.z-470.);
          float diag=w.y+w.x*.423+depth*.72+.57*lowGrain;
          float slice=(1.-smoothstep(678.8,681.6,diag))*smoothstep(633.,662.,diag);
          float lift=smoothstep(642.,648.,w.y);
          float post=abs(w.x)-8.15;
          float reveal=smoothstep(1.3,4.5,abs(post+.36*depth));
          float light=1.-smoothstep(703.6,708.,w.y);
          float projected=smoothstep(0.,1.,slice)*lift*light;
          skyCut=daylight*projected*mix(.33,1.,reveal);
          if(w.x>35.||w.x< -35.)skyCut*=1.15;
          diffuseColor.rgb*=mix(.82,1.11,projected)*(.48+.52*lift);
          if(k>6.5&&k<7.5)skyCut*=.83;
        }
        if(w.z> -470.&&w.z< -432.&&w.y>=554.&&w.y<=707.&&k>2.5&&k<3.5&&abs(w.x)<70.){
          float slope=w.y-.59*w.x+.52*lowGrain;
          float redWall=smoothstep(561.,611.,slope)*(1.-smoothstep(649.,652.,slope));
          skyCut=redWall*daylight*.79;
        }
        if(w.z< -598.&&w.y>649.&&w.y<659.){
          float edge=abs(w.x)-5.;
          float curved=smoothstep(.05,.78,(w.z+604.1)-.33*edge);
          float floorBeam=smoothstep(-607.3,-603.4,w.z+w.x*.29);
          float reflected=exp(-.22*abs(w.y-650.));
          terraceGlow=daylight*reflected*(.26*floorBeam+.41*curved);
          if(w.y>650.72&&abs(edge)<.91)terraceGlow+=daylight*.81*curved;
        }
        if(k>6.5&&k<7.5){
          lanternWarm+=.003+.024*aDusk;
        }
        if(abs(w.z)<38. && w.y<16. && abs(w.x)<171.) {
          vec3 L=vec3(abs(w.x)-3.92,w.y-(10.75-7.*pow(abs(w.z)/18.,2.)),mod(w.z+4.5,9.)-4.5);
          float beam=max(0.,1.-abs(w.z)/20.);
          float lamp=smoothstep(2.4,6.,abs(w.z))/(1.+dot(L,L)*.78);
          vec3 wharf=vec3(mod(w.x+6.5,15.)-7.5,w.y-4.02,abs(w.z)-18.43);
          float quay=1./(1.+dot(wharf,wharf)*.37);
          float shop=1.-smoothstep(1.2,5.2,length(vec2(abs(w.z)-30.,w.y-3.8)));
          lanternWarm=(.21+.89*aDusk)*(lamp*beam*1.71+quay*.63+shop*.25);
        }
        if(w.z< -598. && w.y>649. && w.y<659.) {
          float score=smoothstep(-612.,-603.,w.z);
          float wash=1.-smoothstep(.5,3.6,abs(w.x+.67*(w.z+605.)+3.1));
          lanternWarm+=score*wash*(.074-.041*aDusk);
        }
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gloss,.25,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=leafMetal;')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=reliefNormal(normal,-vViewPosition,reliefHeight,2.31);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.48,.165)*(diffuseColor.rgb+.047)*lanternWarm;
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.048,.034,.021)*terraceGlow;
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        if(k>13.5){
          float screen=w.y-.87*w.x+.66*lowGrain;
          float beam=(1.-smoothstep(670.,674.,screen))*smoothstep(588.,642.,screen);
          float edge=1.-smoothstep(29.,47.,abs(w.x));
          float landing=1.-smoothstep(632.,638.,w.y);
          float slot=abs(abs(w.x)-15.+(w.y-632.)*.13);
          float fallShadow=landing*(1.-smoothstep(3.,6.9,slot));
          float shade=(1.-.7*fallShadow)*edge;
          reflectedLight.directDiffuse*=.29+.72*beam*shade;
          reflectedLight.indirectDiffuse*=.69+.27*shade;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.21,.78,.56)*daylight*(.15+.95*beam*shade);
        }else if(k>12.5){
          vec2 offset=w.xz-vec2(-300.,-240.);
          float across=dot(offset,vec2(.8828,.46974));
          float depth=dot(offset,vec2(-.46974,.8828));
          float profile=w.y-719.+across*.55+.66*(mineral.r-.5);
          float sunbeam=(1.-smoothstep(-1.3,1.4,profile))*smoothstep(-69.,-20.,profile);
          float jamb=smoothstep(3.92,5.,abs(across));
          float litEdge=mix(.23,1.,jamb)*smoothstep(624.,653.,w.y);
          float crown=1.-smoothstep(757.,763.,w.y);
          float gain=daylight*litEdge*sunbeam*crown;
          float face=1.-smoothstep(-5.88,-5.77,depth);
          reflectedLight.directDiffuse*=mix(.68,.12+.91*gain,face);
          reflectedLight.directSpecular*=.33;
          reflectedLight.indirectDiffuse*=.64+.35*litEdge;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*face*(vec3(1.33,.98,.51)*gain+.057*daylight);
        }
        if(w.x< -488.&&w.x> -525.&&w.z< -239.&&w.z> -270.&&w.y>413.&&w.y<434.){
          float terrace=(1.-smoothstep(.018,.069,abs(w.y-416.)))*smoothstep(-244.8,-241.1,w.z-.4*(w.x+519.));
          float shafts=smoothstep(-244.,-241.,w.z+.28*(w.x+519.));
          float bronze=(k>6.5&&k<7.5?1.:0.);
          float bounce=daylight*(.31+.21*shafts+.082*highGrain);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.09,.89,.66)*
            (terrace*daylight*1.65+bounce*.42);
          reflectedLight.indirectSpecular+=bronze*vec3(.34,.185,.059)*bounce;
        }
        // Indirect light across the jamb is strongest near the two ends
        // of the passage. The lower edge also receives warm stone bounce.
        if(w.z> -472. && w.z< -456. && w.y>641.8 && w.y<666. && abs(w.x)<11.2){
          float r=abs(w.x);
          float archSide=smoothstep(6.1,8.83,r)*(1.-smoothstep(9.7,11.,r));
          float rise=max(0.,w.y-642.);
          float portal=1.-smoothstep(655.,666.,w.y);
          float wallTurn=1.-smoothstep(-459.1,-456.,w.z);
          float strength=daylight*archSide*portal*wallTurn*smoothstep(-472.,-469.98,w.z);
          float well=smoothstep(1.7,7.5,abs(w.z+464.5));
          vec3 crossLight=vec3(.094,.116,.164)*(.386+.625*well);
          vec3 groundLight=vec3(.156,.088,.044)*exp(-rise*.32);
          reflectedLight.indirectDiffuse+=(.058+diffuseColor.rgb)*(crossLight+groundLight)*strength*(.89+.18*lowGrain);
          if(k>6.5&&k<8.5&&r<8.917&&r>8.62&&w.y>643.8&&w.y<650.05&&w.z> -466.7&&w.z< -458.6){
            vec3 patinaNormal=normal*mat3(viewMatrix);
            float catchSun=smoothstep(.01,.91,dot(patinaNormal,normalize(vec3(-sign(w.x)*.32,.55,.85))));
            float bronze=k<7.5?1.:.38;
            reflectedLight.indirectSpecular+=strength*bronze*(.67+.46*well)*diffuseColor.rgb*
              (vec3(.132,.144,.182)+vec3(.78,.55,.27)*catchSun*catchSun);
          }
        }
        // Cloud penumbra affects direct irradiance, so bosses, eaves and
        // reliefs can cast real shadows onto the diagonal patch of sunlight.
        if(w.z< -470.01 && w.z> -481.2 && w.y>=642. && w.y<710. && abs(w.x)<69.){
          float slit=mix(1.,.116+1.86*skyCut,daylight);
          reflectedLight.directDiffuse*=slit;
          reflectedLight.directSpecular*=.46+.61*slit;
          reflectedLight.indirectDiffuse*=.81+.19*skyCut;
        }
      `);
  };
  return mat;
}
// A curved hip-and-gable roof in four panels. The corner lift grows toward
// the eave, while the central ridge is shallower than the hip beneath.
function roof(b,x,y,z,w,d,h,detail=1,palatial=false) {
  const W=w/2,D=d/2,R=max(W-D*.84,W*.26);
  const c=palatial?0x303135:slate, trim=palatial?gild:0x645443;
  const n=detail===2?20:detail===1?8:detail?6:4, m=detail===2?6:detail===1?4:detail?3:2;
  const rise=(u,t)=>y+h*(pow(1-t,1.68)+pow(abs(u),4)*(.115+.24*t));
  const trimSize=h*(palatial?.066:.05);
  const start=(u,t,s)=>[x+u*mix(R,W,t),rise(u,t),z+s*t*D];
  const end=(u,t,s)=>[x+s*mix(R,W,t),rise(1,t)-.355*h*(1-u**4)*t,z+u*t*D];
  for(const s of twin)for(const [shape,half] of [[start,W],[end,D]]) {
    const p=(u,t)=>shape(u,t,s);
    b.grid(n,m,(u,t)=>{
      const a=u*2-1;
      b.point(p(a,t),c,.62+.45*t,half*a/(palatial?.31:.21),t*D/.31,1);
    });
    // Shadowed underside and fascia.
    const under=(a,t)=>add(p(a,t),[0,-h*.107,0]);
    b.grid(n/2,2,(u,t)=>b.point(under(u*2-1,t),timber,.35+.4*t));
    for(let i=0;i<n;i++) {
      const l=2*i/n-1,r=l+2/n;
      b.quad(under(l,1),under(r,1),p(r,1),p(l,1),palatial?redwood:timber);
      if(detail===.5){
        b.quad(p(l,1),p(r,1),add(p(r,1),[0,trimSize,0]),add(p(l,1),[0,trimSize,0]),trim);
      }else if(detail>0) b.bar(p(l,1),p(r,1),trimSize,trimSize*.66,trim);
    }
    if(detail===2) {
      const ribs=ceil(half*2/max(.23,h*.1));
      for(let i=0;i<ribs;i++) {
        const u=(i+.5)*2/ribs-1;
        b.bar(under(u,1.0),under(u,.58),trimSize*.63,trimSize*.64,redwood);
        const a=p(u,1);
        b.bar(add(a,[0,-trimSize*.18,0]),add(a,shape===start?[0,-trimSize*.18,s*trimSize]:[s*trimSize,-trimSize*.18,0]),trimSize*.78,trimSize*.84,gold);
      }
    }
  }
  for(let i=0;i<n;i++) {
    const a=2*i/n-1, t0=start(a,0,1), t1=start(a+2/n,0,1);
    b.bar(t0,t1,h*.125,h*.145,trim);
  }
  for(const s of twin){
    for(const dir of twin){
      const p=t=>start(s,t,dir);
      for(let j=0;j<m;j++) b.bar(p(j/m),p((j+1)/m),trimSize*1.3,trimSize*1.15,trim);
      if(detail) {
        const root=p(1);
        const tip=add(root,[s*.095*h,.18*h,dir*.087*h]);
        b.bar(root,tip,trimSize,trimSize,palatial?gold:trim);
        b.bar(tip,add(tip,[-s*.05*h,h*.055,-dir*.044*h]),trimSize*.65,trimSize*.6,trim);
      }
    }
    const a=start(s,0,1), t=add(a,[s*.125*h,.19*h,0]);
    b.bar(a,t,h*.145,h*.118,trim);
    if(detail) b.bar(t,add(t,[-s*.084*h,h*.07,0]),h*.09,h*.098,trim);
  }
}
function pillar(b,x,y,z,height,r,bands=1){
  b.turn(x,y,z,[[0,r*1.47,.48],[.14*r,r*1.53],[r*.65,r*1.37],[r*.76,r*1.25],[r*.88,r*1.36],[r*1.04,r*1.12]],bands===2?18:10,stone);
  b.post(x,y+r,z,r,height-r,lacquer,bands===2?20:10,r*.94);
  if(bands){
    for(const h of [r,height-r*.65]) b.post(x,y+h,z,r*1.04,r*.24,gild,bands===2?20:10);
    const t=height+y;
    for(let j=0;j<3;j++) {
      const col=j===1?jade:redwood;
      b.brick(x,t+r*j*.57,z,(3+j*1.8)*r,r*.63,r*1.43,col);
      b.brick(x,t+r*(j+.3)*.57,z,r*1.43,r*.63,(3+j*1.8)*r,col);
      for(const s of twin){
        b.brick(x+s*r*(1.2+j*.87),t+r*(j+.6)*.57,z,r*.74,r*.66,r*1.58,j===2?gild:timber);
        b.brick(x,t+r*(j+.7)*.57,z+s*r*(1.2+j*.87),r*1.58,r*.6,r*.74,redwood);
      }
    }
  }
}
function lantern(b,p,x,y,z,r=.32,red=false,fine=false){
  const n=fine?12:6, h=r*1.38;
  p.turn(x,y,z,[[-h,.45*r,.4],[-h*.67,.96*r,.8],[0,r,1.45],[h*.67,.96*r,.9],[h,.45*r,.4]],n,red?0xff6b2e:0xffcc81);
  for(const s of twin) b.post(x,y+s*h-r*.08,z,.69*r,.18*r,metal,n);
  b.post(x,y-h-r*.83,z,r*.08,r*.97,gild,4);
  b.post(x,y-h-r*1.15,z,r*.2,r*.67,redwood,5,r*.09);
  if(fine) for(let i=0;i<n;i+=2){
    const a=i*2*PI/n;
    b.post(x+sin(a)*r,y-h*.68,z+cos(a)*r,r*.025,h*1.36,metal,4);
  }
}
function palace(b,p,x,y,z,w,d,h,levels=1,fine=false,roofDetail=1,separateTop=false) {
  for(let l=0;l<levels;l++){
    const W=w*(1-l*.115),D=d*(1-l*.13),Y=y+l*h*1.15;
    b.brick(x,Y+h*.49,z,W*.68,h*.98,D*.68,redwood);
    const n=fine?9:5;
    for(const s of twin){
      const zz=z+s*D*.347;
      b.brick(x,Y+h*.54,zz,W*.67,h*.42,D*.016,shadow);
      for(let i=0;i<n;i++){
        const xx=x+W*.66*((i+.5)/n-.5);
        p.brick(xx,Y+h*.52,zz+s*D*.009,W*.55/n,h*.34,D*.006,0xb77840);
      }
      for(let i=0;i<=n;i++) {
        const xx=x+W*.73*(i/n-.5);
        if(fine)pillar(b,xx,Y,z+s*D*.39,h*.85,h*.049);
        else b.post(xx,Y,z+s*D*.39,h*.043,h*.97,lacquer,6);
      }
      for(const [u,k,c] of [[.02,.07,stone],[.86,.07,jade],[.94,.08,redwood],[.81,.025,gild]]) {
        b.brick(x,Y+h*u,z+s*D*.39,W*.79,h*k,h*.18,c);
      }
    }
    b.brick(x,Y+h*.94,z,W*.88,h*.095,D*.88,redwood);
    if(!separateTop||l!==levels-1)roof(b,x,Y+h,z,W,D,h*(l===levels-1?.62:.46),fine?2:roofDetail,true);
  }
}
function footRail(b,a,z,n,r=.1,c=lacquer,cap=gild,detail=1){
  const span=sub(z,a),hat=9*r;
  const point=t=>add(a,span,t);
  for(const u of [1.4,5.1,8.8]){
    b.bar(add(a,[0,u*r,0]),add(z,[0,u*r,0]),r*1.14,r*1.14,c);
  }
  for(let i=0;i<=n;i++){
    const [x,y,z]=point(i/n);
    b.brick(x,y+hat*.55,z,r*1.86,hat*1.12,r*1.86,c);
    if(detail){
      b.brick(x,y+hat*1.05,z,r*2.08,r*.77,r*2.08,cap);
      b.turn(x,y+hat*1.09,z,[[0,r*.71],[r*.84,r*1.13],[r*1.77,r*.52],[r*2.15,.001]],7,cap);
      if(i<n) for(const k of [.25,.5,.75]){
        const [X,Y,Z]=point((i+k)/n);
        b.brick(X,Y+hat*.58,Z,r*.74,hat*.81,r*.74,c);
      }
    }
  }
}
function bell(b,x,y,z,r){
  b.turn(x,y,z,[[0,r],[.16*r,r*.96],[.47*r,r*.83],[r*1.6,r*.66],[r*1.82,r*.54],[r*1.94,.001]],40,0x624930);
  b.turn(x,y,z,[[0,r*.97],[r*.25,r*.84],[r,r*.67],[r*1.64,.01]],20,0x211715);
  for(const [a,f] of [[0,1.02],[.29,.923],[.5,.848],[.57,.837],[1.4,.71],[1.6,.68]]){
    b.post(x,y+r*a,z,r*f,r*(a===.29?.099:.042),gild,24);
  }
  for(let i=0;i<24;i++){
    const a=i*PI/12;
    b.turn(x+.78*r*sin(a),y+.86*r,z+.78*r*cos(a),[[0,0],[r*.12,r*.07],[r*.28,0]],5,gild);
  }
  b.post(x,y-r*.77,z,r*.046,r*4,metal);
  if(z< -600){
    circlet(b,x,y-r*.14,z,.184*r,.029*r,metal,-1,18);
    b.turn(x,y-r*.63,z,[[0,0],[.085*r,.11*r],[.24*r,.064*r],[.31*r,.04*r]],12,gild);
    b.turn(x,y-r*1.16,z,[[0,.09*r],[.062*r,.114*r],[.47*r,.055*r],[.51*r,0]],10,0x793216);
  }
  b.turn(x,y,z,[[-r*.84,0],[-r*.56,r*.19],[-r*.3,r*.03]],10,gild);
}

function cloudKey(b,x,y,z,sz,col) {
  // Reversible thunder-scroll motif, assembled from turned gilded battens.
  for(const s of twin) {
    const path=[[0,-.14],[.14,-.14],[.14,.15],[.37,.15],[.37,-.048],[.246,-.048],[.246,.045]];
    for(let i=1;i<path.length;i++) {
      const pt=j=>[x+path[j][0]*s*sz,y+path[j][1]*sz,z];
      b.bar(pt(i-1),pt(i),sz*.043,sz*.036,col);
    }
  }
}
function bookTrim(b,p){
  for(const s of twin){
    const X=5*s,z=-604.1;
    b.turn(X,650,z,[[.04,1.039,.55],[.16,1.036],[.24,.96],[.29,.92]],24,ivory);
    b.turn(X,650,z,[[.275,.938],[.318,.917],[.355,.911]],24,gild);
    for(let j=0;j<24;j++){
      const a=2*PI*j/24;
      const x=X+.853*cos(a),zz=z+.853*sin(a);
      b.turn(x,650.35,zz,[[0,.107],[.068,.123],[.19,.082],[.235,.005]],6,ivory);
    }
    for(const v of [1.04,1.13,6.84,6.91,7.23,7.28]){
      b.post(X,650+v,-604.1,v<2?.67:.652,.027,gild,32);
    }
    // Pear-shaped openwork, set into the silk screen.
    for(const dx of [3.01,4.21,4.66]) {
      b.brick(dx*s,653.48,-607.68,.017,7.05,.031,gild);
      for(const Y of [651.14,651.42,655.77,656.15]) b.brick(dx*s,Y,-607.7,.142,.034,.063,gild);
    }
    for(const lift of [0,4.43]){
      for(let t=0;t<3;t++){
        const x=(3.18+t*.379)*s;
        b.brick(x,651.37+lift,-607.69,.035,.42,.113,redwood);
        b.brick(x+.104*s,651.37+lift,-607.69,.165,.043,.122,redwood);
      }
    }
    b.brick(s*3.9,650.62,-607.722,1.54,.022,.026,gild);
    b.brick(s*3.9,650.26,-607.722,1.54,.022,.026,gild);
    cloudKey(b,s*3.9,650.47,-607.73,.73,gild);
    const lampX=s*4.38;
    b.post(lampX,654.88,-608.09,.029,1.91,metal);
    lantern(b,p,lampX,654.67,-608.09,.295,false,true);
    for(let i=0;i<10;i++){
      const x=s*(3.03+i*.198);
      b.brick(x,656.75,-607.68,.037,.454,.081,timber);
    }
    for(let i=0;i<6;i++) {
      const x=s*(4.14-i*.163),y=656.85+i*.078;
      b.brick(x,y,-607.76,.13,.084,.083,gild);
    }
    // Inlaid runner on the floor; silhouettes still read in shadow.
    for(const xx of [2.35,2.41,2.78,2.83]) {
      b.brick(s*xx,650.0027,-610,.023,.0048,21.64,0xb68c4e);
    }
    for(let i=0;i<27;i++){
      const zz=-619.7+.77*i;
      for(const t of twin){
        const X=2.6*s;
        b.bar([X,650.0027,zz],[X+.114*t,650.0027,zz+.19],.021,.0048,0xbc8a46);
        b.bar([X,650.0027,zz+.38],[X+.114*t,650.0027,zz+.19],.021,.0048,0xbc8a46);
      }
    }
    for(let i=0;i<9;i++) {
      for(let j=0;j<9;j++){
        const xx=s*4.864, y=650.51+.57*j, z=-608.15-i*.93;
        b.brick(xx,y,z+.25,.021,.27,.09,0xcbb79b);
        b.brick(xx,y,z-.32,.021,.025,.22,0xcbb79b);
      }
    }
  }
  // Glazed tea and a brush rest. Gold dots follow a landscape on rice paper.
  b.turn(-3.27,650.742,-606.15,[[0,0],[.017,.076]],18,0x76512d);
  for(let i=0;i<24;i++) {
    const a=i/24;
    b.brick(-3.45+.056*cos(i*.93),650.679,-605.77+a*1.07,.033+.096*abs(sin(i*.127)),.006,.024,0x80745e);
  }
  b.bar([-3,650.703,-605.57],[-3,650.703,-604.81],.031,.032,0x86552e);
  b.bar([-3,650.703,-605.57],[-3,650.703,-605.68],.022,.024,shadow);
}
function bridgeTowns({block}){
  // Silhouettes trimmed in antique brass. Lines follow the deck instead of
  // stair-stepping so they remain legible in the water.
  block('照川 / 纹样',(b,p)=>{
    for(const s of twin){
      const x=4.12*s;
      for(let i=-6;i<=6;i++){
        const z=i*3,y=bridgeY(z);
        b.brick(x-.04*s,y+.15,z,.08,.21,.227,gild);
        b.brick(x-.04*s,y+1.24,z,.08,.05,.256,gild);
        const Y=-.75+8.35*sqrt(max(0,1-(z/18)**2));
        const center=(y+Y-.26)*.5;
        b.bar([x,center,z-.193],[x,center+.214,z],.064,.078,gild);
        b.bar([x,center,z-.193],[x,center-.214,z],.064,.078,gild);
        b.bar([x,center,z+.193],[x,center+.214,z],.064,.078,gild);
        b.bar([x,center,z+.193],[x,center-.214,z],.064,.078,gild);
      }
      for(let i=0;i<18;i++) {
        const x=(i-8.5)*17.2;
        if(abs(x)<13 || (s<0&&((x>65&&x<113)||abs(x+25)<10)) ||(s>0&&abs(x-52)<19))continue;
        const z=s*28.21;
        b.post(x,2,z,.083,5.91,timber,6);
        b.brick(x+.86,7.56,z,2.36,.15,.129,gild);
        b.turn(x,7.92,z,[[0,.065],[.098,.142],[.309,0]],8,gild);
        b.post(x+1.87,6.95,z,.039,.65,gild,5);
        lantern(b,p,x+1.87,6.51,z,.27,false);
      }
    }
    // Tea steamers, stools and a roadside sign at the artisan's shop.
    for(const t of twin){
      for(let i=0;i<4;i++){
        const x=-25+(1.21+i*.82)*t,z=-30.44;
        b.turn(x,3.32,z,[[0,.164],[.19,.235],[.31,.128],[.31,.085],[.24,.025]],10,i%2?jade:ivory);
      }
      b.brick(-25+t*4.78,2.64,-29.68,1.07,.11,.54,timber);
      for(const j of twin)b.brick(-25+t*4.78+j*.373,2.34,-29.68,.18,.64,.47,redwood);
      b.brick(-25+t*4.68,5.61,-30.27,.81,2.66,.162,timber);
      b.brick(-25+t*4.68,5.61,-30.18,.68,2.41,.029,metal);
      for(let i=0;i<4;i++)cloudKey(b,-25+t*4.68,4.73+i*.57,-30.119,.62,gold);
    }
    for(let j=0;j<7;j++)cloudKey(b,52+(j-3)*1.37,2.89,25.782,.94,gild);
    // Stone buttresses with dark recessed panels below the gate.
    for(const s of twin){
      for(let i=0;i<6;i++){
        const xx=s*(8+i*11.76),base=625.84-(i%3)*1.67;
        b.brick(xx,base+5.51,-486.9,2.52,11.28,4,0x947e68);
        b.brick(xx,base+10.99,-486.75,3.04,1.38,5.1,stone);
        b.brick(xx,base+10.42,-486.99,3.25,.39,5.25,gild);
        b.brick(xx,base+5.32,-488.94,1.28,7.78,.19,0x705c4e);
        b.bar([xx,base+1.6,-485],[xx,base+10.74,-488],1.42,1.67,0x85735a);
      }
    }
    b.brick(0,641.27,-487.98,144,.53,.93,ivory);
    b.brick(0,640.69,-487.99,144,.22,.88,gild);
    b.brick(0,638.19,-488.01,144,.184,.43,0x977b5b);
  });
}

function buildBook({block,solid,deck,roofFloor}) {
  block('天一书楼 / 丹楹', (b,p)=>{
    bookTrim(b,p);
    // The scrolls, inset lattice and caissons are viewed from inside one
    // bay. Cull their indices together once that bay is below screen scale.
    const start=b.indices.length,marks=b.ranges.length;
    const blue=0x295353,vermilion=0x9a3525,brass=0xc28b44;
    for(const s of twin){
      // Open paper lanterns sit immediately clear of the cabinet uprights.
      for(const [dx,y,z] of [[4.38,654.67,-614.1],[4.38,654.67,-619.7],[8.3,655.4,-606.5],[15.9,655.4,-606.5]]){
        const x=s*dx,top=dx<5?657.4:657.8;
        b.post(x,y+.22,z,.026,top-y-.17,metal,6);
        b.turn(x,top-.14,z,[[0,.042],[.13,.154],[.24,.152]],8,brass);
        lantern(b,p,x,y,z,.295,false,true);
      }
      b.brick(4.38*s,657.6,-615.91,.48,.43,16.33,vermilion);
      b.brick(4.38*s,657.4,-615.91,.51,.043,16.39,brass);
      b.brick(4.38*s,656.99,-608.09,.21,.55,.32,timber);
      // A rail in four grades of relief, alternating dark timber and patina.
      const mid=s*12.79;
      b.brick(mid,657.44,-607.19,15.55,1.16,.62,blue);
      b.brick(mid,657.93,-606.83,15.78,.45,.91,vermilion);
      for(const Y of [656.94,657.68,658.07])b.brick(mid,Y,-606.76,15.71,.056,.25,brass);
      b.brick(mid,650.21,-607.39,15.56,.4,.65,0x604334);
      b.brick(mid,650.44,-607.32,15.59,.11,.68,0x997353);
      for(let j=0;j<7;j++){
        const x=s*(6.25+2.18*j);
        b.brick(x,650.87,-607.24,1.54,.52,.17,vermilion);
        b.brick(x,650.88,-607.14,1.23,.34,.068,0x633525);
        for(const t of twin){
          b.brick(x+t*.895,653.78,-607.04,.085,4.93,.149,redwood);
          b.brick(x+t*.794,653.78,-607.024,.024,4.79,.082,brass);
          b.brick(x,653.78+t*1.83,-607.01,1.68,.096,.14,timber);
          b.brick(x,653.78+t*1.74,-607.002,1.64,.032,.125,brass);
          b.brick(x+t*.47,653.78,-607.03,.052,3.58,.11,timber);
          b.bar([x+t*.46,653.77,-607],[x,654.39,-607],.08,.079,redwood);
          b.bar([x+t*.46,653.77,-607],[x,653.15,-607],.08,.079,redwood);
        }
        bosses(b,x,653.77,-606.94,.13,1,brass,10,.57);
        b.brick(x,657.32,-606.83,1.54,.43,.14,redwood);
        b.brick(x,657.32,-606.74,1.23,.27,.079,blue);
        bosses(b,x,657.32,-606.68,.12,1,brass,8,.71);
      }
      for(const dx of [5.11,9.46,13.82,18.18,20.26]){
        const x=s*dx;
        b.brick(x,657.01,-606.96,.29,1.57,.41,vermilion);
        for(const t of twin){
          b.bar([x,656.49,-606.86],[x+t*.65,657.55,-606.49],.23,.24,redwood);
          b.brick(x+t*.52,657.57,-606.56,.41,.18,.58,blue);
        }
        b.brick(x,657.67,-606.55,1.62,.109,.48,brass);
      }
      for(const Y of [650.41,655.37,655.63,656.09]){
        b.brick(4.91*s,Y,-614.1,.22,.113,12.46,vermilion);
        b.brick(4.795*s,Y+.026,-614.1,.029,.033,12.47,brass);
      }
      for(const z of [-608.12,-610.95,-616.5,-619.57,-622.52]){
        b.brick(s*4.934,655.32,z,.341,3.88,.138,redwood);
        b.brick(s*4.71,656.65,z,.75,.25,.54,blue);
        b.bar([s*4.87,655.68,z],[s*3.48,657.42,z],.28,.27,vermilion);
        b.brick(s*3.77,657.31,z,.86,.18,.34,brass);
      }
    }
    // Three stepped octagonal wells under the rafters, each with a single
    // depressed lotus boss and a broad quiet band of blue-green lacquer.
    for(const z of [-610.91,-616.41,-621.91]){
      b.brick(0,659.16,z,9.88,.13,5.43,0x7c3b27);
      for(const s of twin){
        b.brick(0,658.71,z+s*2.64,10.48,.56,.23,vermilion);
        b.brick(0,658.43,z+s*2.64,10.42,.045,.33,brass);
        b.brick(s*2.78,658.71,z,.24,.57,5.37,redwood);
        b.brick(s*2.78,658.44,z,.31,.044,5.37,brass);
        b.brick(s*3.83,658.17,z,.62,1.28,.48,blue);
        b.bar([s*3.84,657.82,z],[s*2.74,658.75,z],.39,.36,redwood);
      }
      b.turn(0,659,z,[[.04,.01],[.04,1.24],[-.23,1.5],[-.23,1.75],[-.46,2.01],[-.46,2.19],[-.20,2.45],[.13,2.56]],8,blue);
      for(const [y,r] of [[658.77,1.59],[658.54,2.15]]){
        b.turn(0,y,z,[[.044,r-.074],[-.056,r-.063],[-.056,r+.049],[.053,r+.088]],8,brass);
      }
      b.turn(0,658.87,z,[[.17,.96],[.07,.71],[.01,.61],[-.04,.22],[-.17,0]],16,gild);
      for(let j=0;j<8;j++){
        const a=(j+.5)*PI/4,r=2.21;
        b.bar([cos(a)*r,658.62,z+sin(a)*r],[cos(a)*2.84,658.87,z+sin(a)*2.84],.16,.16,vermilion);
      }
    }
    // Frame both horizons. Side jambs are sunk into the existing stacks,
    // while the swept spandrels remain above the walkway and behind launch.
    for(const [z,y] of [[-623.77,658.03],[-607.93,656.99]]){
      b.brick(0,y+.58,z,10.74,1.16,.49,vermilion);
      b.brick(0,y+.46,z,9.37,.62,.61,blue);
      for(const h of [.073,.819])b.brick(0,y+h,z,10.55,.057,.69,brass);
      b.brick(0,y+.46,z,2.53,.43,.679,redwood);
      cloudPanel(b,0,y+.46,z+.36,1,.227,gild,9);
      cloudPanel(b,0,y+.46,z-.36,-1,.227,gild,9);
      for(const s of twin){
        const X=s*5.46;
        b.brick(X,654.56,z,.58,9.12,.57,redwood);
        b.brick(X,650.69,z,.69,1.34,.68,0x865638);
        b.brick(X,651.32,z,.72,.11,.72,brass);
        b.brick(X,654.6,z+.32,.11,6.35,.09,gild);
        b.brick(X,654.6,z-.32,.11,6.35,.09,gild);
        const shoulder=t=>[s*(5.38-3.34*t),y-1.71*pow(1-t,2.68)+.08*sin(PI*t*4),z];
        for(let i=0;i<9;i++){
          const a=shoulder(i/9),c=shoulder((i+1)/9);
          b.bar(a,c,.44,.24,redwood);
          b.bar(add(a,[0,-.106,0]),add(c,[0,-.106,0]),.456,.053,brass);
          if(i<7){
            const h=(a[1]+c[1])*.5;
            b.brick((a[0]+c[0])*.5,.5*(h+y+.17),z,.113,y+.17-h,.162,vermilion);
          }
        }
        for(let j=0;j<3;j++){
          b.brick(s*(4.91-j*.41),y+.87+j*.34,z,.71+j*.56,.2,.82,j===1?blue:redwood);
          b.brick(s*(4.91-j*.41),y+.941+j*.34,z,.86+j*.56,.063,.91,gild);
        }
      }
    }
    b.ranges.length=marks;
    b.ranges.push(start,b.indices.length,.175);
    deck(b,0,650,-614.5,48,31,2.6,0x875338,4);
    b.brick(0,647,-615,46.8,1.15,29.4,timber);
    for(const [x,z] of [[-19,-625],[19,-625],[-19,-605],[19,-605],[-9,-606],[9,-606]]){
      b.turn(x,0,z,[[300,1.97],[622,1.56],[637,1.94],[647,4.8]],10,0x794431);
    }
    for(let j=-10;j<=10;j++) {
      const x=j*2.26;
      b.brick(x,648.25,-599.14,.71,1,1.6,redwood);
      b.brick(x,647.32,-599.92,.61,.92,1.5,0x47251e);
      b.brick(x,648.3,-598.32,.57,.66,.095,metal);
    }
    // Book stacks and screens flank a direct opening above the clouds.
    for(const s of twin) {
      b.brick(s*13,655.6,-615.75,15.6,11.2,16.4,shadow);
      solid(s*13,650,-615.75,15.6,11.2,16.4);
      for(let i=0;i<7;i++){
        const x=s*(6.25+i*2.18);
        b.brick(x,653.55,-607.43,1.96,6.6,.34,timber);
        b.brick(x,653.8,-607.2,1.83,4.73,.22,0x95663c,.37,5);
        for(const yy of [651.2,656.3]) b.brick(x,yy,-607.1,1.9,.19,.28,gild);
      }
      for(let i=0;i<12;i++){
        for(let j=0;j<9;j++) b.brick(5.12*s,650.46+.57*j,-608.15-i*.93,.48,.49,.86,[0x684832,0x79462d,0x65463b][(i+j)%3]);
      }
      for(let i=0;i<11;i++) b.brick(5.07*s,650.19+i*.57,-614.25,.65,.086,12.15,timber);
      const zs=-604.1;
      for(const x of [5,12.3,19.5]) {
        pillar(b,s*x,650,zs,8.92,.65,2);
        solid(s*x,650,zs,1.18,9,1.18);
      }
      pillar(b,s*5,650,-613.8,9,.61,2);
      b.brick(s*4.7,654.1,-607.45,.53,8.2,.53,redwood);
      for(const x of [3.06,3.34,4.21]) b.brick(x*s,653.5,-607.6,.092,7,.12,timber);
      for(const y of [.96,1.17,1.58,5.96,6.31,6.55]) b.brick(s*3.87,650+y,-607.6,1.72,.074,.13,timber);
      b.brick(s*3.87,650.46,-607.6,1.72,.91,.19,redwood);
      b.brick(s*3.87,651.24,-607.52,1.6,.023,.02,gold);
      // Gathered fabric, modelled as a low-frequency fluted surface.
      b.grid(34,21,(u,t)=>{
        const tuck=sin(t*PI),w=.83+.54*t-.68*tuck;
        const x=s*(4.73-.28*tuck-w*u);
        const wave=cos(u*PI*9+t*1.9);
        const z=-607.15+.12*wave-.09*tuck+.25*(1-t)**3*sin(u*3.52);
        b.point([x,650.22+t*6.86+.065*wave,z],0xffefd5,(.76+.08*wave)*(.8+.2*t));
      });
      b.brick(s*4.17,653.03,-607.06,.85,.085,.23,gild);
      b.brick(s*4.16,652.53,-606.93,.017,1,.019,gold);
      b.post(s*4.16,651.79,-606.93,.056,.28,gild,8,.014);
      for(const [u,v] of [[2.38,8.94],[18.05,23.4]])
        footRail(b,[s*u,650,-599.27],[s*v,650,-599.27],4,.102,redwood,gild);
      footRail(b,[s*23.5,650,-599.42],[s*23.5,650,s<0?-619.57:-626],9,.113,redwood,gild);
      if(s<0)footRail(b,[-23.5,650,-624.48],[-23.5,650,-628.12],2,.113,redwood,gild);
    }
    b.brick(0,658.14,-607.51,10,2.4,.62,timber);
    b.brick(0,659.8,-617.9,43,1.2,21.8,shadow);
    solid(0,659.19,-617.9,43,1.19,21.8);
    solid(0,664,-620,24,12.5,13);
    roofFloor(0,660.4,-619.6,51,26,5.7);
    roofFloor(0,678.55,-620,32.745,18.27,4.34);
    // Two shorter corner bays leave a full-height launch aisle in the middle.
    for(const s of twin) {
      b.brick(13*s,658.29,-604,18,.45,.71,jade);
      b.brick(13*s,658.04,-604,18,.088,.75,gild);
      b.brick(13*s,659.8,-605.68,18,1.2,8.45,shadow);
      solid(13*s,659.19,-605.68,18,1.19,8.45);
      roof(b,13.5*s,660.5,-605.91,19.4,12.1,3.87,1,true);
      roofFloor(13.5*s,660.5,-605.91,19.4,12.1,3.87);
    }
    // Span of interlocked bracket crowns under the first roof.
    for(let i=-20;i<=20;i++){
      const off=abs(i)<4?-6.94:0;
      b.brick(i,659.36,-603+off,.22,.28,4.41,redwood);
      b.brick(i,659.61,-602.67+off,.29,.24,4.66,timber);
      b.brick(i,659.66,-600.32+off,.2,.14,.04,gild);
    }
    roof(b,0,660.4,-619.6,51,26,5.7,2,true);
    palace(b,p,0,663.5,-620,37,21,7,2);
    // The suspended bell silhouettes against the right side of the gate.
    for(const {x,y,z,scale} of bookBells){
      const top=y+3.245*scale;
      b.post(x,top-.25,z,.053*scale,659.4-top+.25,metal,8);
      b.turn(x,659.06,z,[[0,.12],[.094,.23],[.18,.29]],8,metal);
      b.post(x,y-.48*scale,z,.033*scale,.57*scale,gild,8);
      b.turn(x,y-.38*scale,z,[[0,.076*scale],[.097*scale,.091*scale],[.14*scale,.051*scale]],10,gild);
      b.turn(x,y-.92*scale,z,[[0,.114*scale],[.082*scale,.117*scale],[.43*scale,.054*scale],[.61*scale,.059*scale]],12,0x932417);
    }
    const x=-3.45,z=-605.24;
    b.brick(x,650.61,z,1.32,.107,2.5,redwood);
    b.brick(x,650.526,z,1.29,.04,2.46,gild);
    for(const s of twin)for(const t of twin) b.brick(x+s*.51,650.24,z+t*1.07,.105,.51,.107,timber);
    b.brick(x,650.67,z,.69,.014,1.29,ivory);
    for(const s of twin) b.bar([x-.397,650.724,z+s*.67],[x+.397,650.724,z+s*.67],.106,.104,metal);
    b.turn(x+.18,650.67,z-.91,[[.01,.046],[.067,.08],[.12,.098],[.12,.081],[.066,.051],[.06,0]],14,ivory);
  });
}
// Chased bronze and carved cinnabar. All axes are in the gate's local
// front plane. The same dies are used at the portals over the falls.
function bosses(b,x,y,z,r,out=-1,tone=0xc99658,n=9,depth=1){
  const mark=b.indices.length;
  b.grid(n,2,(u,v,i,j)=>{
    const a=u*2*PI,R=[1,.83,.002][j]*r;
    b.point([x+R*cos(a),y+R*sin(a),z+out*r*depth*[0,.55,.94][j]],tone,[.32,1,.98][j],u,v,7);
  });
  b.ranges.push(mark,b.indices.length,4*r*r);
}
function circlet(b,x,y,z,R,t,colour,out=-1,n=38,flute=0){
  const mark=b.indices.length;
  b.grid(n,7,(u,v)=>{
    const a=u*2*PI,h=v*2*PI,r=R+t*cos(h)+flute*cos(a*8);
    b.point([x+r*cos(a),y+r*sin(a),z+out*t*sin(h)],colour,.72+.22*sin(a)+.27*sin(h),u,v,7);
  });
  b.ranges.push(mark,b.indices.length,4*R*R);
}
function chase(b,xyz,width,col,k=8,segments=13,taper=true){
  const mark=b.indices.length;
  const curve=new THREE.CatmullRomCurve3(xyz.map(p=>new THREE.Vector3(...p)));
  const {normals,binormals}=curve.computeFrenetFrames(segments,false);
  const path=curve.getSpacedPoints(segments);
  b.grid(5,segments,(u,v,i,j)=>{
    const a=u*2*PI,r=width*(taper?(1-.92*v*v):1);
    const pt=path[j].clone().addScaledVector(normals[j],r*cos(a)).addScaledVector(binormals[j],r*sin(a));
    b.point(pt.toArray(),col,.84+.21*sin(a),u,v,k);
  });
  b.ranges.push(mark,b.indices.length,width*curve.getLength());
}

// The lion's brows, ears and nose are independently raised above the door.
// An actual open ring hangs through the muzzle, casting a narrow dark crescent.
function lionMask(b,x,y,z,r=1,out=-1,full=true){
  const pt=(a,h,d)=>[x+r*a,y+r*h,z+out*d*r];
  const amber=0xd09c56,body=0x935f31,dark=0x65371d,chine=0xdbad64;
  const head=(a,h,d,w,c,n)=>bosses(b,...pt(a,h,d),w*r,out,c,n);
  const arc=(a,h,d,R,t,c,n,f=0)=>circlet(b,...pt(a,h,d),R*r,t*r,c,out,n,f*r);
  const spline=(path,w,c,n=10)=>chase(b,path.map(a=>pt(...a)),r*w,c,7,n);
  bosses(b,...pt(0,0,0),5.66*r,out,dark,24,.32);
  bosses(b,...pt(0,0,.78),4.23*r,out,body,22,.85);
  arc(0,0,.31,5.31,.36,body,44,.19);
  arc(0,0,.5,4.84,.131,amber,36,.16);
  for(let k=0;k<16;k++){
    const a=k*PI/8;
    head(5.47*cos(a),5.47*sin(a),.15,.47,k%2?amber:body,7);
  }
  for(const s of twin){
    // Paired pointed ears and swept brows.
    const mirror=path=>path.map(([a,h,d])=>[s*a,h,d]);
    const plate=[[.2,1.38,4.94],[2.9,1.5,3.19],[4.92,4.44,.49],[2.38,3.76,1.77]];
    b.quad(...mirror(plate).map(p=>pt(...p)),body,.5,1,7);
    spline(mirror([[.12,1.48,5.01],[1.43,2.05,4.19],[3.15,2.45,2.88],[4.93,4.46,.51]]),.55,amber);
    head(s*1.71,.61,3.7,.96,dark,9);
    head(s*1.69,.66,4.33,.46,chine,9);
    head(s*1.76,.61,4.74,.17,dark,6);
    head(s*.99,-1.16,4.13,.94,body,10);
    if(full){
      spline(mirror([[.56,-1.71,4.41],[1.58,-2.35,3.94],[2.69,-1.21,3.33],[4.24,-.27,2.48],[4.23,1.14,2.14]]),.38,amber);
      spline(mirror([[.91,-2.22,4.01],[2.91,-2.44,3.05],[3.14,-3.7,1.92],[2.04,-3.91,1.01],[1.91,-3.38,1.93]]),.32,body);
      spline(mirror([[2.08,.27,3.86],[3.15,.46,3.21],[4.07,1.89,2.18],[3.41,2.22,2.39]]),.25,chine);
      for(let i=0;i<3;i++){
        const f=i*.49;
        spline(mirror([[.18+f,1.88,4.58],[.42+f,2.84,3.41],[.16+f,3.88,2.39],[.37+f,4.85,.84]]),.23,amber,6);
      }
    }
  }
  head(0,.31,4.41,1.09,body,10);
  head(0,-1.08,4.93,.86,amber,9);
  arc(0,-2.31,4.79,.84,.37,body,18);
  arc(0,-6.01,5.03,3.6,.532,amber,40);
  arc(0,-6.01,5.04,3.67,.19,chine,36);
}

function gatePillar(b,x,z,near){
  const stoneGold=0xa07849;
  b.turn(x,642,z,[[.06,2.31,.51],[.29,2.28],[.42,2.08],[.62,2.11],[.72,1.95],[.99,1.88],[1.06,1.98],[1.3,1.73]],20,0xb89e79);
  b.turn(x,643.29,z,[[0,1.88,.69],[.16,1.9],[.46,1.65],[.61,1.62],[.68,1.76]],20,stoneGold);
  for(const h of [644.07,644.43,648.22,691.63,697.12,700.32]){
    b.turn(x,h,z,[[0,1.5,.6],[.16,1.61],[.34,1.52]],16,h===648.22?stoneGold:gild);
  }
  // Sections of low-relief coiling scale work. Shadowed flanks, half-gilt rim.
  const on=(a,h,r)=>[x+r*cos(a),h,z+r*sin(a)];
  const low=644.64,high=697.19,twist=(u,t)=>u*PI*4.18+t;
  for(const lead of [0,PI]) {
    b.grid(5,52,(u,v)=>{
      const a=twist(v,lead)+.56*(u-.5),r=1.49+.138*sin(PI*u);
      b.point(on(a,mix(low,high,v),r),0x9b4023,.52+.46*u,u,v,8);
    });
    for(const f of [-.31,.27]){
      b.grid(1,52,(u,v)=>{
        const a=twist(v,lead)+f+.047*u;
        b.point(on(a,mix(low,high,v),1.522),0xc58644,.83,u,v,7);
      });
    }
    if(near)for(let i=0;i<20;i++){
      const v=(i+.5)/20,a=twist(v,lead),y=mix(low,high,v);
      const knot=[on(a,y,1.67),on(a-.58,y+.16,1.63),on(a-.95,y+.74,1.58),on(a-.71,y+1.11,1.54),on(a-.48,y+.86,1.51)];
      chase(b,knot,.129,i%2?0xcd8f48:0xa44727,8,6);
    }
  }
  for(const s of twin){
    b.bar([x,696.5,z],[x+4.23*s,701.81,z],.91,1.4,redwood);
    b.bar([x,697.31,z],[x,702.21,z+s*3.4],1.23,.94,redwood);
    b.brick(x+s*3.88,701.8,z,2,.77,1.8,jade);
    b.brick(x+s*3.88,701.28,z,1.32,.26,1.92,gild);
  }
}
function cloudPanel(b,x,y,z,out,r,c,n=12){
  const left=[[-4.92,-.81],[-2.34,-.37],[-1.97,.28],[-.95,.31],[-.03,1.26],[1.02,.63],[.57,.18]];
  const right=[[-2.41,-.61],[.31,-.43],[1.95,.42],[2.67,-.09],[3.66,-.14],[4.75,.65]];
  for(const [j,points] of [left,right].entries()){
    chase(b,points.map(([dx,dy])=>[x+dx*r,y+dy*r,z+out*.06*r]),r*(j?.15:.21),c,8,n);
  }
}
function gateLeaf(b,s,out){
  const x=s*23,front=out<0,wall=front?-470.15:-458.88;
  const panel=wall+out*1.14,face=panel+out*.48;
  b.brick(x,674.84,wall+out*.48,25.3,61.84,1.34,0x832816,.51,6);
  b.brick(x,675.13,panel+out*.087,23.22,58.87,.19,0x933021,.72,6);
  // The timber leaf turns back against the wall. A dark hinge strip and
  // pairs of bronze straps establish the thickness at grazing angles.
  for(const k of twin){
    const X=x+11.98*k;
    b.brick(X,674.95,panel+out*.24,1.17,61.43,.52,0x72201b);
    b.brick(x+11.27*k,674.86,face,.115,59.92,.22,0xbc6e36);
    b.brick(x+12.54*k,674.86,panel,.18,61.68,.25,metal);
    for(let j=0;j<5;j++){
      const y=647.36+13.57*j;
      b.brick(X,y,face,.74,1.88,.26,metal);
      bosses(b,X,y,face+out*.16,.32,out,gild);
    }
  }
  for(const [y,w,col] of [[644.63,1.55,0x62251b],[665.53,1.05,0x75241a],[705.3,1.05,0x6e2017]]){
    b.brick(x,y,panel+out*.19,25.36,w,.71,col);
    b.brick(x,y+w*.42,face+out*.083,25.28,.077,.2,gild);
  }
  // Seven and nine rows describe the nail grid. The central studs are
  // omitted where the cast bronze mask overlaps them.
  for(let j=0;j<9;j++)for(let i=-3;i<=3;i++){
    const dx=i*3.28,y=667.74+j*4.27;
    if(hypot(dx,y-687.75)<9.24||hypot(dx,y-678.52)<6.48)continue;
    bosses(b,x+dx,y,panel+out*.19,.572,out,0xc2803f,8);
  }
  lionMask(b,x,687.75,panel+out*.23,1.54,out,front);
  for(const k of twin){
    cloudPanel(b,x+5.19*k,703.49,face,out,.92,0xc2572b,9);
    cloudPanel(b,x+5.19*k,664.59,face,out,.92,0xbb552e,9);
  }
  // Framed stone recess for the two individual carved Tripo sculptures.
  b.brick(x,654.11,panel+out*.24,20.64,20.3,.51,0x4e281e);
  for(const k of twin){
    b.brick(x+9.46*k,654.16,face+out*.26,.92,20.76,.86,0x7e3723);
    b.brick(x+9.05*k,654.16,face+out*.71,.14,20.48,.084,gild);
  }
  b.brick(x,664.44,face+out*.21,20.95,.56,1.64,0x956033);
  b.brick(x,664.8,face+out*.22,21.38,.16,1.71,gild);
  if(!front){
    for(let j=0;j<4;j++)for(let k=-2;k<=2;k++){
      bosses(b,x+k*3.26,647.08+j*4.77,face+out*.16,.52,out,0xa97c45,7);
    }
    cloudPanel(b,x,653.95,face+out*.24,out,1.87,0xc2884d);
  }
}
function palaceCornice(b,p,s){
  // Tenoned pairs of diagonal arms, bearing blocks and longitudinal purlins.
  for(const [y,w,z,step] of [[715.59,84.66,10.13,9.41],[725.41,74.93,8.82,8.33]]){
    const Z=-464.5+s*z;
    for(let i=0;i<=9;i++){
      const x=(i-4.5)*step;
      b.brick(x,y+.43,Z,1.04,1.31,1.94,0x882b21);
      b.brick(x,y+1.34,Z+s*.18,2.28,.62,1.91,0x3e514b);
      for(const t of twin){
        b.brick(x+t*.94,y+1.65,Z+s*.28,.61,.51,1.3,gild);
        b.bar([x+t*.33,y+.42,Z],[x+t*2.33,y+1.99,Z+s*.67],.56,.61,redwood);
      }
      b.brick(x,y+2.09,Z+s*.35,5.36,.57,1.43,0x81311c);
      b.brick(x,y+2.48,Z+s*.48,3.22,.29,1.71,0xd29642);
      if(i<9){
        const X=x+step/2;
        for(let k=-2;k<=2;k++)b.brick(X+k*1.08,y-.75,Z-s*.79,.13,3.12,.25,redwood);
        b.brick(X,y-.05,Z-s*.71,6.02,.12,.25,redwood);
        b.brick(X,y-.77,Z-s*.71,6.02,.08,.25,gild);
      }
    }
    b.brick(0,y+2.69,Z+s*.4,w+3,.39,1.21,0x613224);
    b.brick(0,y+2.91,Z+s*.6,w+4,.15,1.12,gild);
  }
}
function gateCraft(b,p){
  for(const s of twin){
    gateLeaf(b,s,-1);
    // The river face has no bronze furniture. From below one unbroken
    // vertical plane reads through the mist behind the sluices.
    b.brick(s*38.58,675.08,-457.74,58.7,65.96,2.74,0xaa3a24,.94,14);
    for(const [z,near] of [[-473.5,true],[-456.4,false]])gatePillar(b,s*8.15,z,near);
    palaceCornice(b,p,s);
    // The upturned hip sweeps beyond its timber support. Broad cast-metal
    // caps catch the sun and carry a silk tail at each end of the parapet.
    const hipRanges=b.ranges.length;
    for(const [w,y,z,span,rise] of [[55.1,720.03,-476.63,8.25,5.25],[43.67,729.45,-475.16,10.68,5.81]]){
      const point=t=>[s*(w+span*t),y+rise*(.29*t+.71*t*t),z-2.33*(.53*t+.47*t*t)];
      // The high-detail roof has a shorter front slope than its far proxy.
      // Carry the corner rafter back under the tiles and fan out the timber
      // soffit to meet it. Never cull individual rafters from this assembly.
      const under=t=>[s*(w-4.25+(span+4.25)*t),y-.65+rise*t*t,z+5.1-7.43*t];
      b.grid(6,3,(u,v)=>b.point(add(point(u),sub(under(u),point(u)),v),0x533424,.93-.49*v,u,v,9));
      for(let j=0;j<3;j++)b.bar(under(j/3),under((j+1)/3),.89-.17*j,.62-.1*j,redwood);
      for(let j=0;j<4;j++){
        const a=point(j/4),c=point((j+1)/4);
        b.bar(a,c,1.29-.21*j,1.28-.24*j,0x543329);
        b.bar(add(a,[0,.5-.1*j,-.08]),add(c,[0,.4-.1*j,-.08]),.55,.33,gild);
      }
      const tip=point(1);
      b.bar(tip,add(tip,[-s*.76,.94,-.06]),.39,.42,gold);
    }
    b.ranges.length=hipRanges;
    const lx=61.82*s;
    b.bar([lx,723.61,-478.42],[lx,716.13,-478.1],.19,.19,gild);
    b.turn(lx,715.78,-478.1,[[0,.52],[.66,1.37],[1.23,1.71],[1.45,1.58],[2.12,.69],[3.19,.12]],10,gild);
    b.bar([lx-2.8,715.94,-478.1],[lx+2.8,715.94,-478.1],.32,.28,metal);
    // Step out the podium below the playable deck. Keep the two bridge
    // approaches and the central waterfall channel free of new geometry.
    const wing=48.5*s;
    for(let j=0;j<5;j++){
      const Z=-488.9-j*1.48, width=46.02-j*1.72;
      b.brick(wing,638.89-j*1.43,Z,width,1.53,3.52,j%2?0xbba588:0x98856c,.46,2);
      b.brick(wing,639.57-j*1.43,Z-.17,width+.43,.26,3.61,j===4?gild:0xd2ba94,.53);
    }
    b.brick(wing,628.31,-488.83,38.8,8.21,14.6,0x653426,.59,3);
    b.brick(wing,624.59,-489.17,41.9,1.26,15.2,0x987251,.48);
    const x=s*52;
    // The end panels keep an unbroken field of vermilion below the eaves.
    for(const out of twin){
      const z=out<0?-470.21:-458.86;
      b.brick(s*66.16,675.4,z,2.63,66.4,1.6,0x8e3722,.6,3);
      b.brick(s*64.71,675.3,z+out*.59,.32,65.6,.64,0x773121);
      b.brick(s*37.33,675.35,z,.88,66.7,.5,0x963722);
      b.brick(x,706.79,z,30.92,1.5,.82,0x8a3820);
      b.brick(x,705.36,z,30.78,.41,.53,0x9e3922);
      b.brick(x,646.1,z,31.35,3.88,1.07,0x8b3925);
      b.brick(x,648.02,z,31.34,.24,1.71,0xb67a49);
      for(const k of twin){
        cloudPanel(b,x+6.7*k,703.09,z+out*.14,out,1.35,0xad4e30);
        cloudPanel(b,x+6.7*k,650.36,z+out*.14,out,1.35,0xb95736);
      }
    }
    for(const k of twin){
      const X=s*(43+13*k);
      b.post(X,710.49,-470.78,.31,2.18,lacquer);
      lantern(b,p,X,712.58,-470.78,.51,true);
    }
    // A double-return bracket above the door head carries the eave.
    const z=-474.68;
    for(let j=0;j<3;j++){
      b.brick(8.15*s,700.61+j*.92,z,2.72+j*2.62,.91,1.42,j===1?jade:redwood);
      b.brick(8.15*s,701+j*.92,z,.83,.62,3.66+j*.69,gild);
      for(const l of twin)b.brick(8.15*s+l*(1.07+j*1.14),701.05+j*.92,z,.88,.86,2.54,0x81331f);
    }
    cloudPanel(b,s*4.54,704.92,-471.56,-1,.94,gild);
    for(let i=0;i<18;i++){
      const dx=s*(1.73+3.66*i);
      b.brick(dx,708.21,-470.88,1.06,1.12,1.9,redwood);
      b.brick(dx,708.28,-471.86,.68,.69,.19,0xb69262);
    }
  }
  // Slim crescent seal, no written text.
  b.brick(0,705.62,-471.61,4.13,4.21,.57,jade);
  circlet(b,0,705.72,-472,1.65,.14,gold,-1,30);
  bosses(b,0,705.72,-472,.68,-1,gild,14);
}

// Four broad silk lengths with split tails. Their leading edges stay tied
// to the eaves, and they are excluded from rigid-body collision tests.
function courtPennants(group,facade){
  const b=new Loom();
  for(const s of twin)for(const trail of [false,true]){
    const L=trail?36.3:49.27;
    b.grid(6,19,(u,v)=>{
      const q=u*2-1,angle=v*8.1+s*.73+(trail?.51:0);
      const width=trail?.83:2.02;
      const X=61.82*s+(trail?1.62*s:0)+q*width+v*v*(4.85+3.32*s)+(trail?3.62*s:1.86)*v*sin(angle);
      const Y=715.92-L*v+v**8*(6.3*(1-abs(q))+.93*q);
      const Z=-478.1+(trail?.82:-.23)+v*(2.4*sin(angle)+.65*q)+.39*cos(5*u+2*v);
      b.point([X,Y,Z],trail?0xedbe76:0x9f3026,.83+.17*cos(3*u+4*v),u,v,12);
    });
  }
  const silk=b.mesh(facade,'抱月门 / 云旗');
  group.add(silk);silk.castShadow=false;
  const g=silk.geometry,p=g.attributes.position,base=p.array.slice(),uv=g.attributes.aSurface;
  return (s,viewer)=>{
    silk.visible=abs(viewer.z+478)+abs(viewer.x)+abs(viewer.y-685)<610;
    if(!silk.visible)return;
    const wind=.38+.86*(s.wind||.14);
    for(let i=0;i<p.count;i++){
      const v=uv.getY(i),phase=(s.t||0)*1.68-v*9.46+base[i*3]*.091;
      p.setX(i,base[i*3]+wind*v*v*(2.21*sin(phase)+.64*cos(phase*1.64)));
      p.setZ(i,base[3*i+2]+wind*v*(1.41*sin(phase*.88)+.32*cos(phase*2.41)));
    }
    p.needsUpdate=true;g.computeVertexNormals();
  };
}

function buildGate({block,solid,deck,ramp,roofFloor}) {
  block('抱月门 / 镇天',(b,p)=>{
    deck(b,0,642,-471.5,144,33,11,0xb9a791,2);
    b.brick(0,628,-471,137,7.2,28,0x796151);
    for(const s of twin) {
      const x=s*38.5;
      b.brick(x,675.5,-464.35,59,67,10.7,0xa7412a,.63,3);
      // A single raking cut of sunlight, with a warm edge at the jamb.
      const l=x-29.5,r=x+29.5;
      b.grid(53,43,(u,v)=>{
        const X=mix(l,r,1-u),Y=mix(642,709,v);
        const t=THREE.MathUtils.smoothstep(Y+X*.423,678.8,681.6);
        const ao=min(1,.58+v*7,1.22-v**14*.7);
        b.point([X,Y,-470.045],0xb64a30,ao*(1.02-.34*t),X,Y,3);
      });
      b.brick(x,642.83,-464.5,59.52,1.65,11.76,0x704538,.66,2);
      b.brick(x,708.91,-464.5,59.4,1.1,11.65,metal);
      b.brick(x,709.34,-464.5,59.84,.37,12,gold);
      b.brick(s*9.21,675.1,-464.5,.59,66.13,12.18,0x6f2717);
      for(const side of twin)b.brick(s*9.21,675.1,-464.5+side*6.11,.17,66.13,.16,metal);
      b.brick(s*8.87,675.1,-470,.14,66,.28,gold);
      b.brick(s*9.16,675.1,-464.45,.4,66,10.2,timber);
      doorInlay(b,s);
      solid(s*8.866,643.82,-462.7,.45,6.18,7.42);
      for(const z of [-473.5,-456.4]) {
        pillar(b,s*8.15,642,z,60,1.48,2);
        solid(s*8.15,642,z,2.65,61,2.65);
      }
      solid(x,642,-464.5,59,67,11);
      solid(s*23,644,-464.72,25.32,61.7,15.11);
      bell(b,s*5.1,696.2,-473.8,2.57);
      b.brick(s*23,643.01,-473.41,20.15,2,7.29,0x967051);
      b.brick(s*23,643.91,-473.42,20.39,.2,7.68,gild);
      solid(s*23,642,-473.32,20.14,2.02,7.24);
      footRail(b,[s*8,642,-455.52],[s*71.4,642,-455.52],19,.143,stone,metal);
      footRail(b,[s*18,642,-487.44],[s*71.4,642,-487.44],18,.127,stone,metal);
    }
    b.brick(0,706.32,-464.5,19.4,5.65,11.2,0x912f1c);
    b.brick(0,703.72,-464.5,21,.38,12.5,gild);
    b.brick(0,702.98,-464.5,22.2,1.3,21.36,jade);
    b.brick(0,709.7,-464.5,138,1.07,13.65,0x684131);
    b.brick(0,710.32,-464.5,138.87,.35,14,gild);
    solid(0,702.18,-464.5,21,8.26,20);
    b.brick(0,707.98,-464.42,135.37,.25,14.4,0x46281d);
    b.brick(0,710.45,-464.44,137.40,.31,15.37,0x633b28);
    palace(b,p,0,710.53,-464.5,115.7,25.62,8.53,2,true,1,true);
    solid(0,710.49,-464.5,71,18.13,17);
    ramp(-69,69,-471.5,-457.5,710.49,710.49);
    roofFloor(0,719.06,-464.5,115.7,25.62,3.93);
    roofFloor(0,728.87,-464.5,102.4,22.29,5.29);
    gateCraft(b,p);
    // Long open bridge offset from the direct flight path.
    ramp(10,17,-599,-488,650,642);
    b.bar([13.5,649.54,-599],[13.5,641.54,-488],7,.92,stone);
    for(const x of [10.12,16.88])footRail(b,[x,650,-599],[x,642,-488],29,.134,stone,metal);
    for(let i=0;i<=4;i++){
      const z=-598+i*27.3,y=650-(z+599)*8/111;
      b.brick(13.5,y-53.9,z,3.74,105.8,4.3,0x998773,.34,2);
      // Each brace lands in a continuous stringer below the sloped deck.
      for(const x of [11.2,15.8]){
        for(const s of twin)if(i+s>=0&&i+s<=4){
          const dz=s*10.7;
          b.bar([x,y-10.31,z],[x,y-1.03-dz*8/111,z+dz],1.24,1.18,0x9a7859);
          b.bar([x,y-8.8,z],[x,y-.99-dz*4/111,z+dz*.5],.91,.73,0x77523e);
        }
        if(!i)b.bar([x,648.72,-599],[x,640.72,-488],1.57,1.12,0x86634c);
      }
      for(const [dy,H,w,d] of [[1.74,1.9,7.3,5.7],[3.29,1.2,6.41,5.3],[10.38,1.31,6.31,4.5]]){
        b.brick(13.5,y-dy,z,w,H,d,0x825c3d);
        b.brick(13.5,y-dy-.5*H,z,w+.17,.26,d+.15,0xb29267);
      }
    }
  });
}
function stall(b,p,x,y,z,w,s){
  for(const i of twin)for(const j of twin){
    const end=y+3.46-.21*j*s;
    b.post(x+i*w*.5,y,z+j*1.18,.065,end-y+.15,timber);
    b.post(x+i*w*.5,end-.05,z+j*1.18,.078,.087,gild,6);
  }
  b.brick(x,y+.91,z,w,.092,1.64,0x8a5536);
  b.brick(x,y+.45,z,w*.93,.86,1.48,timber);
  b.brick(x,y+.46,z+s*.75,w*.81,.68,.027,redwood);
  const tone=[0xbc7745,0x797954,0xb44324,0xd2a967][Math.abs(floor(x/6))%4];
  const canopy=(u,v)=>[x+w*(u-.5),y+3.68-.42*sin(u*PI)-.42*v-.21*sin(v*PI)+.04*cos(u*PI*12),z+(v-.5)*2.68*s];
  b.grid(16,6,(u,v)=>b.point(canopy(u,v),tone,.71+.21*cos(u*PI*12)));
  b.grid(24,2,(u,v)=>{
    const a=canopy(u,1);
    a[1]-=v*(.18+.089*abs(sin(u*PI*8)));
    b.point(a,v===1?0xd29448:tone,.79+.16*cos(u*PI*12));
  });
  for(let i=0;i<4;i++) {
    b.turn(x+(.34-i*.21)*w,y+.95,z,[[0,.17],[.26,.29],[.31,.18],[.33,.01]],8,i%2?ivory:metal);
  }
  if(y>600){
    // A brass front rail, a shortened stack of thread-bound volumes and
    // unequal rows of porcelain jars on each covered stall.
    const side=x%4?1:-1;
    b.brick(x,y+.816,z+s*.787,w*.91,.031,.047,gild);
    b.brick(x,y+.14,z+s*.787,w*.91,.051,.047,metal);
    for(let k=-2;k<=2;k++){
      b.brick(x+k*w*.21,y+.472,z+s*.788,.071,.672,.038,0x8a3c29);
      bosses(b,x+k*w*.21,y+.61,z+s*.807,.04,s,metal,6);
    }
    for(let i=0;i<5;i++){
      const xx=x+w*(.37-i*.134)*side,h=.19+.11*(1+sin(i*3.61+x));
      b.turn(xx,y+.96,z+.51*s,[[0,.091,.36],[h*.43,.145],[h*.78,.103],[h*.93,.064],[h,.093]],8,[0xa4673d,0x668476,0x918877][i%3]);
      b.turn(xx,y+.96+h,z+.51*s,[[0,.094],[h*.16,.06],[h*.21,.001]],7,i%2?metal:0x553527);
    }
    for(let i=0;i<4;i++) {
      const xx=x-.303*w*side+i*.018;
      b.brick(xx,y+.986+i*.062,z+s*.49,.59,.051,.35,i%2?0x81442c:0x314445);
      b.brick(xx,y+.99+i*.062,z+s*.66,.55,.037,.016,0xe0c192);
    }
    b.bar([x-.37*w,y+2.43,z+s*1.33],canopy(.13,1),.021,.022,metal);
  }
  lantern(b,p,x-.37*w,y+2.17,z+s*1.33,.24,true);
}
// The model-space contact patches are measured after yaw rotation.
// The coiled serpent bears on both its front turn and the end of the tail.
const guardianPlinths=[
  {id:'B01',base:[-113,544.68,-404],x:-126,y:546,z:-405,w:64,d:105},
  {id:'B02',base:[129,548.69,-397],x:116,y:549,z:-397,w:72,d:54}
];
function guardians({block,deck,solid}) {
  block('双瀑 / 镇川石座',(b,p)=>{
    for(const {x,y,z,w,d} of guardianPlinths){
      deck(b,x,y,z,w,d,3.6,0x817969,2);
      // The tail swings ±1.5m when the serpent breathes. This raised stone
      // keeps the far coil in contact across the entire animation.
      if(x<0)b.turn(x-19,y,z-36,[[0,13,.57],[.73,12.47],[1.43,10.12],[1.53,.002]],13,0x81796d);
      for(const [off,H,ext,c] of [[3.63,1.23,.63,0x645141],[4.87,1.6,-.44,0x9b7c54],[6.52,4.4,-1.3,0x4e4d41],[10.98,1.47,-.37,0x897859],[12.43,3.4,-1.8,0x5b564a]]){
        b.brick(x,y-off-H/2,z,w+ext,H,d+ext,c,.5,off===6.52?2:0);
      }
      // An immense limestone buttress carries the relief down behind the
      // lower cloud layer, instead of leaving a plinth suspended in space.
      const layers=[[0,1.13],[.27,.83],[.64,.75],[.71,.81],[.93,.86],[1,.94]];
      b.grid(24,5,(u,v,i,j)=>{
        const a=u*PI*2,[t,span]=layers[j];
        const fx=k=>Math.sign(k)*Math.pow(abs(k),.57)*.5;
        const r=span*(.94+.098*cos(8*a+t*.87)+.043*sin(11*a+.32));
        const cur=[x+w*r*fx(cos(a)),mix(-3,y-15,t),z+d*r*fx(sin(a))];
        b.point(cur,0x655d54,.53+.31*v+.13*cos(8*a),u*w*3,v*y,3);
      });
      for(const s of twin){
        const X=x+s*(w*.5-.84),Z=z+s*(d*.5-.75);
        b.brick(X,y-8.35,z,1.91,6.56,d+.18,0x6b4e32);
        b.brick(x,y-8.35,Z,w,6.56,1.88,0x6b4e32);
        b.brick(X,y-8.2,z,2.17,.42,d+.7,gild);
        b.brick(x,y-8.2,Z,w+.31,.42,2.19,gild);
        for(let j=0;j<9;j++){
          const u=(j-4)/8;
          const corner=j===0||j===8;
          let height=corner?4.21:1.21;
          const xx=x+u*(w-2.18),zz=z+u*(d-2.18);
          b.brick(xx,y+height*.43,Z,.94,height,.92,0x897d68);
          if(!corner)b.brick(X,y+height*.43,zz,.94,height,.92,0x897d68);
          if(corner){
            b.brick(xx,y+4.01,Z,1.8,.43,1.79,gild);
            b.turn(xx,y+4.18,Z,[[0,.76],[.91,.64],[1.34,.046]],8,metal);
          }
          b.brick(X+s*.96,y-9.01,zz,1.6,4.26,2.02,metal);
          if(j%2===0)lantern(b,p,X+s*1.4,y-12.2,zz,1.02,true);
          b.brick(xx,y-9.04,Z+s*.99,2.02,4.33,1.58,0x66412b);
          bosses(b,xx,y-8.26,Z+s*1.83,.69,s,gild,8);
        }
      }
      solid(x,y-220,z,w*.66,216.6,d*.7);
    }
  });
}

function fallsSculpture(b,p) {
  // A deep cleft divides the two water courts. The rock shoulders cut
  // into the outside edges. Keep the lower moonstone niche uncovered.
  for(const s of twin){
    b.grid(8,33,(u,v)=>{
      const X=.78+u*(40.71+5*v),Y=552.54+v*79.85;
      const water=-454.54+53.54*sqrt(max(0,(632.4-Y)/636))-1.53;
      const Z=water+THREE.MathUtils.smoothstep(X,22.5,31.8)*
       (2.62+3.14*sin(PI*v))*(1.-THREE.MathUtils.smoothstep(Y,601.,632.));
      const edge=(.44+.56*min(1,u*7))*(.55+.45*min(1,(1-u)*7));
      b.point([s*X,Y,Z],0xbd4329,edge*(.64+.39*v),X,Y,14);
    });
    b.brick(s*23.42,636.39,-454.95,45.29,11.04,.39,0xbd4329,.98,14);
    b.brick(s*57.68,636.39,-455.34,23.22,11.04,1.16,0x943321,.84,14);
    b.brick(s*34.93,631.23,-454.61,67.34,.43,.39,0x94331d);
    b.brick(s*34.93,641.94,-454.48,67.34,.22,.79,0x69432c);
    b.brick(s*34.93,641.99,-454.06,67.34,.12,.14,gild);
    b.brick(s*.88,636.31,-454.71,.19,11.1,.22,0x542318);
    const x=s*15;
    b.brick(x,634.53,-454.38,8.03,8.08,.83,0x211d1e,.37);
    b.brick(x,631.39,-453.63,8.28,.38,1.31,0x665048);
    for(const u of twin)b.brick(x+u*4.03,634.59,-453.92,.25,8.21,.57,0x84331d);
    b.brick(x,638.54,-453.89,8.28,.22,.52,0x8e3e23);
    // Engaged buttresses and storm-washed cliff bases around the lower altar.
    const X=s*31.02;
    b.brick(X,490,-445.12,8.69,121.33,10.26,0x635d50,.51,2);
    for(const h of [501,549]){
      b.brick(X,h,-444.2,9.31,3.1,11.26,0x42372e);
      b.brick(X,h+1.61,-444.2,9.59,.57,11.64,0xc8a36c);
      b.brick(X,h-2.28,-444.2,9.23,.6,11.43,metal);
      cloudPanel(b,X,h-4.64,-438.93,1,.77,0xb3864e,9);
    }
  }
  const z=-439.08,y=533;
  b.brick(0,y,-445.03,24.9,39.22,9.9,0x534538,.72,3);
  b.brick(0,y,-440.05,22.58,36.94,1.25,0x363936,.76,3);
  for(const h of [-17.2,16.69]){
    b.brick(0,y+h,z,24.91,1.13,1.33,0x755735);
    b.brick(0,y+h+.42,z,24.48,.34,1.72,gild);
    cloudPanel(b,0,y+h*.81,z,1,1.62,0xa88350);
  }
  // Central moon and changing lunar phases on a ring of eight petals.
  for(const [R,t,colour,depth] of [[10.61,.44,metal,0],[9.7,.19,gild,.19],[7.59,.25,0x997248,.31],[6.42,.49,0x4b3323,.39],[5.82,.16,gold,.52]]){
    circlet(b,0,y,z+depth,R,t,colour,1,40);
  }
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    const pt=(r,t,d)=>[r*cos(a+t),y+r*sin(a+t),z+d];
    for(const s of twin)chase(b,[pt(6.43,0,.43),pt(7.62,.158*s,.76),pt(8.73,.142*s,.6),pt(9.58,0,.28)],.18,i%2?0x806343:0xa27b4f,7,6);
    bosses(b,...pt(8.57,0,.19),i%2?.34:.58,1,gild);
  }
  // A disk of moonstone with a gilt crescent, lit by the same sky as the falls.
  b.grid(34,5,(u,v)=>{
    const a=u*2*PI,R=5.61*v;
    b.point([R*cos(a),y+R*sin(a),z+.38+1.21*sqrt(1-v*v)],0x8c9e8e,1.23-.36*v,u,v,3);
  });
  b.grid(31,1,(u,v)=>{
    const a=(u-.5)*PI*1.49-2.46,R=5.31-(.029+sin(u*PI)*1.05)*v;
    b.point([R*cos(a),y+R*sin(a),z+.46+1.23*sqrt(1-(R/5.61)**2)],0xd9b776,1.12,u,v,7);
  });
  // Carved wing brackets and water bells below the viewing shelf.
  for(const s of twin){
    const x=s*6.36;
    b.brick(x,522.81,-396,1.52,.49,10.86,0x695640);
    b.brick(x,522.55,-396,1.7,.19,10.96,0xc49859);
    b.bar([0,517.32,-396],[x,521.98,-396],3,1.41,0x69482e);
    b.bar([0,516.4,-396],[x,521.68,-396],2.1,.38,gild);
    for(let k=0;k<3;k++){
      const Z=-398.79+k*2.75;
      b.brick(x,523.19,Z,.79,.43,.8,0x8f7658);
      b.turn(x,523.39,Z,[[0,.37],[.12,.35],[.22,.26],[.66,.22],[.74,.4],[.84,.42]],8,0x62452a);
      lantern(b,p,x,524.56,Z,.34,k===1,true);
      b.turn(x,525.03,Z,[[0,.53],[.18,.37],[.48,.12],[.5,.001]],8,gild);
    }
    b.brick(x,523.58,-396,.11,.11,5.88,gild);
    // Narrow inlays on the floor, leaving the centre free for a rider.
    for(const k of twin)b.brick(4.87*s+k*.082,523.008,-396,.038,.011,8.76,gild);
  }
  b.brick(0,520.51,-396,6.21,2.17,4.67,redwood);
  b.brick(0,519.16,-396,3.88,1.17,4,gild);
  bell(b,0,513.11,-396,2.66);
}

function buildStreet({block,solid,deck,ramp}) {
  block('悬街 / 风市',(b,p)=>{
    deck(b,87,617,-499.5,38,27,1.66,timber,4);
    for(const x of [69,75,81,87,93,99,105]){
      b.brick(x,614.92,-499.1,.95,1.47,27.85,redwood);
      b.bar([x,614.55,-486.4],[x,589,-510],1.06,1.17,timber);
      b.brick(x,547,-510,1.72,136,1.66,0x602e22);
    }
    for(const x of [74,80,86,92]){
      stall(b,p,x,617,-501,5.41,1);
      solid(x,617,-501,5.25,1.03,1.6);
    }
    palace(b,p,99,617,-502.35,13,13,5.1,4);
    solid(99,617,-502.35,9,24.68,9);
    for(const x of [76,87,98]){
      b.post(x,565,-485.63,.071,54.3,0x715136);
      for(let j=0;j<6;j++) lantern(b,p,x,613-6*j,-485.65,.42,true);
      b.brick(x,618.2,-486.48,.2,.23,2.85,redwood);
    }
    footRail(b,[69,617,-486.2],[105,617,-486.2],14,.11,timber,gild);
    // Side stairs join moon court at a lower landing beside the falls.
    const n=80;
    for(let i=0;i<n;i++){
      const u=i/n;
      b.brick(72.14,641.72-u*25,-484-i*.359,5,.66,.384,stone);
    }
    ramp(69.64,74.64,-512.7,-484,617,642);
    b.bar([72.14,615.8,-512.7],[72.14,640.8,-484],5.7,.94,0x91745a);
  });
  block('千灯阶 / 飞虹',(b,p)=>{
    deck(b,-87,566,-423,23,17,2.6,0xbca486,2);
    b.brick(-87,564.29,-423,21.63,1.18,16.18,0x75523d);
    b.brick(-87,571,-431.36,20,10,1.29,lacquer,.66,3);
    b.brick(-87,568.45,-430.62,12,.92,.9,gild);
    roof(b,-87,575.97,-431.31,22.4,5.3,2.97,1,true);
    solid(-87,566,-431.36,20,10,1.29);
    // Footpath falls down the flank in flights of limestone.
    for(const [l,r,z0,z1,y0,y1] of [[-79,-70,-480,-423,642,566],[-92,-82,-414.5,-302,566,481],[-92,-82,-302,-186,481,391]]){
      const x=(l+r)*.5, w=r-l, n=ceil((y0-y1)/.36);
      ramp(l,r,z0,z1,y0,y1);
      b.bar([x,y0-3.04,z0],[x,y1-3.04,z1],w-.21,3.51,0x967c61);
      for(const s of twin){
        const xx=x+s*(w/2-.1);
        footRail(b,[xx,y0,z0],[xx,y1,z1],ceil((z1-z0)/4),.185,stone,gild,0);
        for(let j=0;j<=10;j++){
          const z=mix(z0,z1,j/10),y=mix(y0,y1,j/10);
          b.post(xx,y+1.5,z,.09,1.64,metal);
          lantern(b,p,xx,y+2.47,z,.365,j%2===1);
        }
      }
      for(let j=0;j<n;j++){
        const z=mix(z0,z1,(j+.5)/n),y=mix(y0,y1,j/n);
        b.brick(x,y-1,z,w,2,(z1-z0)/n+.012,stone);
      }
      for(let j=1;j<=4;j++){
        const z=mix(z0,z1,j/5),y=mix(y0,y1,j/5);
        for(const s of twin)pillar(b,x+s*(w/2+.34),y-2.5,z,10.34,.52);
        roof(b,x,y+8.88,z,w+7,9,2.48,1,true);
        b.brick(x,y-65,z,6.81,126,6.5,0x8f765b,.45);
      }
    }
    b.brick(-87,482.29,-423,14.28,164,12,0x897563,.45,2);
    // Short rope walk. The ceremonial gallery reaches the first flight
    // at walking height. Sample the same sag for the mesh, ropes and floor.
    const steps=36,x1=-122.4,x2=-81.16,z0=-446.12;
    const span=t=>mix(x1+3.266,x2-3.266,t),level=t=>596.83-.89*sin(t*PI)**2;
    for(const side of twin){
      const u=side>0?1:0,x=u?x2:x1
      deck(b,x,level(u),z0,6.64,5.7,1.61,0x927863,2);
      b.brick(x,level(u)-2.24,z0,5.77,1.74,5.43,0x64503b);
      // The west pier bears on the guardian dais and the other is
      // keyed back into the limestone buttress behind the staircase.
      const foot=u?443:545.93,cap=level(u)-2.65;
      b.brick(x,(cap+foot)*.5,z0,4.28,cap-foot,3.38,0x615246,.53,2);
      if(u)b.bar([x,557,z0],[x,509,z0-27],3.91,4.08,0x625547);
      else b.brick(x,546.57,z0,6.17,1.23,5.58,0x746453,.72,2);
    }
    for(let i=0;i<steps;i++){
      const t=i/steps,u=(i+1)/steps,x=span(t),xx=span(u),y=level(t),yy=level(u)
      b.bar([x,y-.17,z0],[xx,yy-.17,z0],3.4,.33,0xad774a)
      for(let j=1;j<5;j++)b.brick(mix(x,xx,j/5),mix(y,yy,j/5)-.038,z0,.227,.075,3.49,0xac7b53)
      ramp(x,xx,z0-1.67,z0+1.67,y,yy,true);
      for(const side of twin){
        const z=z0+1.67*side
        b.post(x,y,z,.071,1.42,metal,6)
        for(const h of [-.24,.62,1.29])b.bar([x,y+h,z],[xx,yy+h,z],.11,.094,h<1?redwood:0xbc8c4d)
      }
    }
    fallsSculpture(b,p);
    deck(b,0,523,-396,14,9,1,stone,2);
    for(const s of twin){
      const x=s*6.35;
      b.bar([x,522,-396],[x,632,-456],.14,.14,metal);
      // Each side chain lands on a cast-iron wall corbel.
      b.bar([x,522,-392],[s*39.1,631,-451],.11,.13,metal);
      b.brick(s*39.1,631.11,-453.1,2.22,.96,5.24,metal);
      b.brick(s*39.1,631.66,-451.01,2.51,.34,1.97,gild);
      b.brick(x,522,-396,.62,.61,10.74,timber);
      lantern(b,p,x,520.97,-390.77,.48,true);
    }
  });
}

function buildFalls(group){
  const flow={value:0},gust={value:.2};
  const sheet=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xf2f5fa,side:THREE.DoubleSide});
  sheet.forceSinglePass=true;
  sheet.onBeforeCompile=(s)=>{
    s.uniforms.uFallClock=flow;s.uniforms.uFallWind=gust;
    s.uniforms.fallMap={value:finishes()};
    s.vertexShader='varying vec2 vFall;uniform float uFallClock,uFallWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFall=uv;
      float curl=sin(position.x*.86+uFallClock*1.31+uv.y*8.);
      transformed.x+=uv.y*(1.7+.81*curl+.73*cos(uFallClock+.085*position.y))*(.72+uFallWind);
      transformed.z+=.53*uv.y*curl;
    `);
    s.fragmentShader='varying vec2 vFall;uniform float uFallClock;uniform sampler2D fallMap;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Square root in the stream coordinate gives a free-fall trajectory.
        float x=vFall.x;
        float time=sqrt(vFall.y+.0017);
        float phase=time*10.7-uFallClock;
        vec4 stream=texture2D(fallMap,vec2(.35*x,.19*phase));
        vec4 spray=texture2D(fallMap,vec2(.89*x,.61*phase)+.051*stream.r);
        vec4 plume=texture2D(fallMap,vec2(1.43*x,phase*.26+stream.r*.53));
        float ripple=.54*stream.b+.34*spray.g+.21*plume.a;
        float foam=clamp(.76*stream.r+.68*spray.b+.29*plume.b,.35,1.27);
        float density=1.-smoothstep(.58,.99,time);
        float edge=smoothstep(.015,.216,min(x,1.-x)+.47*(ripple-.49));
        float mist=smoothstep(.13,.45,time)*smoothstep(.29,.78,spray.r);
        diffuseColor.a=clamp(edge*(.44+.41*ripple+.28*density)+mist*.13,.0,.98);
        diffuseColor.rgb*=mix(vec3(.33,.52,.62),vec3(1.16,1.2,1.22),foam*.72+ripple*.19);
        float ridge=sin(117.*x+4.1*plume.r+time*14.)*.047;
        float sun=.75+.31*(1.-x)+.094*ripple+.21*mist+.97*ridge;
        diffuseColor.rgb*=sun*vec3(.97,.94,.92)*mix(.42,1.,smoothstep(.012,.139,time));
        diffuseColor.a*=.67+.16*foam+.12*mist;
        diffuseColor.a*=1.-smoothstep(.43,.93,time)*.56;
      `);
  };
  for(const s of twin){
    const g=new THREE.PlaneGeometry(1,1,30,62),v=g.getAttribute('position');
    for(let i=0;i<v.count;i++){
      const u=v.getX(i),a=v.getY(i)+.5;
      const t=(1-a)**1.52;
      v.setXYZ(i,s*(15+5*t)+u*(7.93+11*t),632.4-636*t,-453.95+53.54*sqrt(t)+.26*sin(23*u+t*1.8)+.18*sin(44*u-t*2.5));
      g.attributes.uv.setXY(i,u+.5,t);
    }
    g.computeVertexNormals();
    const m=new THREE.Mesh(g,sheet);m.name='双瀑 / 流水';m.receiveShadow=false;
    group.add(m);
  }
  return s=>{
    flow.value=s.t;gust.value=s.wind??.2;
    sheet.color.setRGB(.925-.83*s.night,.952-.805*s.night,1-.74*s.night);
  };
}
const bridgeY=z=>9-7*(z/18)**2;
function buildBridge({block,solid}){
  block('照水红桥 / 长虹',(b,p)=>{
    const n=48;
    const low=z=>-.75+8.35*sqrt(max(0,1-(z/18)**2));
    for(let i=0;i<36;i++){
      const z=i-17.5, z0=abs(z)+.5;
      const bottom=low(z0)-.12;
      solid(0,bottom,z,8,bridgeY(z0)-bottom,1);
    }
    for(let j=0;j<n;j++){
      const z=36*j/n-18,z1=z+36/n;
      const y=bridgeY(z),y1=bridgeY(z1);
      const Y=low(z),Y1=low(z1);
      b.quad([-4,y,z],[-4,y1,z1],[4,y1,z1],[4,y,z],0x935331,.92,1,4,.74,8);
      b.quad([-4,Y,z],[-4,Y1,z1],[4,Y1,z1],[4,Y,z],shadow);
      for(const s of twin) {
        const x=4*s;
        b.quad([x,Y,z],[x,Y1,z1],[x,y1,z1],[x,y,z],lacquer,.49,1);
        b.bar([x,y-.22,z],[x,y1-.22,z1],.22,.25,sunRed);
        b.bar([x,y-.34,z],[x,y1-.34,z1],.245,.057,gild);
        b.bar([x,Y,z],[x,Y1,z1],.4,.28,redwood);
        b.bar([x,Y+.18,z],[x,Y1+.18,z1],.342,.044,gild);
        b.bar([x*.49,Y-.05,z],[x*.49,Y1-.05,z1],.23,.36,timber);
        for(const h of [.14,.48,.775])
          b.bar([x*.956,y+h,z],[x*.956,y1+h,z1],.131,h===.48?.056:.093,h===.48?lacquer:sunRed);
        b.brick(x*.96,y+.441,z,.069,.69,.069,redwood);
        if(j%2===0)b.brick(4*s,(Y+y-.47)*.5,z,.19,max(.06,y-Y-.83),.13,redwood);
      }
      if(j%2===0)b.brick(0,Y-.09,z,8.5,.27,.24,redwood);
    }
    for(const s of twin){
      const x=3.92*s;
      for(let j=-6;j<=6;j++){
        const z=j*3,y=bridgeY(z);
        const lit=j&&!(j%3),cap=lit?1.36:j?.995:.795
        b.brick(x,y+cap*.48,z,.194,cap*1.09,.194,lacquer);
        b.brick(x,y+.14,z,.274,.329,.274,redwood);
        b.brick(x,y+cap,z,.263,.061,.263,gild);
        if(lit){
          lantern(b,p,x,y+1.75,z,.25,true,true);
          b.turn(x,y+2.12,z,[[0,.19],[.08,.124],[.16,.008]],10,gild);
        }else if(j)b.turn(x,y+cap,z,[[0,.068],[.088,.129],[.182,.069],[.237,.002]],12,sunRed);
        else b.turn(x,y+cap,z,[[0,.041],[.052,.081],[.102,.044],[.129,.002]],12,gild);
      }
      for(let j=-1;j<=1;j++){
        b.brick(0,-.65+j*.68,17.3*s,9.1-j*.14,.704,2.65-j*.14,0x756657,.71,2);
      }
    }
  });
}
function ferry(b,p,x,z,scale=1) {
  const y=0;
  function a(t,s,u) {
    const f=t*2-1,k=.53+.47*(1-f*f);
    return [x+f*(3.72+.27*u)*scale,y+(.84*u+.46*f*f-.28)*scale,z+s*k*(.55+.58*u)*scale];
  }
  for(const s of twin){
    b.grid(10,2,(t,u)=>b.point(a(t,s,u),timber,.46+.55*u));
    for(let j=0;j<10;j++){
      b.bar(a(j/10,s,1),a((j+1)/10,s,1),.092*scale,.088*scale,0xa26539);
    }
    b.quad(a(0,-1,0),a(0,1,0),a(0,1,1),a(0,-1,1),timber);
    b.quad(a(1,-1,0),a(1,1,0),a(1,1,1),a(1,-1,1),timber);
  }
  const canopy=(t,u)=>[x+(u*3.5-2.1)*scale,y+(.47+1.56*sin(PI*t))*scale,z+scale*.94*cos(t*PI)];
  b.grid(10,2,(t,u)=>b.point(canopy(t,u),0x8d6139,.6+.4*sin(PI*t)));
  for(let j=0;j<=3;j++)for(let i=0;i<10;i++)
    b.bar(canopy(i/10,j/3),canopy((i+1)/10,j/3),.075*scale,.078*scale,timber);
  b.brick(x,.52*scale,z,6.76*scale,.12*scale,1.59*scale,0x805031);
  for(const s of twin){
    b.brick(x-.35*scale,1.26*scale,z+s*.401*scale,2.93*scale,1.21*scale,.057*scale,timber);
    p.brick(x-.35*scale,1.25*scale,z+s*.444*scale,2.52*scale,.66*scale,.061*scale,0xe29e54);
    for(let j=-3;j<=3;j++)b.brick(x+(.38*j-.35)*scale,1.25*scale,z+s*.496*scale,.045*scale,.75*scale,.051*scale,timber);
  }
  b.post(x+3.27*scale,.76*scale,z,.057*scale,1.47*scale,timber);
  lantern(b,p,x+3.27*scale,2.06*scale,z,.19*scale);
}
// Lacquer, powdered gold and mother-of-pearl. All inlays are cut as
// ribbons so the fine lines retain a real silhouette in the stage portrait.
function waterStage(b){
  const pearl=0xf3ceb1;
  // The dancer's mark is a twelve-petal peony inlaid in the boards.
  for(const [r,w,c,k] of [[2.96,.021,gild,0],[2.88,.043,metal,0],[2.31,.033,0xb48354,.42],[1.85,.022,0xdfab72,.86]]){
    b.grid(144,1,(u,v)=>{
      const a=u*PI*2,R=r+v*w+k*cos(a*12)*.66;
      b.point([52+R*sin(a),2.045,21.91+R*cos(a)],c,.88,u,v,8);
    });
  }
  for(const s of twin){
    for(const X of [5.87,6.01,7.91])b.brick(52+s*X,2.046,21.91,.034,.009,7.83,gild);
    b.brick(52+s*7,1.61,14.72,2.91,.65,.26,timber);
    b.bar([52+s*7,1.52,14.71],[52+s*7,-.12,16.56],.31,.22,redwood);
  }
  b.brick(52,1.82,14.71,17.15,.17,.16,0x764930);
  b.brick(52,1.84,14.62,17.19,.034,.06,gold);
  for(let j=-6;j<=6;j++){
    const x=52+j*1.34;
    b.brick(x,1.49,14.77,.21,.53,.23,redwood);
    bosses(b,x,1.58,14.65,.09,-1,gild,6);
  }
  for(let i=-3;i<=3;i++) {
    const xx=52+i*1.37;
    b.brick(xx,4.54,26,1.37,5.14,.21,0x272434,.43,3);
    b.brick(xx+.664,4.54,25.837,.034,5.16,.069,0x81583d);
    b.brick(xx+.663,4.54,25.799,.009,5.16,.013,gold);
    for(const y of [2.39,7.07]){
      b.brick(xx,y,25.837,1.31,.041,.059,0x916548);
      b.brick(xx,y+(y<3?.056:-.056),25.832,1.31,.012,.026,gild);
      for(const s of twin){
        const dir=y<3?1:-1;
        b.brick(xx+s*.593,y+dir*.18,25.847,.014,.264,.024,gild);
        b.brick(xx+s*.519,y+dir*.21,25.843,.149,.014,.026,gild);
        b.brick(xx+s*.448,y+dir*.137,25.844,.014,.14,.028,gild);
        bosses(b,xx+s*.521,y+dir*.13,25.833,.027,-1,gild,7);
      }
    }
  }
  // Three bands of partly veiled mountain silhouettes on the silk.
  for(let j=0;j<3;j++){
    const ridge=t=>2.44+(.62+.35*cos(t*4+j)*sin(t*3-j)+.18*cos(t*7+j)+.084*sin(t*11+j))*(.63+.63*abs(t))*(1-j*.36);
    b.grid(164,2,(u,v)=>{
      const t=(u-.5)*9.51,top=ridge(t);
      b.point([52+t,mix(2.41,top,v),25.891-j*.005],j===0?0x6f6666:j===1?0x3e5c5b:0x2f3a40,.39+v*.37);
    });
    b.grid(164,1,(u,v)=>{
      const t=(u-.5)*9.51;
      b.point([52+t,ridge(t)-.008*v,25.889-j*.005],0xb9956e,.62+.4*sin(t*11+j));
    });
  }
  // Washes of red and gold, with a polished rim on both sides of the moon.
  b.grid(84,8,(u,v)=>{
    const a=(u-.5)*PI*1.37+.49,rr=1.66-v*.46*sin(PI*u);
    const c=v===0||v===1?0xffdfa3:v===.125||v===.875?0x925e36:0xcb8d50;
    b.point([52-rr*cos(a),4.79-rr*sin(a),25.764-.022*sin(v*PI)],c,.72+.53*v+.26*cos(a*3),u,v,8);
  });
  // A plum branch reaches from the left, leaving clear silk around the face.
  const mark=b.indices.length,previousRanges=b.ranges.length;
  function stem(points,w,tone,z){
    const line=new THREE.SplineCurve(points.map(([x,y])=>new THREE.Vector2(x,y)));
    b.grid(points.length*5,1,(u,v)=>{
      const a=line.getPoint(u),n=line.getTangent(u),r=w*(v-.5)*(1-.98*u);
      b.point([52+a.x-r*n.y,a.y+r*n.x,z],tone,.78+.47*v);
    });
  }
  const stalks=[
    [[4.7,2.73],[3.71,2.94],[3.45,3.51],[2.83,3.82],[2.47,4.34],[1.95,4.42],[1.67,4.72],[.94,4.91]],
    [[3.74,2.92],[3.33,3.5],[2.64,3.56],[2.17,3.32],[1.56,3.46]],
    [[2.85,3.83],[2.82,4.39],[2.47,4.94],[2.54,5.31],[2.06,5.98]],
    [[2.46,4.34],[2.11,4.04],[1.74,4.07],[1.31,3.89]],
    [[1.94,4.42],[1.92,4.82],[1.62,5.15],[1.32,5.21]],
    [[-4.7,2.7],[-3.67,3.24],[-3.11,3.31],[-2.51,3.81],[-2.4,4.31],[-2.06,4.65]],
    [[-3.27,3.27],[-2.73,3.05],[-2.25,3.31],[-1.76,3.24]],
    [[-2.48,3.93],[-3,4.33],[-3.21,5.34],[-3.09,5.85]]
  ];
  for(const [i,a] of stalks.entries()){
    const w=i===0||i===5?.117:.043;
    stem(a,w,0x9a694a,25.792-i*.0008);
    stem(a.map(([x,y],j)=>[x,y+w*.34*(1-j/(a.length-1))]),w*.21,0xebbb79,25.781-i*.0008);
  }
  const bloom=[
    [3.41,3.39,.13],[3.12,3.78,.16],[2.91,4.1,.09],[2.71,3.6,.086],[2.61,4.19,.156],
    [2.49,4.35,.103],[2.55,4.77,.087],[2.48,5.06,.136],[2.27,5.54,.118],[2.16,4.36,.068],
    [2.16,3.34,.089],[1.82,3.42,.051],[2.09,4.09,.084],[1.79,4.06,.119],[1.48,3.97,.049],
    [1.85,4.54,.12],[1.91,4.85,.074],[1.64,5.11,.117],[1.42,5.21,.048],[1.19,4.9,.076],
    [-2.48,4.04,.16],[-2.27,4.37,.093],[-2.42,3.31,.068],[-3.21,3.23,.151],[-3.13,4.55,.12],
    [-2.13,3.34,.11],[-1.89,3.25,.057],[-2.81,3.51,.12],[-3.23,4.93,.123],[-2.9,4.29,.062]
  ];
  for(const [i,[x,y,r]] of bloom.entries()){
    const z=25.741-i*.0013;
    b.grid(30,2,(u,v)=>{
      const a=u*PI*2,h=cos(a*5+i),R=r*(.51+.49*sqrt(.5+.5*h))*v;
      b.point([52+x+R*cos(a),y+.92*R*sin(a),z-.006*v],i%3?pearl:0xe49c82,.28+v*.73+.1*sin(a*2));
    });
    bosses(b,52+x,y,z-.009,.244*r,-1,gold,6,.2);
  }
  b.ranges.length=previousRanges;
  b.ranges.push(mark,b.indices.length,.14);
}

function cityFeature({block,solid,deck,roofFloor}) {
  block('浮花水台 / 灯坊 / 东渡',(b,p)=>{
    // Lantern workshop, rows of translucent paper shades, trestles and trellis.
    const x=-25,z=-36.2;
    deck(b,x,2.17,z,14,12,.29,timber,4);
    b.brick(x,5.03,z-2.4,12.6,5.98,5.47,timber);
    solid(x,2,z-2.4,12.6,5.98,5.47);
    roof(b,x,8,z,17,14,3.36,2);
    roofFloor(x,8,z,17,14,3.36);
    for(let i=-3;i<=3;i++) {
      b.brick(x+i*1.68,4.62,z+.35,1.56,4.79,.22,0x936645,.59,5);
      const xx=x+i*1.27;
      if(i!==0)b.post(xx,2,z+5.95,.035,4.57,gild,5);
      for(let j=0;j<3;j++){
        if(i!==0) lantern(b,p,xx,4.18+j*1.25,z+5.95,.29,i===-1||j===2,true);
      }
    }
    for(const s of twin) {
      pillar(b,x+s*5.88,2.09,z+4.5,5.42,.259);
      b.brick(x+s*2.54,3.22,z+5.4,3.81,.21,1.14,redwood);
      for(const i of twin)b.brick(x+s*2.54+i*1.45,2.71,z+5.4,.23,1,.81,timber);
    }
    b.brick(x,6.92,z+5.95,11.71,.27,.28,timber);
    b.brick(x,7.47,z+4.88,14,.68,2.26,timber);
    b.brick(x,7.63,z+6.06,12,.083,.11,gild);
    // Stage and folding screens. Opening belongs to the river.
    deck(b,52,2,16.37,17,3.29,.46,redwood,4);
    for(const s of twin){
      for(const a of [46,49,52,55,58]) b.post(a,-1.3,21+s*5.54,.21,3.34,timber);
      pillar(b,52+s*7,2,21,7.08,.34);
      lantern(b,p,52+s*6.74,6.73,18.6,.45,true);
      b.post(52+s*6.74,7,18.6,.039,2.65,gild,5);
      footRail(b,[52+s*8.26,2,15.36],[52+s*8.26,2,26.41],4,.1,redwood,gild);
    }
    b.brick(52,9.63,21,15.83,.4,6.95,timber);
    roof(b,52,10.14,21,20,15.86,4.15,2,true);
    roofFloor(52,10.14,21,20,15.86,4.15);
    solid(52,9.43,21,15.83,.4,6.95);
    deck(b,52,2.04,21.92,16.76,7.93,.083,0x6d3c33,4);
    waterStage(b);
    solid(52,2,26,9.62,5.14,.21);
    // Teahouse and ferry signs along the promenade.
    for(const x of [72,79,88,104,112]){
      stall(b,p,x,2,-29,4.8,1);
      solid(x,2,-29,4.8,.99,1.47);
    }
    for(const x of [-19,109,124,-112,-74]){
      b.post(x,2,-18.72,.128,4.66,timber);
      b.brick(x,6.22,-18.72,2.63,.174,.191,gild);
      b.brick(x+.78,5.27,-18.72,.89,1.54,.176,0x845038);
      b.brick(x+.78,5.27,-18.58,.71,1.37,.05,metal);
      lantern(b,p,x-.81,5.61,-18.72,.244,true);
      for(let j=0;j<6;j++) b.brick(x,1.71-.3*j,-18.01+j*.53,5.81,.56,.581,paving,.82,2);
      for(const s of twin) b.post(x+s*3,-.62,-15.51,.18,1.79,timber);
    }
  });
  block('河埠 / 画舫',(b,p)=>{
    for(const [x,z,s] of [[-23,-12,1],[28,13,1.25],[81,8,1.2],[107,-12,1],[-112,-5,1.3],[-86,12,1],[-135,8,1]])ferry(b,p,x,z,s);
  });
}
function cityBlocks({block,solid,deck,roofFloor}) {
  // Lateral sight lines toward the old tree, with taller houses in the back rows.
  let seed=21926;
  const rand=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  for(const s of twin){
    block(s<0?'照川 / 北埠':'照川 / 南埠',(b,p)=>{
      deck(b,0,2,76.5*s,340,117,5.16,paving,2);
      b.brick(0,1.86,s*18.12,340,.31,.67,0x9a8876,.91,2);
      for(let x=-164;x<168;x+=5){
        if(abs(x)<6||s<0&&[-19,109,124,-112,-74].some(X=>abs(x-X)<4)||s>0&&abs(x-52)<12)continue;
        b.brick(x,2.39,s*18.43,.62,.85,.67,0x857766,.67);
        b.brick(x,2.88,s*18.43,.69,.15,.73,0x9d8b72);
        if((x+164)%15===0){
          b.post(x,2.91,s*18.43,.053,1.55,timber);
          lantern(b,p,x,4.02,s*18.43,.265,rand()>.5);
        }
      }
    });
    for(let j=0;j<5;j++) {
      block((s===1?'南':'北')+'岸 / 第'+(j+1)+'坊',(b,p)=>{
        const hoods = Array.from({length:19},(_,i)=>i-9);
        for(const i of hoods){
          const X=i*17.2;
          if((j===0||j===1)&&i===0 || j===0&&s<0&&(i===-2||i===-1) || j===0&&s>0&&i===3 || abs(i)===5&&j===2 || abs(i)===3&&j===3) continue;
          const special=s<0&&i===1&&j===1;
          const x=special?25:X+(rand()-.5)*1.81;
          const z=special?-51:s*(37+j*19+rand()*3.7);
          const w=special?16:13+rand()*3.46,d=12+rand()*4.63;
          const levels=j<2?1+floor(rand()*2):1+floor(rand()*3.6);
          const h=special?9:levels*3.1+1.05+rand()*1.29+max(0,j-2)*2.8;
          const tilt=special?3:d*(.14+rand()*.064),eaves=h+2;
          const ornate=j===0&&abs(i)<8,paint=rand()>.38;
          let width=w*.827,depth=d*.778;
          if(s<0&&j===1&&i===2) continue;
          const col=paint?[0xcbb68f,0xba9c7b,0x9a8776,0xe4dac5][floor(rand()*4)] : [0x7d442e,0x74402d,0x563936][floor(rand()*3)];
          b.brick(x,2+(h-.21)/2,z,width,h-.21,depth,col,.48);
          b.brick(x,eaves-.39,z,width+.46,.35,depth+.54,timber);
          const gable=(j>0&&rand()>.72);
          if(gable) {
            for(const sign of twin){
              b.brick(x+sign*width*.47,eaves+.286*tilt,z,.46,.94*tilt,d*.26,0xa2896f,.72);
              b.brick(x+sign*width*.47,eaves+.77*tilt,z,.58,.19,d*.29,slate);
            }
          }
          solid(x,2,z,width,h-.24,depth);
          roofFloor(x,eaves,z,w,d,tilt);
          roof(b,x,eaves,z,w,d,tilt,j===0?1:0);
          for(let k=0;k<levels;k++){
            const y=2+(k+.5)*h/levels;
            const fz=z-s*(depth/2+.012);
            const wy=h/levels*.57;
            b.brick(x,y,fz,width*.88,wy,.09,shadow,.86);
            b.brick(x,y+wy*.5,fz-s*.09,width,.19,.22,timber);
            const panes=ornate?5:3;
            for(let l=0;l<panes;l++) {
              if(rand()<.23) continue;
              const xx=x+width*(l-(panes-1)/2)*.847/panes;
              p.quad([xx-width*.324/panes,y-wy*.39,fz-s*.067],[xx+width*.324/panes,y-wy*.39,fz-s*.067],
                  [xx+width*.324/panes,y+wy*.39,fz-s*.067],[xx-width*.324/panes,y+wy*.39,fz-s*.067],
                  [0xac603f,0xd58949,0x8b5639,0xffac62][floor(rand()*4)],.43,1.19);
            }
            if(j<2) {
              for(const t of twin){
                b.brick(x+width*t*.49,y,fz,.225,h/levels,.255,timber);
                b.brick(x+t*(width*.5+.012),y,z,.086,wy,depth*.67,timber,.7,5);
              }
              b.brick(x,y-wy*.56,fz-.07*s,width,.29,.34,timber);
            }
            if(!ornate)continue;
            for(let l=0;l<panes;l++) for(const m of [-1,0,1]){
              const xx=x+width*(l-(panes-1)/2)*.847/panes;
              b.brick(xx+m*width*.183/panes,y,fz-s*.11,.055,wy,.067,timber);
            }
            if(k>0){
              b.brick(x,y-h/levels*.5,fz-s*.47,width,.27,1.58,timber);
              footRail(b,[x-width*.5,y-h/levels*.5,fz-s*1.19],[x+width*.5,y-h/levels*.5,fz-s*1.19],7,.109,timber,gild,0);
            }
          }
          if(ornate){
            for(let i=-2;i<=2;i++) {
              const xx=x+width*i*.245;
              pillar(b,xx,2,z-s*d*.446,h-.45,.162,0);
              if(i%2) lantern(b,p,xx,eaves-1.33,z-s*d*.495,.32,rand()<.7);
            }
            b.brick(x,eaves-.44,z-s*.44*d,width+.77,.68,.6,redwood);
            if(j===0&&rand()>.47){
              const xx=x+width*.53;
              for(let i=0;i<3;i++){
                b.brick(xx,eaves+(i+.27)*tilt*.366,z,.32,tilt*.52,d*(1-i*.33),0xc2ad89);
                b.brick(xx,eaves+(i+.87)*tilt*.366,z,.48,.21,d*(1-i*.33)+.3,slate);
              }
            }
          }
        }
      });
    }
    block(s===1?'南门 / 塔群':'北门 / 塔群',(b,p)=>{
      for(const [x,z,w,h,levels] of [[-151,93,25,7,6],[86,121,33,6,5],[0,117,32,9,3]]){
        b.brick(x,9,z*s,w*.75,14,w*.75,0x8a705a,.49,2);
        palace(b,p,x,16,z*s,w,w,h,levels);
        solid(x,2,z*s,w*.69,14+h*levels,w*.69);
        roofFloor(x,16+h*(1+1.15*(levels-1)),z*s,w*(1-.115*(levels-1)),w*(1-.13*(levels-1)),h*.62);
      }
      for(const i of twin){
        const x=i*163.5;
        b.brick(x,7.3,s*88,5.42,11,93,0x7d7466,.62,2);
        solid(x,2,s*88,5.42,11,93);
        b.brick(x,10,s*26.1,7.2,16,6,0x877966,.62,2);
        solid(x,2,s*26.1,7.2,16,6);
        b.brick(x,16.2,s*35,7.2,6.2,19.1,0x877966,.62,2);
        solid(x,13.1,s*35,7.2,6.2,19.1);
        palace(b,p,x,19.27,s*33.61,16,19,6,2);
        roofFloor(x,32.17,s*33.61,14.16,16.53,3.72);
        for(let j=0;j<19;j++)b.brick(x,13.41,s*(43+j*5),5.46,1.23,2.59,0x9d8f78);
      }
    });
  }
}
// Drop whole small objects at distance. Principal surfaces, structural
// ribbons and continuous roof panels stay watertight through all transitions.
function farIndex(b,geom,cut){
  const src=geom.index.array, dst=[];
  let prev=0;
  for(let i=0;i<b.ranges.length;i+=3){
    const start=b.ranges[i],end=b.ranges[i+1],area=b.ranges[i+2];
    for(let j=prev;j<(area<cut?start:end);j++)dst.push(src[j]);
    prev=end;
  }
  for(let i=prev;i<src.length;i++)dst.push(src[i]);
  if(dst.length>.88*src.length)return geom;
  const next=new THREE.BufferGeometry();
  for(const name of Object.keys(geom.attributes))next.setAttribute(name,geom.attributes[name]);
  next.setIndex(dst);next.boundingSphere=geom.boundingSphere;
  return next;
}
function detailLevels(m,b) {
  const near=m.geometry,middle=farIndex(b,near,.45),far=farIndex(b,near,4.4);
  const distant=farIndex(b,near,19.);
  const box=new THREE.Box3().setFromBufferAttribute(near.attributes.position);
  // At the gate below-deck columns are very tall but most detail is near
  // the eaves. Track the nearest facade elevation, excluding distant pylons.
  box.min.y=max(box.min.y,box.max.y-148);
  return p=>{
    const d=box.distanceToPoint(p);
    m.geometry=d<67?near:d<188?middle:d<405?far:distant;
    m.castShadow=d<84||(box.min.z< -440&&box.max.y>660&&d<180);
  };
}

// Blossoming pear branches, market pennants and warm paper glints. All
// copies share the same two primitives, including the quay's reflected view.
function market(group,kit) {
  let seed=43612;
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const bloom=[],stems=[],silk=new Loom(),lights=[];
  const brush=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
  const at=(p)=>new THREE.Vector3(...p);
  const ink=(c,n=1)=>rgb(c).clone().multiplyScalar(n);
  function stem(a,b,rad) {
    const v=at(b).sub(at(a));
    brush.position.copy(v).multiplyScalar(.5).add(at(a));
    brush.quaternion.setFromUnitVectors(up,v.clone().normalize());
    brush.scale.set(rad,v.length()+rad*.4,rad);
    brush.updateMatrix();stems.push([brush.matrix.clone(),ink(0x513628,.57+rnd()*.56)]);
  }
  function tuft(pos,size,c,bright) {
    brush.position.copy(at(pos));
    brush.scale.set(size,size*(.41+rnd()*.27),size*(.65+rnd()*.63));
    brush.rotation.set(rnd()*.5-.25,rnd()*PI,rnd()*.6-.3);
    brush.updateMatrix();bloom.push([brush.matrix.clone(),ink(c,bright)]);
  }
  function pear(x,y,z,h,col){
    const dx=h*(rnd()-.5)*.24, dz=h*(rnd()-.5)*.12;
    let p=[x,y,z],q=[x+dx,y+h*.29,z+dz],r=[x+dx*.33,y+h*.59,z+dz*2];
    stem(p,q,h*.055);stem(q,r,h*.039);
    for(let j=0;j<7;j++){
      const a=j*2.399+dx,span=(.45-j*.039)*h;
      const start=j>1?r:q;
      const end=[r[0]+cos(a)*span,y+h*(.59+j*.063),r[2]+sin(a)*span];
      const elbow=add(start,sub(end,start),.54);elbow[1]-=.095*h;
      stem(start,elbow,h*.023);stem(elbow,end,h*.017);
      const isGreen=col===0x658266;
      tuft(end,h*.209,isGreen?0x405646:0x915747,.9);
      for(let l=0;l<9;l++){
        const u=rnd()*PI*2,v=.075+.15*rnd();
        const pos=add(end,mul([cos(u)*v,.019+rnd()*.21,sin(u)*v],h));
        if(l===0)stem(end,pos,h*.012);
        tuft(pos,h*(.061+rnd()*.112),col,.57+rnd()*.63);
        if(l%3===0)tuft(add(pos,[.04*h,.058*h,0]),.063*h,isGreen?0x9bac79:0xffe4ca,.83+rnd()*.45);
      }
    }
    if(y<=4)kit.solid(x,y,z,.072*h,h*.33,.072*h);
  }
  for(const [x,z,h,c] of [
    [-11,-20.6,5.6,0xf0c4ab],[13.61,20.5,6.8,0xe19485],
    [33,19.98,5.1,0xedbca2],[-37,20.13,8.7,0x658266],
    [-42,-22.14,7.9,0xc77868],[40,-20.39,6.57,0x658266],
    [96,-19.98,7.44,0xecd1b8],[127,21.37,8.54,0x658266],
    [-83,20.27,7.59,0x658266],[-106,-20.76,8.1,0xe69981],
    [73,20.21,5.8,0xd69586],[-137,20.22,6.4,0xebac99]])
    pear(x,2,z,h,c);
  for(const s of twin)for(const x of [-85,0,85]) {
    pear(x+1.1,2,s*70,13+rnd()*6,x===0?0xeaac8c:0x658266);
  }
  const leafSeason={uPhase:{value:0},uWind:{value:.22},uFrost:{value:0}};
  const flowers=leafSprays(leafSeason);
  function grove(list,geo,label){
    const mat=list===bloom?flowers.mat:new THREE.MeshLambertMaterial();
    const m=new THREE.InstancedMesh(geo,mat,list.length);
    m.name=label;
    list.forEach(([matrix,colour],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,colour);});
    m.castShadow=m.receiveShadow=true;
    group.add(m);return m;
  }
  const leaves=grove(bloom,flowers.crown,'春树 / 梨花');
  const trunks=grove(stems,new THREE.CylinderGeometry(.57,1,1,5,1,true),'春树 / 枝');
  function banner(x,y,z,w,h,tone) {
    silk.grid(4,10,(u,t)=>{
      const pos=[x+(u-.5)*w,y-t*h,z+.04*cos(u*PI*4)];
      silk.point(pos,tone,.78+.2*cos(u*PI*2),u,t,0);
    });
  }
  for(const s of twin){
    for(let i=0;i<18;i++) {
      const x=(i-8.5)*17.2;
      if(abs(x)<13 || (s<0&&((x>65&&x<113)||abs(x+25)<10)) ||(s>0&&abs(x-52)<19))continue;
      banner(x+.83,7.49,s*28.21,1.22,3.11,[0xc09059,0xad3426,0x496462][i%3]);
    }
    for(let i=0;i<24;i++) {
      const x=-164+(i*15);
      if(abs(x)<6||s<0&&[-19,109,124,-112,-74].some(X=>abs(x-X)<4)||s>0&&abs(x-52)<12)continue;
      lights.push(x,4.02,s*18.43,.32);
    }
    for(let i=-2;i<=2;i++){
      const z=i*9;
      if(i)lights.push(s*3.92,bridgeY(z)+1.75,z,.37);
    }
    for(let i=1;i<=3;i++)for(let j=0;j<3;j++)lights.push(-25+s*1.27*i,4.18+j*1.25,-30.25,.43);
    lights.push(52+s*6.74,6.73,18.6,.56);
  }
  const clothMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const time={value:0},wind={value:0},flash={value:0};
  clothMat.onBeforeCompile=s=>{
    s.uniforms.skyWind=wind;s.uniforms.waveTime=time;
    s.vertexShader='attribute vec3 aSurface;uniform float skyWind;uniform float waveTime;varying vec2 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      weave=aSurface.xy;
      float ts=waveTime*2.4+position.x*.42+position.z*.071+weave.y*6.;
      transformed.z+=weave.y*(.3+skyWind)*(.49+.23*sin(ts)+.17*cos(ts*.35+weave.x*8.));
      transformed.x+=weave.y*(.4+skyWind)*(.43+.13*cos(ts));
    `);
    s.fragmentShader='varying vec2 weave;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=length((weave-vec2(.5,.35))*vec2(1.,2.5));
      float pattern=1.-smoothstep(.01,.018,abs(r-.23));
      float stroke=1.-smoothstep(.01,.018,abs(abs(weave.x-.5)-.42));
      float line=1.-smoothstep(.01,.018,abs(weave.y-.9));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.51,.17),.66*max(stroke,max(line,pattern)));
    `);
  };
  const pennants=silk.mesh(clothMat,'茶旗 / 冲风');
  pennants.castShadow=false;group.add(pennants);
  const geo=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
  geo.setAttribute('source',new THREE.InstancedBufferAttribute(new Float32Array(lights),4));
  geo.instanceCount=lights.length/4;
  const aura=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{flash},
    vertexShader:`
      attribute vec4 source;
      varying vec2 v;
      varying float shade;
      void main(){
        v=uv*2.-1.;
        vec4 pt=modelViewMatrix*vec4(source.xyz,1.);
        shade=1.-smoothstep(70.,220.,-pt.z);
        pt.z+=source.w*1.2;
        pt.xy+=position.xy*source.w*11.;
        gl_Position=projectionMatrix*pt;
      }`,
    fragmentShader:`
      uniform float flash;varying vec2 v;varying float shade;
      void main(){
        float h=dot(v,v);
        float a=.16*exp(-h*4.6)+.36*exp(-h*29.);
        gl_FragColor=vec4(1.,.42,.11,a*flash*shade);
      }`
  }));
  aura.name='灯花 / 光晕';aura.frustumCulled=false;aura.renderOrder=22;group.add(aura);
  return s=>{
    const d=hypot(s.pos.x,s.pos.y,s.pos.z);
    leafSeason.uPhase.value=s.t*1.31;leafSeason.uWind.value=s.wind||.2;
    leafSeason.uFrost.value+=(+(s.weather===5)-leafSeason.uFrost.value)*min(1,s.dt);
    leaves.visible=trunks.visible=d<760;
    leaves.castShadow=trunks.castShadow=d<235;
    pennants.visible=d<310;aura.visible=d<380;
    time.value=s.t;wind.value=s.wind||.2;flash.value=.19+.85*s.night;
  };
}

export function buildArchitecture(scene) {
  const group=new THREE.Group(),blocks=[],planes=[],roofs=[];
  group.name='云城 / 工部';scene.add(group);
  const shared={dustSnow:{value:0},rainGlass:{value:0},aDusk:{value:.2}};
  const facade=facadeMaterial(shared);
  const lit=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  lit.onBeforeCompile=s=>{
    s.uniforms.paperField={value:finishes()};
    s.vertexShader='attribute vec3 aSurface;varying vec3 luminous;varying vec3 paperPlace;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      luminous=aSurface;
      paperPlace=position;
    `);
    s.fragmentShader='uniform sampler2D paperField;varying vec3 luminous;varying vec3 paperPlace;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 loc=vec2(paperPlace.x+.77*paperPlace.z,paperPlace.y);
      vec4 paper=texture2D(paperField,loc*.78);
      if(paperPlace.z< -598.&&paperPlace.y>653.&&paperPlace.y<657.)diffuseColor.rgb*=vec3(7.4,6.4,5.2);
      vec2 coords=loc*vec2(4.15,2.65)*(paperPlace.y>400.?.38:1.);
      vec2 pix=fwidth(coords);
      if(luminous.z>10.5){
        vec2 cell=luminous.xy*vec2(12.,31.);
        float cap=smoothstep(.0,.33,luminous.y)*(1.-smoothstep(.67,1.,luminous.y));
        float rib=cos(cell.x*6.283);
        float edge=1.-smoothstep(.04,.17,abs(fract(cell.y+.5)-.5));
        diffuseColor.rgb*=.62+.58*cap+.21*(paper.g-.49)+.072*rib-.14*edge;
      }else{
        // Muntins and light across the handmade paper, softly mipped at distance.
        vec2 cell=abs(fract(coords+.5)-.5);
        vec2 lines=(1.-smoothstep(vec2(.019),vec2(.058)+.54*pix,cell))*(1.-smoothstep(vec2(.16),vec2(.66),pix));
        float tone=.83+.31*paper.r+.17*(paper.g-.49);
        float wave=sin(loc.x*1.37+.62*loc.y);
        diffuseColor.rgb*=tone*(.81+.14*wave)*(1.-max(lines.x,lines.y)*.86);
      }
    `);
  };
  const parts=[];
  const block=(name,compute)=>{
    const shell=new Loom(), lamps=new Loom(true);
    compute(shell,lamps);
    const body=shell.mesh(facade,name), windows=lamps.mesh(lit,name+' / 灯');
    if(body){
      group.add(body);parts.push(detailLevels(body,shell));
      if(/^(天一书楼 \/ 丹楹|抱月门 \/ 镇天|千灯阶 \/ 飞虹|回天廊 \/ 观阙台|[南北]岸 \/ 第1坊|[南北]门 \/ 塔群|浮花水台 \/ 灯坊 \/ 东渡)$/.test(name))trimStatic(body);
    }
    if(windows){windows.castShadow=windows.receiveShadow=false;group.add(windows);}
  };
  const solid=(x,y,z,w,h,d)=>blocks.push({x1:x-w*.5,x2:x+w*.5,z1:z-d*.5,z2:z+d*.5,y1:y,y2:y+h});
  const ramp=(x1,x2,z1,z2,y0,y1,across=false)=>planes.push({x1,x2,z1,z2,y:y0,
    slope:across?0:(y1-y0)/(z2-z1),slopeX:across?(y1-y0)/(x2-x1):0});
  const deck=(b,x,y,z,w,d,h,c,k)=>{
    b.brick(x,y-h/2,z,w,h,d,c,.62,k);
    solid(x,y-h,z,w,h,d);
    ramp(x-w/2,x+w/2,z-d/2,z+d/2,y,y);
  };
  const roofFloor=(x,y,z,w,d,h)=>roofs.push({x,y,z,w:w/2,d:d/2,h});
  const kit={block,solid,ramp,deck,roofFloor};
  buildBook(kit);buildGate(kit);sunwall(kit,{palace,group});
  for(const west of [false,true])overlook(kit,{pillar,bell,roof,footRail,bosses},west);
  for(const {x,y,z,scale,name} of bookBells){
    // The analytical bell doubles as a small, stable collision envelope.
    block(name,b=>{
      const r=.908*scale;
      b.turn(x,y,z,[[.28*scale,.07*r],[.66*scale,.06*r],[.68*scale,r],[.89*scale,.93*r],[2.37*scale,.56*r],[2.66*scale,.39*r],[2.71*scale,.004]],14,0x754832);
      for(const t of [.76,1.1,2.2])b.post(x,y+t*scale,z,(1.11-t*.231)*r,.049*scale,gild,12);
      circlet(b,x,y+2.868*scale,z,.31*scale,.068*scale,metal,-1,14);
    });
  }
  block('抱月门 / 远檐',b=>roof(b,0,728.8695,-464.5,102.3945,22.2894,5.2886,2,true));
  const terraceBell=eaveBell(Loom,group,facade,bell);
  const gate=gateInlay(group,group.getObjectByName('抱月门 / 远檐'),shared);
  const pennants=courtPennants(group,facade);
  buildStreet(kit);guardians(kit);
  const falls=buildFalls(group);
  buildBridge(kit);bridgeTowns(kit);cityBlocks(kit);cityFeature(kit);
  const season=market(group,kit);
  function floorAt(x,z,y=Infinity) {
    const limit=y+.65;
    let result=-Infinity;
    for(const a of planes) {
      if (x<a.x1||x>a.x2||z<a.z1||z>a.z2)continue;
      const h=a.y+(z-a.z1)*a.slope+(x-a.x1)*a.slopeX;
      if(h<=limit&&h>result)result=h;
    }
    if(abs(x)<=4 && abs(z)<=18) {
      const h=bridgeY(z);if(h<=limit&&h>result)result=h;
    }
    if(abs(z)>11&&(abs(x)<170||x< -490&&x> -526)) {
      for(const a of roofs) {
        const u=abs(x-a.x),v=abs(z-a.z);
        if(u>a.w||v>a.d) continue;
        const ridge=max(a.w-a.d*.84,a.w*.26);
        const t=max(v/a.d,(u-ridge)/(a.w-ridge)), edge=pow(u/mix(ridge,a.w,t),4);
        const side=v>=a.d*t-.001?0:.355*(1-pow(v/(a.d*t),4))*t;
        const h=a.y+a.h*(pow(1-t,1.68)+edge*(.115+.24*t)-side);
        if(h<=limit && h>result)result=h;
      }
    }
    return result;
  }
  let arc;
  const anchors={ A15:[0,14,0], L01:[23,644,-472.48], L02:[-23,644,-472.48], L03:[-87,569,-430.65], ...Object.fromEntries(guardianPlinths.map(g=>[g.id,g.base])) };
  return {
    group,blocks,anchors,planes,roofs,terraceBell,floor:floorAt,solidInterior:sunwallInterior,
    mountGate:gate.mountGate,get gateModel(){return gate.model},
    update(s) {
      const dt=s.dt||.016;
      shared.aDusk.value=s.night;
      shared.dustSnow.value=THREE.MathUtils.damp(shared.dustSnow.value,s.snow!=null?s.snow*.79:(s.weather===5?.79:0),.88,dt);
      shared.rainGlass.value=THREE.MathUtils.damp(shared.rainGlass.value,s.wetness??(s.weather===3?1:0),.58,dt);
      const glow=.54+s.night*1.53+(s.finale?.91:0);
      lit.color.setRGB(glow,glow,glow);
      falls(s);season(s);
      const viewer=s.camera?.position||s.pos;
      if(viewer){arc??=scene.getObjectByName('回天廊 / 断环');arc?.userData.updateLOD?.(viewer,s);gate.update(viewer);pennants(s,viewer);for(const level of parts)level(viewer);}
    }
  };
}

// The living arbour rests on an upper fork. Kept independent so forest
// streaming can unload the workshop without unloading the palace district.
export function buildForestCabin(scene){
  const group=new THREE.Group();
  group.name='守木庐 / 暖枝';scene.add(group);
  const b=new Loom(),p=new Loom(true);
  const x=1318,y=53,z=-59;
  const shared={dustSnow:{value:0},rainGlass:{value:0},aDusk:{value:.2}};
  const mat=facadeMaterial(shared),lit=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  b.brick(x,52.51,-54,26,.98,24,0x76513a,.7,4);
  for(const s of twin){
    b.brick(x+12.47*s,51.58,-54,.78,1.27,24.24,timber);
    b.bar([x+s*2,37,-57],[x+12*s,52,-42.7],.85,.9,0x5d4632);
    b.bar([x+s*2,37,-57],[x+12*s,52,-64.1],.85,.9,0x5d4632);
    footRail(b,[x+s*12.6,y,-64],[x+s*12.6,y,-42.3],10,.111,timber,metal);
    footRail(b,[x+s*12.4,y,-42.3],[x+s*5.5,y,-42.3],4,.111,timber,metal);
  }
  for(let i=-3;i<=3;i++) {
    b.brick(x+i*3.39,51.65,-54,.54,.61,24.76,0x5a2e21);
  }
  b.brick(x,y+2.9,z,15,5.8,8.39,0x64503c,.71,4);
  roof(b,x,y+6,z+1.5,21,16.6,4.11,2);
  b.brick(x,y+5.49,z+6.71,17.72,.71,.66,0x3d4a3e);
  b.brick(x,y+5.15,z+6.76,17.84,.066,.78,0xb89359);
  for(let i=-4;i<=4;i++){
    const X=x+i*1.61;
    b.brick(X,55.24,z+4.3,1.61,4.26,.21,timber);
    p.brick(X,55.57,z+4.42,1.42,2.61,.036,0xe69547);
    for(let n=-2;n<=2;n++)b.brick(X+n*.24,55.57,z+4.47,.055,2.76,.076,redwood);
    for(const s of twin)b.brick(X,55.57+s*.65,z+4.47,1.61,.075,.076,redwood);
  }
  for(const s of twin){
    for(const dx of [2.92,7.61]){
      b.post(x+s*dx,y,z+6.61,.203,5.67,timber);
      b.post(x+s*dx,y,z+6.61,.31,.53,stone);
      b.bar([x+s*dx,y+3.43,z+6.61],[x+s*dx-s*1.6,y+5.43,z+6.61],.187,.167,redwood);
      lantern(b,p,x+s*(dx-.56),y+4.18,z+6.8,.346,false,true);
    }
    // The papermaker's drying rack with suspended sheets.
    const a=x+s*9.14;
    for(const t of twin)b.post(a,53,-47+2*t,.11,3.92,0x805a42);
    b.brick(a,56.61,-47,.143,.143,5.02,metal);
    for(let j=0;j<4;j++){
      const zz=-48.82+j*.94;
      b.grid(2,6,(u,v)=>b.point([a+s*.15*sin(4*v+j)*(1-v),54.72+v*1.9,zz+u*.76],ivory,.71+v*.29));
      b.brick(a,56.62,zz+.38,.188,.16,.12,timber);
    }
    b.brick(x+4.88*s,54.21,z+8.12,3.22,.11,1.28,timber);
    for(const t of twin)b.brick(x+(4.88+t*1.27)*s,53.6,z+8.12,.13,1.19,1.06,timber);
    for(let j=0;j<3;j++){
      const X=x+s*(3.72+j*1.07);
      b.turn(X,54.26,z+8.12,[[0,.33],[.17,.42],[.18,.39],[.15,.01]],13,0x906239);
      for(let k=0;k<8;k++)
        b.turn(X+.24*cos(k*PI/4),54.415,z+8.12+.22*sin(k*PI/4),[[0,.072],[.06,.09],[.16,.01]],6,j===1?0x918146:0x5f7445);
    }
  }
  group.add(b.mesh(mat,'庐堂'));
  const candles=p.mesh(lit,'山窗');candles.castShadow=false;group.add(candles);
  const blocks=[{x1:1305,x2:1331,z1:-66,z2:-42,y1:52.02,y2:53},{x1:1310.5,x2:1325.5,z1:-63.2,z2:-54.5,y1:53,y2:59}];
  return {group,blocks, floor(X,Z,Y=Infinity){
    if(abs(X-x)<=10.5&&abs(Z+57.5)<=8.3){
      const ry=59+4.11*pow(1-abs(Z+57.5)/8.3,1.68);
      if(Y+.65>=ry)return ry;
    }
    return abs(X-x)<=13&&abs(Z+54)<=12&&Y+.65>=53?53:-Infinity;
  },update(s){
    shared.aDusk.value=s.night;
      shared.dustSnow.value=THREE.MathUtils.damp(shared.dustSnow.value,s.snow!=null?s.snow*.79:(s.weather===5?.79:0),.88,s.dt||.016);
    lit.color.setScalar(.44+s.night*1.55);
  }};
}

// Ruined orbit. The parapets, town houses and vaulted galleries all follow
// the same curved foundations. The large southern cut opens the skyline.
export function buildSkyRing(scene){
  return cloister(scene,{Loom,facadeMaterial,roof,farIndex});
}
