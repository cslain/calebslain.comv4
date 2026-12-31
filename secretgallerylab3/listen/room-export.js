// The same v2 codec serves the keyboard, Lab and the portable instrument.
// Reading a bank here must never trigger a link import, audition or recovery.
window.RoomExport=(()=>{
 const mix=window.PianoMix
 const names={
  carriage:'Traincar','peabody-library':'Peabody Library','grand-central':'Grand Central',
  beach:'Beach','ice-shelf':'Ice Shelf',subway:'Subway Station',inchindown:'Inchindown',
  'glass-choir':'Glass Choir','event-horizon':'Event Horizon','wire-room':'Wires'
 }
 function profile(bank,source,stamp=0){
  const encoded=mix.encode(bank)
  const rooms=Object.fromEntries(Object.entries(names).map(([id,name])=>{
   const {wet,air,mic}=bank.get(id)
   return [id,{name,wet,air,airLabel:mix.airTitle(id),mic,micMetres:mix.metres(mic)}]
  }))
  const date=new Date(Number(stamp))
  return {format:'no-wrong-notes.rooms',version:1,source,
   ...(+date>0?{savedAt:date.toISOString()}:{}),
   mix:encoded,units:{wet:'Reverb % (0–200)',air:'Ambience or echoes % (0–200)',mic:'Mic position (0–100)',micMetres:'Distance in metres'},
   rooms}
 }
 function reference(){
  const bank=new Map(Object.keys(names).map(id=>[id,mix.defaults(id)]))
  bank.get('event-horizon').wet=200
  return profile(bank,'Gallery defaults with Event Horizon at 200% reverb. Other browser edits are unknown.')
 }
 function saved(){
  const results=[]
  const read=key=>{try{return localStorage.getItem(key)}catch{return null}}
  function add(bank,label,at){
   if(!bank)return
   const rec=profile(bank,label,at)
   if(!results.some(p=>p.mix===rec.mix))results.push(rec)
  }
  add(mix.read(mix.piano),'Applied piano',read(mix.piano+':edited'))
  add(mix.read(mix.draft),'Piano Lab draft',read(mix.draft+':edited'))
  try{
   const last=JSON.parse(read(mix.piano+':horizon200'))
   add(mix.decode(last?.mix),'Event Horizon backup',last?.at)
  }catch{}
  const previous=mix.originals()
  add(previous[1],'Prior piano')
  add(previous[0],'Prior Lab draft')
  return results
 }
 function download(record){
  const file=new Blob([JSON.stringify(record,null,2)+'\n'],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='No-Wrong-Notes-Rooms.json'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 return {profile,reference,saved,download}
})()
