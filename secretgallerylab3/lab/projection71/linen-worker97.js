import {paintFibre} from './linen-field97.js'
self.onmessage=({data:{job,patch}})=>{
 const stride=job.right-job.left
 paintFibre(job,patch,stride,-job.left-job.bottom*stride)
 self.postMessage(patch,[patch.buffer])
}
