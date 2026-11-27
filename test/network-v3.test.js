import test from 'node:test'
import assert from 'node:assert/strict'
import {NETWORK_V3_SOURCE,NETWORK_V3_EXTRACTION,createNetworkV3,supportsV3Claim} from '../src/network-v3-data.js'
import {networkVisibility,layoutNetworkV3} from '../src/network-v3-model.js'
import {validateEvidenceBackedGraph} from '../src/graph-schema.js'
const valid=graph=>validateEvidenceBackedGraph(graph,{sourceText:NETWORK_V3_SOURCE,claimSupport:supportsV3Claim}).valid
test('V3 has exactly 20 meaningful entities and 32 evidence-validated directed relations',()=>{
 const g=createNetworkV3();assert.equal(g.validation.valid,true);assert.equal(g.safeGraph.nodes.length,20);assert.equal(g.safeGraph.edges.length,32)
 assert.equal(g.safeGraph.nodes.filter(n=>n.type==='PERSON').length,12);assert.equal(g.safeGraph.nodes.filter(n=>n.type==='COMPANY').length,8)
 for(const n of g.safeGraph.nodes)assert.ok(g.safeGraph.edges.some(e=>e.source===n.id||e.target===n.id))
 for(const r of NETWORK_V3_EXTRACTION.relationships)assert.ok(NETWORK_V3_SOURCE.includes(r.evidence))
})
test('V3 does not infer a relationship from the co-occurrence decoy',()=>{
 const graph=structuredClone(NETWORK_V3_EXTRACTION);graph.relationships.push({source:'Asha Vale',target:'Luca Finch',type:'INTRODUCED',confidence:'explicit',evidence:NETWORK_V3_SOURCE.split('\n').at(-1)})
 assert.equal(valid(graph),false)
})
test('V3 rejects reversed ownership even when the original excerpt is copied',()=>{
 const graph=structuredClone(NETWORK_V3_EXTRACTION);[graph.relationships[1].source,graph.relationships[1].target]=[graph.relationships[1].target,graph.relationships[1].source]
 assert.equal(valid(graph),false)
})
test('V3 rejects an invented relation between otherwise known entities',()=>{
 const graph=structuredClone(NETWORK_V3_EXTRACTION);graph.relationships[0].target='Brio Works';assert.equal(valid(graph),false)
})
test('V3 claim validation is bound to its exact reviewed source',()=>{
 assert.equal(supportsV3Claim({relationship:NETWORK_V3_EXTRACTION.relationships[0],sourceText:NETWORK_V3_SOURCE+' Altered.'}),false)
})
test('V3 uses the original pseudonymization and local rehydration contracts',()=>{
 const g=createNetworkV3(),serialized=JSON.stringify(g.safeGraph)
 for(const n of NETWORK_V3_EXTRACTION.entities)assert.ok(!serialized.includes(n.label))
 assert.deepEqual(g.localGraph.nodes.map(n=>n.label),NETWORK_V3_EXTRACTION.entities.map(n=>n.label))
 assert.deepEqual(g.localGraph.edges.map(e=>[e.source,e.type,e.target,e.evidence]),NETWORK_V3_EXTRACTION.relationships.map(e=>[e.source,e.type,e.target,e.evidence]))
})
test('V3 reviewed fixture cannot be mutated through public exports',()=>{
 assert.throws(()=>{NETWORK_V3_EXTRACTION.relationships[0].type='PAID'},TypeError)
})
test('V3 layout is deterministic and every card has finite non-overlapping geometry',()=>{
 const g=createNetworkV3(),a=layoutNetworkV3(g.safeGraph.nodes,g.safeGraph.edges),b=layoutNetworkV3(g.safeGraph.nodes,g.safeGraph.edges)
 assert.deepEqual(a,b);const points=[...a.positions.values()]
 for(const p of points){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(p.x>=84&&p.x<=a.width-84&&p.y>=40&&p.y<=a.height-40)}
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert.ok(Math.abs(points[i].x-points[j].x)>=188||Math.abs(points[i].y-points[j].y)>=100)
})
test('V3 transfer filter emphasizes exactly the twelve supported company payments',()=>{
 const g=createNetworkV3().safeGraph,v=networkVisibility(g,{category:'TRANSFERS'});assert.equal(v.nodes.size,8);assert.equal(v.edges.size,12);for(const i of v.edges)assert.equal(g.edges[i].type,'PAID')
})
test('V3 person and organization filters never invent cross-category edges',()=>{
 const g=createNetworkV3().safeGraph,p=networkVisibility(g,{entityType:'PERSON'}),c=networkVisibility(g,{entityType:'COMPANY'})
 assert.equal(p.nodes.size,12);assert.equal(p.edges.size,4);assert.equal(c.nodes.size,8);assert.equal(c.edges.size,12)
 for(const i of p.edges)assert.equal(g.edges[i].type,'INTRODUCED')
})
test('V3 empty filter intersection is explicit and leaves evidence unchanged',()=>{
 const g=createNetworkV3().safeGraph,before=JSON.stringify(g),v=networkVisibility(g,{entityType:'PERSON',category:'TRANSFERS'})
 assert.equal(v.nodes.size,0);assert.equal(v.edges.size,0);assert.equal(JSON.stringify(g),before)
})
test('V3 all evidence restores the complete validated graph without mutation',()=>{
 const g=createNetworkV3().safeGraph,before=JSON.stringify(g);networkVisibility(g,{category:'ASSURANCE'});const v=networkVisibility(g)
 assert.equal(v.nodes.size,20);assert.equal(v.edges.size,32);assert.equal(JSON.stringify(g),before)
})
