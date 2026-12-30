// Distances are world metres at the middle of each aerial take.
// Each row is the position, tangent, acceleration, followed by birds in
// loose staggered echelon. A following crane trails high or low to stay
// out of the wake of its neighbour. The views share no camera-space offsets.
const crossings=[
 [[-299,746,-662],[-3,2.7,28],[.75,-.42,.1],[
   [0,0,0,1.59],[8,-3.4,-7.3,1.45],[13,1.5,-12.2,1.36],[-6,1.8,-8,1.58]
 ]],
 null,
 [[-662,747,-232],[-4.5,-1.35,-14],[-2.65,.74,-.59],[
   [0,0,0,1.63],[-7,-4,5.7,1.63],[-13,-5.1,11.3,1.43]
 ]],
 [[-547,345,27],[-17,6,22],[1.2,.73,.54],[
   [0,0,0,1.42],[9,-2,-.3,1.35],[17.5,2.4,-1.7,1.32],[24,-.9,-7.5,1.28],[3.3,5.1,-9,1.41]
 ]],
 null
]
const {sin,cos,atan2,hypot}=Math
// Populate the same instanced draw as the ordinary valley flight. Geometry
// positions, motion and animation phase are deterministic on cut or seek.
export function placeFlight(s,placement,direction){
 const n=s.previewWing?s.wingShot:-1,pass=crossings[n]
 if(!pass)return 0
 const [anchor,speed,turn,birds]=pass
 const t=s.rideTime%20-4*n-2,half=.5*t*t
 const x=anchor[0]+speed[0]*t+turn[0]*half
 const y=anchor[1]+speed[1]*t+turn[1]*half
 const z=anchor[2]+speed[2]*t+turn[2]*half
 const vx=speed[0]+turn[0]*t,vy=speed[1]+turn[1]*t,vz=speed[2]+turn[2]*t
 const length=hypot(vx,vz)
 const roll=atan2(vx*turn[2]-vz*turn[0],9.81*length)
 for(let j=0;j<birds.length;j++){
   const a=birds[j],phase=.98*t+1.77*j+n
   const tangentX=vx+.64*cos(phase),tangentZ=vz-.37*sin(phase),flat=hypot(tangentX,tangentZ)
   placement.setXYZW(j,x+a[0]+.65*sin(phase),y+a[1]+.42*sin(.86*phase),z+a[2]+.38*cos(phase),a[3])
   direction.setXYZW(j,tangentX/flat,tangentZ/flat,atan2(vy+.354*cos(.86*phase),flat),roll+.036*sin(phase))
 }
 return birds.length
}

// A 72 second circuit over the western terraces. The camera can orbit,
// zoom and stop in free flight. The upper flock rises as a unit if the
// rider closes in; for a direct interception, fade each very near bird
// before its wings could cross the camera. The low flock is independent.
const high=[[0,0,0,1.52],[8.5,3.8,-.052,1.45],[-10.3,-2.4,-.074,1.57],[17.6,-1.3,-.115,1.34]]
const omega=2*Math.PI/72
function smooth(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
export function westFlight(s,placement,direction,start){
 const a=omega*(s.t%72)+.19,eye=s.camera.position,p=s.pos
 const cx=-460+208*cos(a),cy=790+12*sin(2*a),cz=-522+134*sin(a)
 const d1=hypot(eye.x-cx,eye.y-cy,eye.z-cz),d2=hypot(p.x-cx,p.y-cy,p.z-cz)
 const lift=36*(1-smooth(56,158,Math.min(d1,d2)))
 for(let j=0;j<high.length;j++){
   const [dr,h,lag,size]=high[j]
   const rx=208+dr,rz=134+dr,b=a+lag,c=cos(b),v=sin(b)
   const x=-460+rx*c,y=790+h+12*sin(2*b)+lift,z=-522+rz*v
   const vx=-rx*omega*v,vz=rz*omega*c,flat=hypot(vx,vz)
   const d=Math.min(hypot(eye.x-x,eye.y-y,eye.z-z),hypot(p.x-x,p.y-y,p.z-z))
   placement.setXYZW(start+j,x,y,z,size*smooth(18,44,d))
   direction.setXYZW(start+j,vx/flat,vz/flat,atan2(24*omega*cos(2*b),flat),atan2(rx*rz*omega**3,9.81*flat))
 }
 return high.length
}
