import assert from 'node:assert/strict'
import test from 'node:test'
import {layoutGraph,routeGraphEdge} from '../src/graph-view.js'

test('graph layout keeps every real node finite, distinct and within its canvas, including dense inputs',()=>{
 for(const count of [0,1,7,9,24,40])for(const companiesOnly of [false,true]){
  const nodes=Array.from({length:count},(_,i)=>({id:'N'+i,type:companiesOnly||i%3===0?'COMPANY':'PERSON'})),before=JSON.stringify(nodes)
  const {positions,width,height}=layoutGraph(nodes)
  assert.equal(positions.size,count);assert.equal(JSON.stringify(nodes),before)
  for(const n of nodes){const p=positions.get(n.id);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(p.x>=70&&p.x<=width-70&&p.y>=32&&p.y<=height-32)}
  for(let a=0;a<count;a++)for(let b=a+1;b<count;b++){const p=positions.get(nodes[a].id),q=positions.get(nodes[b].id);assert.ok(Math.abs(p.x-q.x)>=140||Math.abs(p.y-q.y)>=64,'node cards must not overlap')}
 }
})
test('a changed real graph receives a fresh complete layout without retaining deleted nodes',()=>{
 const first=[{id:'P1',type:'PERSON'},{id:'C1',type:'COMPANY'}],next=[{id:'P2',type:'PERSON'},{id:'C1',type:'COMPANY'},{id:'C2',type:'COMPANY'}]
 const a=layoutGraph(first),b=layoutGraph(next)
 assert.equal(a.positions.has('P1'),true);assert.equal(b.positions.has('P1'),false)
 assert.deepEqual([...b.positions.keys()].sort(),next.map(n=>n.id).sort())
})

test('a directed edge routes around an unrelated intermediate node card',()=>{
 const positions=new Map([['A',{x:300,y:445}],['B',{x:225,y:85}],['OBSTACLE',{x:300,y:265}]])
 const r=routeGraphEdge({source:'A',target:'B',type:'INTRODUCED'},positions,35,900,530)
 for(let i=1;i<40;i++){const t=i/40,x=(1-t)**2*r.sx+2*(1-t)*t*r.cx+t*t*r.tx,y=(1-t)**2*r.sy+2*(1-t)*t*r.cy+t*t*r.ty;assert.ok(Math.abs(x-300)>=70||Math.abs(y-265)>=32,'edge must not pass through unrelated card')}
 assert.ok(r.sy<445&&r.ty>85,'endpoints retain source-to-target direction')
 assert.equal(positions.size,3)
})
