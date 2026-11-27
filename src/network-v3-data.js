// Authored synthetic evidence, not model extraction and never a consent/cloud payload.
import { validateEvidenceBackedGraph } from './graph-schema.js'
import { pseudonymizeGraph, rehydratePseudonymizedGraph } from './graph-preparation.js'

const people=['Asha Vale','Bela Quinn','Cora Linden','Dario Reed','Elin Marsh','Farid Lane','Gita North','Hugo Park','Iris Nash','Jules Sage','Kira Wren','Luca Finch']
const companies=['Aster Labs','Brio Works','Cobalt Studio','Delta Systems','Ember Research','Fjord Logistics','Grove Advisory','Harbor Design']
const claims=[],sentences=[]
function record(source,target,type,evidence){claims.push({source,target,type,evidence,confidence:'explicit'});if(!sentences.includes(evidence))sentences.push(evidence)}
for(let i=0;i<4;i++){
 const evidence=people[i]+' founded '+companies[i]+' and owns '+[60,55,70,65][i]+'% of its shares.'
 record(people[i],companies[i],'FOUNDED',evidence);record(people[i],companies[i],'OWNS',evidence)
}
for(let i=0;i<4;i++)record(people[i+4],companies[i],i<2?'CFO_OF':'MANAGING_DIRECTOR_OF',people[i+4]+(i<2?' serves as chief financial officer of ':' is managing director of ')+companies[i]+'.')
for(const [actor,a,b]of [[8,0,1],[9,2,3]]){
 const evidence=people[actor]+' introduced '+people[a]+' to '+people[b]+' at the recorded project briefing.'
 record(people[actor],people[a],'INTRODUCED',evidence);record(people[actor],people[b],'INTRODUCED',evidence)
}
for(const [person,org]of [[10,0],[10,1],[11,2],[11,3]])record(people[person],companies[org],'AUDITED',people[person]+' audited '+companies[org]+' for FY2025.')
const transfers=[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6],[3,7],[3,0],[4,5],[5,6],[6,7],[7,4]]
transfers.forEach(([a,b],i)=>record(companies[a],companies[b],'PAID',companies[a]+' paid '+companies[b]+' $'+(12000+i*1500)+' for invoice '+(204+i)+' on 2026-03-'+String(10+i).padStart(2,'0')+'.'))
export const NETWORK_V3_SOURCE=['Fictional evidence review / Aster Consortium / Case 02.',...sentences,'Asha Vale and Luca Finch attended the same public event. No communication, transaction or association between them was recorded.'].join('\n')
const entities=[...people.map(label=>({label,type:'PERSON',evidence:sentences.find(s=>s.includes(label))})),...companies.map(label=>({label,type:'COMPANY',evidence:sentences.find(s=>s.includes(label))}))]
export const NETWORK_V3_EXTRACTION=Object.freeze({entities:Object.freeze(entities.map(Object.freeze)),relationships:Object.freeze(claims.map(Object.freeze))})
export const NETWORK_V3_PROVENANCE='AUTHORED_SYNTHETIC / SCHEMA_AND_CLAIM_VALIDATED / NO_MODEL'
export function supportsV3Claim({relationship:r,sourceText}){
 return sourceText===NETWORK_V3_SOURCE&&claims.some(c=>c.source===r.source&&c.target===r.target&&c.type===r.type&&c.evidence===r.evidence)
}
export function createNetworkV3(){
 const validation=validateEvidenceBackedGraph(NETWORK_V3_EXTRACTION,{sourceText:NETWORK_V3_SOURCE,claimSupport:supportsV3Claim})
 if(!validation.valid)throw Error('V3_EVIDENCE_VALIDATION_FAILED')
 const prepared=pseudonymizeGraph(NETWORK_V3_EXTRACTION,{sourceText:NETWORK_V3_SOURCE,claimSupport:supportsV3Claim})
 return {...prepared,localGraph:rehydratePseudonymizedGraph(prepared.safeGraph,prepared.localMapping),validation,sourceText:NETWORK_V3_SOURCE}
}
