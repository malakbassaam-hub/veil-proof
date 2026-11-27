import test from 'node:test'
import assert from 'node:assert/strict'
import { createG2CloudSender } from '../src/g2-cloud.js'
import { G2Journey } from '../src/g2-journey.js'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { ConsentRouter } from '../src/consent-router.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const never=()=>new Promise(()=>{})

test('deadline bounds an adapter that never settles or observes AbortSignal',async()=>{
 let calls=0,forwarded;const send=createG2CloudSender({reviewedPayload:'synthetic',timeoutMs:25,model:{generateContent:(p,o)=>{calls++;forwarded=o.signal;return never()}}})
 await assert.rejects(Promise.race([send('synthetic'),delay(1000).then(()=>{throw Error('DEADLINE_NOT_ENFORCED')})]),{code:'CLOUD_REQUEST_TIMEOUT'})
 assert.equal(calls,1);assert.equal(forwarded.aborted,true)
})
test('cancellation settles even while a provider ignores the forwarded signal',async()=>{
 const c=new AbortController();let calls=0,forwarded;const send=createG2CloudSender({reviewedPayload:'synthetic',signal:c.signal,timeoutMs:1000,model:{generateContent:(p,o)=>{calls++;forwarded=o.signal;return never()}}})
 const pending=send('synthetic');c.abort('private cancellation detail');await assert.rejects(pending,e=>e.code==='CLOUD_CANCELLED'&&!e.message.includes('private'));assert.equal(forwarded.aborted,true);assert.equal(calls,1)
})
test('late adapter success cannot promote a timed-out consented journey to CLOUD_DONE',async()=>{
 const router=new ConsentRouter(),boundary=new CloudEgressBoundary({router}),journey=new G2Journey({router,boundary});await journey.runLocal(async()=>extractDeterministicGraph());const review=await journey.prepareReview({sourceText:SYNTHETIC_GRAPH_DOCUMENT});let release,calls=0
 const send=createG2CloudSender({reviewedPayload:review.outgoingPayload,timeoutMs:25,model:{generateContent:()=>{calls++;return new Promise(r=>release=r)}}})
 await assert.rejects(journey.approveAndSend({approved:true,sender:send}),{code:'CLOUD_REQUEST_TIMEOUT'});release({response:{inferenceSource:'in_cloud',text:()=>'{}'}});await delay(5)
 assert.equal(journey.state,'CLOUD_ERROR');assert.equal(calls,1);const [audit]=boundary.getAuditLog();assert.equal(audit.metadata.delivery,'UNKNOWN_ON_FAILURE');assert.equal(audit.metadata.retryEligible,false);assert.equal(audit.metadata.totalAttempts,1);assert.equal(audit.payloadHash,review.payloadHash)
})
test('completed responses clear the deadline and leave no later abort',async()=>{
 let forwarded;const result={response:{text:()=>'{}'}},send=createG2CloudSender({reviewedPayload:'synthetic',timeoutMs:25,model:{generateContent:(p,o)=>{forwarded=o.signal;return result}}});assert.equal(await send('synthetic'),result);await delay(45);assert.equal(forwarded.aborted,false)
})
test('HTTP failure stays unchanged and does not cause a second adapter invocation',async()=>{
 const error=Object.assign(Error('synthetic HTTP 503'),{status:503});let calls=0;const send=createG2CloudSender({reviewedPayload:'synthetic',model:{generateContent:()=>{calls++;throw error}}});await assert.rejects(send('synthetic'),e=>e===error);assert.equal(calls,1)
})
test('synchronous cancellation plus adapter exception has no orphan rejection',async()=>{
 const c=new AbortController();const send=createG2CloudSender({reviewedPayload:'synthetic',signal:c.signal,model:{generateContent:()=>{c.abort();throw Error('synthetic adapter failure')}}});await assert.rejects(send('synthetic'));await delay(5)
})
