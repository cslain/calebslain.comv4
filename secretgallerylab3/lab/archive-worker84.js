import {Scene} from '/calebslain.comv4/secretgallerylab3/vendor/three.module.min.js'
import {makeAncient} from './ancient84.js?v=92'
self.onmessage=({data:{variant,seed,lights}})=>{
 const packed=makeAncient({scene:new Scene(),variant,batch:{seed,lights,art:[]}})
 const transfer=[]
 for(const m of packed.meshes){
  for(const [array] of Object.values(m.attrs))transfer.push(array.buffer)
  if(m.index)transfer.push(m.index.buffer)
  if(m.bounds)transfer.push(m.bounds.buffer)
 }
 self.postMessage(packed,transfer)
}
