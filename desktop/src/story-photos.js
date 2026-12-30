// Scene frames stay on this device. Only the edited, small lantern surfaces are sent to Three.
let db
function openStore(){
  return db ??= new Promise((resolve,reject)=>{
    const con=indexedDB.open('lingjie-film-v1',1)
    con.onupgradeneeded=()=>con.result.createObjectStore('roll')
    con.onerror=()=>reject(con.error)
    con.onsuccess=()=>resolve(con.result)
  })
}
const volatile = new Map()
export async function storePhoto(key,image){
  // A failed transaction retains the frame for exporting in this session.
  volatile.set(key,image)
  try{
    const database=await openStore()
    await new Promise((resolve,reject)=>{
      const tx=database.transaction('roll','readwrite')
      tx.objectStore('roll').put(image,key)
      tx.oncomplete=resolve
      tx.onerror=tx.onabort=()=>reject(tx.error)
    })
    volatile.delete(key)
    return true
  }catch{return false}
}
export async function getPhoto(key){
  if(volatile.has(key))return volatile.get(key)
  try{
    const database=await openStore()
    return await new Promise((resolve,reject)=>{
      const req=database.transaction('roll','readonly').objectStore('roll').get(key)
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
    })
  }catch{return null}
}
export async function discardPhoto(key){
  volatile.delete(key)
  const database=await openStore()
  await new Promise((resolve,reject)=>{
    const tx=database.transaction('roll','readwrite')
    tx.objectStore('roll').delete(key)
    tx.oncomplete=resolve
    tx.onerror=tx.onabort=()=>reject(tx.error)
  })
}
export async function decode(url){
  if(!url || !/^data:image\/(?:png|webp|jpeg);base64,/.test(url))throw new Error('Bad scene data')
  const img=new Image()
  img.src=url;await img.decode()
  return img
}
const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function develop(img,o){
  // Never enlarge a screenshot. Letterbox belongs to the viewfinder only.
  const w=Math.round(Math.min(img.width,img.height*o.aspect)),h=Math.round(w/o.aspect)
  const c=surface(w,h),g=c.getContext('2d')
  g.drawImage(img,(img.width-w)/2,(img.height-h)/2,w,h,0,0,w,h)
  if(o.blossom){
    g.save();g.translate(0,h*.07);g.scale(w/1200,w/1200);g.rotate(o.blossom*.15)
    g.strokeStyle='rgba(88,33,12,.38)';g.lineWidth=3;g.beginPath();g.moveTo(-10,-2);g.bezierCurveTo(60,70,78,29,160,104);g.stroke()
    for(const [x,y,size] of [[74,48,20],[33,30,12],[103,64,8],[158,103,17],[133,88,12]]){
      g.save();g.translate(x,y);g.fillStyle='rgba(255,205,140,.68)'
      for(let i=0;i<5;i++){g.rotate(2*Math.PI/5);g.beginPath();g.ellipse(size*.68,0,size*.65,size*.44,0,0,Math.PI*2);g.fill()}
      g.fillStyle='#832d22';g.beginPath();g.arc(0,0,size*.22,0,Math.PI*2);g.fill();g.restore()
    }
    g.restore()
  }
  const sm=surface(300,Math.round(300*h/w))
  sm.getContext('2d').drawImage(c,0,0,sm.width,sm.height)
  return {full:c.toDataURL('image/jpeg',.97),thumb:sm.toDataURL('image/jpeg',.76)}
}
export function lanternSurface(img,o){
  const c=surface(512,[220,196,308][o.shape]),g=c.getContext('2d')
  // Fit horizontally, trim vertically, then move the join to a less busy section.
  const scale=Math.max(c.width/img.width,c.height/img.height)*o.zoom
  const w=img.width*scale,h=img.height*scale
  const x=-w*o.seam/100,y=(c.height-h)*o.tilt/100
  g.drawImage(img,x,y,w,h); g.drawImage(img,x+w,y,w,h)
  g.fillStyle=['#ffc26a30','#ffe5c815','#97d8e225'][o.paper]
  g.fillRect(0,0,c.width,c.height)
  const n=[12,6,10][o.shape]
  for(let i=0;i<n;i++){
    const a=i*c.width/n,b=(i+1)*c.width/n
    const wall=g.createLinearGradient(a,0,b,0)
    wall.addColorStop(0,'#3619084a');wall.addColorStop(.05,'#793e1a08');wall.addColorStop(.53,'#ffeda212');wall.addColorStop(1,'#45190e30')
    g.fillStyle=wall;g.fillRect(a,0,b-a,c.height)
  }
  return c.toDataURL('image/jpeg',.87)
}

