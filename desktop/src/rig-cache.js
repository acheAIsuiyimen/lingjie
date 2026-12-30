import * as T from 'three'
// Optional, exact copy of the offline bind pose. Leave the source GLB and
// its material, joint arrangement and CPU fallback completely independent.
export const MAGIC=0x4c4a5232
export const rigCode=id=>id[0]==='M'?320+Number(id.slice(1)):Number(id.slice(1))
export function imprint(g){
 const p=g.attributes.position
 let key=2147483647
 for(let i=0;i<p.count;i+=113)key=Math.imul(key^Math.round(p.getX(i)*1e5),16777619)
 return key>>>0
}
export function attach(root,id,data){
 let g,n=0
 root.traverse(o=>{if(o.isMesh){n++;g=o.geometry}})
 if(n!==1||data.byteLength<16)return false
 const [magic,count,code,key]=new Uint32Array(data,0,4)
 if(magic!==MAGIC||count!==g.attributes.position.count||code!==rigCode(id)||data.byteLength!==16+25*count||imprint(g)!==key)return false
 g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(data,16,count*4),4))
 g.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(data,16+count*8,count*4),4))
 g.setAttribute('openness',new T.BufferAttribute(new Uint8Array(data,16+count*24,count),1,true))
 g.userData.prebound=true
 return true
}
export async function binding(id){
 if(!/^(C0[1-6]|M0[1-5])$/.test(id)||!globalThis.DecompressionStream)return null
 try{
  const res=await fetch('assets/lod/bind-'+id+'.vol')
  if(!res.ok)return null
  const stream=res.body.pipeThrough(new DecompressionStream('gzip'))
  return await new Response(stream).arrayBuffer()
 }catch{return null}
}
