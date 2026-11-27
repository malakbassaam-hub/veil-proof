// View-only geometry and filters; never creates or edits graph relations.
export const EVIDENCE_CATEGORIES=Object.freeze({ALL:'All evidence',OWNERSHIP:'Ownership',LEADERSHIP:'Leadership',TRANSFERS:'Transfers',INTRODUCTIONS:'Introductions',ASSURANCE:'Assurance'})
const families={OWNS:'OWNERSHIP',FOUNDED:'OWNERSHIP',CFO_OF:'LEADERSHIP',MANAGING_DIRECTOR_OF:'LEADERSHIP',PAID:'TRANSFERS',INTRODUCED:'INTRODUCTIONS',AUDITED:'ASSURANCE'}
export function networkVisibility(graph,{entityType='ALL',category='ALL'}={}){
 const typed=new Set(graph.nodes.filter(n=>entityType==='ALL'||n.type===entityType).map(n=>n.id))
 const edges=new Set(),participating=new Set()
 graph.edges.forEach((e,i)=>{if(typed.has(e.source)&&typed.has(e.target)&&(category==='ALL'||families[e.type]===category)){edges.add(i);participating.add(e.source);participating.add(e.target)}})
 const nodes=category==='ALL'?typed:new Set([...typed].filter(id=>participating.has(id)))
 return {nodes,edges}
}
export function layoutNetworkV3(nodes,edges){
 const positions=new Map(),types=[nodes.filter(n=>n.type==='COMPANY'),nodes.filter(n=>n.type!=='COMPANY')]
 types.forEach((group,ring)=>group.forEach((node,i)=>{
  const angle=-Math.PI/2+i*2*Math.PI/group.length
  positions.set(node.id,{x:780+Math.cos(angle)*(ring?650:320),y:580+Math.sin(angle)*(ring?440:230)})
 }))
 return {positions,width:1560,height:1160}
}
