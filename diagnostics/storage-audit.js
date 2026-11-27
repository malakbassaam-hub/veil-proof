// Read-only audit of this product proof origin after genuine inference. No SDK/model imports.
const nonce=new URL(location.href).searchParams.get('nonce')??''
const r={schema:'veil-proof-post-inference-storage/v1',at:new Date().toISOString(),origin:location.origin,localStorageEntries:localStorage.length,indexedDBDatabases:0,indexedDBRecords:0,metadataOnlyRecords:0,unexpectedRecords:0,graphMarkerMatches:0,scope:'Persistent localStorage/IndexedDB shared with the genuine product proof origin. A fresh audit tab cannot inspect the earlier tab sessionStorage or native model memory. No stored values exported.'}
const databases=await indexedDB.databases()
const request=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('STORAGE_INSPECTION_FAILED'))})
for(const database of databases){
 r.indexedDBDatabases++
 const db=await request(indexedDB.open(database.name))
 for(const name of db.objectStoreNames){
  const values=await request(db.transaction(name,'readonly').objectStore(name).getAll())
  for(const value of values){
   r.indexedDBRecords++
   const encoded=JSON.stringify(value)
   if(/PERSON_\d|COMPANY_\d|"(?:nodes|edges|outgoingPayload|localGraph|rehydrationMap)"/.test(encoded))r.graphMarkerMatches++
   const heartbeat=database.name==='firebase-heartbeat-database'&&name==='firebase-heartbeat-store'&&value&&Object.keys(value).every(k=>['heartbeats','lastSentHeartbeatDate'].includes(k))&&Array.isArray(value.heartbeats)&&value.heartbeats.every(x=>Object.keys(x).every(k=>['date','agent'].includes(k))&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&typeof x.agent==='string'&&x.agent.startsWith('fire-'))
   if(heartbeat)r.metadataOnlyRecords++;else r.unexpectedRecords++
  }
 }
 db.close()
}
r.pass=r.localStorageEntries===0&&r.unexpectedRecords===0&&r.graphMarkerMatches===0
document.body.textContent=JSON.stringify(r,null,2)
const authorization=await(await fetch('/authorize?nonce='+encodeURIComponent(nonce))).json()
if(!authorization.allowed)throw Error('AUDIT_AUTHORIZATION_MISSING')
await fetch('/storage-capture?nonce='+encodeURIComponent(nonce),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r)})
document.title='VEIL PROOF P0 - STORAGE AUDIT SAVED'
