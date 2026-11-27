import test from 'node:test'
import assert from 'node:assert/strict'
import { G2Journey } from '../src/g2-journey.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'
import { buildEvidenceReceipt } from '../src/evidence.js'
import { requireReadyNano } from '../src/nano-readiness.js'
import { runOnDeviceReview, sanitizeDeviceObservation } from '../src/on-device-workflow.js'
import { journeySteps } from '../src/workspace-ui.js'
async function prepare(){const journey=new G2Journey();await journey.runLocal(async()=>extractDeterministicGraph());const review=await journey.prepareReview({sourceText:SYNTHETIC_GRAPH_DOCUMENT});return{journey,review}}
function fake(review,{source='on_device',text,init=async()=>{},generate}={}){
 const calls={init:0,generate:0,prompt:null,signal:null},edge=review.safeGraph.edges[0]
 const result={response:{inferenceSource:source,text:()=>text??JSON.stringify({source:edge.source,relationship:edge.type,target:edge.target,explanation:'Explicit synthetic edge.'})}}
 const createModel=async options=>{calls.signal=options.signal;return{provenance:'MOCK',model:{initializeDeviceModel:async progress=>{calls.init++;await init(progress)},generateContent:async prompt=>{calls.generate++;calls.prompt=prompt;return generate?generate(prompt):result}}}}
 return{calls,createModel}
}
const available=async()=>'available'
test('mock local reasoning completes the graph journey without cloud or relabeling deterministic extraction',async()=>{
 const{journey,review}=await prepare(),f=fake(review);journey.beginOnDevice()
 const run=await runOnDeviceReview({review,createModel:f.createModel,readiness:available}),receipt=journey.completeOnDevice(run),exported=buildEvidenceReceipt({receipt,route:'ON_DEVICE'})
 assert.equal(journey.state,'LOCAL_AI_DONE');assert.equal(receipt.localProvenance,'DETERMINISTIC_LOCAL');assert.equal(receipt.onDevice.provenance,'MOCK');assert.notEqual(receipt.onDevice.state,'VERIFIED_ON_DEVICE')
 assert.equal(receipt.egressAttempts,0);assert.equal(receipt.cloudPayloadSent,false);assert.equal(receipt.localEdge.source,'Alice Alder')
 assert.equal(f.calls.init,1);assert.equal(f.calls.generate,1);assert.ok(f.calls.prompt.includes(review.outgoingPayload));assert.ok(!f.calls.prompt.includes('Alice Alder'))
 assert.equal(journey.review.outgoingPayload,review.outgoingPayload);assert.equal(journey.payloadHash,review.payloadHash)
 assert.equal(exported.onDevice.modelVersion,'UNVERIFIED');assert.equal(exported.onDevice.offlineProof,'NOT_ESTABLISHED');assert.ok(!JSON.stringify(exported).includes('Alice Alder'))
 assert.throws(()=>journey.beginOnDevice(),{code:'LOCAL_ATTEMPT_NOT_ALLOWED'})
})
for(const state of ['downloadable','downloading','unavailable','unknown'])test('simulated '+state+' readiness never constructs a model',async()=>{
 const{journey,review}=await prepare();journey.beginOnDevice();let factories=0
 await assert.rejects(runOnDeviceReview({review,createModel:async()=>{factories++;throw Error()},readiness:()=>requireReadyNano({availability:async()=>state})}),error=>{journey.failOnDevice(error.observation);assert.equal(error.observation.generationAttempts,0);assert.equal(error.observation.state,state.startsWith('download')?'DOWNLOAD_REQUIRED':state==='unavailable'?'UNAVAILABLE':'BLOCKED');return true})
 assert.equal(factories,0);assert.equal(journey.state,'REVIEW');assert.equal(journey.review.outgoingPayload,review.outgoingPayload);assert.throws(()=>journey.beginOnDevice(),{code:'LOCAL_ATTEMPT_NOT_ALLOWED'});assert.equal(journey.denyConsent().egressAttempts,0)
})
test('mutated review fails before model construction',async()=>{const{review}=await prepare();let count=0;await assert.rejects(runOnDeviceReview({review:{...review,outgoingPayload:review.outgoingPayload+' '},readiness:available,createModel:async()=>{count++}}),{code:'LOCAL_REVIEW_HASH_MISMATCH'});assert.equal(count,0)})
test('initialization timeout aborts and never generates',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const{review}=await prepare(),f=fake(review,{init:()=>new Promise(()=>{})})
 const pending=runOnDeviceReview({review,createModel:f.createModel,readiness:available,timeoutMs:80})
 while(f.calls.init===0)await new Promise(setImmediate)
 const rejected=assert.rejects(pending,{code:'ON_DEVICE_TIMEOUT'})
 t.mock.timers.tick(80);await rejected
 assert.equal(f.calls.init,1);assert.equal(f.calls.generate,0);assert.equal(f.calls.signal.aborted,true)
})
test('late factory cannot initialize after timeout',async()=>{const{review}=await prepare();let count=0,release;const pending=new Promise(resolve=>release=resolve);await assert.rejects(runOnDeviceReview({review,readiness:available,timeoutMs:40,createModel:async()=>{await pending;return{provenance:'MOCK',model:{initializeDeviceModel:()=>count++}}}}),{code:'ON_DEVICE_TIMEOUT'});release();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(count,0)})
test('explicit cancellation never retries an in-flight model',async()=>{const{review}=await prepare(),controller=new AbortController(),f=fake(review,{generate:()=>{controller.abort();return new Promise(()=>{})}});await assert.rejects(runOnDeviceReview({review,createModel:f.createModel,readiness:available,signal:controller.signal}),{code:'ON_DEVICE_CANCELLED'});assert.equal(f.calls.generate,1);assert.equal(f.calls.signal.aborted,true)})
test('unexpected download progress stops without a generation',async()=>{const{review}=await prepare(),f=fake(review,{init:async callback=>callback(.1)});await assert.rejects(runOnDeviceReview({review,createModel:f.createModel,readiness:available}),{code:'NANO_DOWNLOAD_REQUIRES_APPROVAL'});assert.equal(f.calls.generate,0);assert.equal(f.calls.signal.aborted,true)})
for(const source of ['in_cloud',null])test('simulated '+source+' source cannot become verified local inference',async()=>{
 const{journey,review}=await prepare();journey.beginOnDevice();const f=fake(review,{source})
 await assert.rejects(runOnDeviceReview({review,createModel:f.createModel,readiness:available}),error=>{journey.failOnDevice(error.observation);assert.equal(error.code,'ON_DEVICE_SOURCE_UNCONFIRMED');return true})
 assert.equal(journey.state,source==='in_cloud'?'BLOCKED_BY_GUARD':'REVIEW');if(source==='in_cloud')assert.equal(journey.receipt.cloudPayloadSent,null)
})
test('ungrounded local output is rejected and omitted from receipts',async()=>{
 const{journey,review}=await prepare();journey.beginOnDevice();const f=fake(review,{text:'{"source":"PERSON_002","relationship":"FOUNDED","target":"COMPANY_002","explanation":"Alice Alder private"}'})
 const run=await runOnDeviceReview({review,createModel:f.createModel,readiness:available});assert.throws(()=>journey.completeOnDevice(run),{code:'ON_DEVICE_RESPONSE_INVALID'});journey.failOnDevice(journey.onDeviceObservation)
 assert.equal(journey.state,'REVIEW');assert.equal(journey.onDeviceObservation.responseValidation,'INVALID');const result=buildEvidenceReceipt({receipt:journey.denyConsent(),route:'LOCAL_ONLY'});assert.ok(!JSON.stringify(result).includes('Alice Alder'));assert.equal(result.egressAttempts,0)
})
test('cloud sending cannot race an in-flight local model',async()=>{const{journey}=await prepare();journey.beginOnDevice();let sent=0;await assert.rejects(journey.approveAndSend({approved:true,sender:async()=>sent++}),{code:'INVALID_JOURNEY_STATE'});assert.throws(()=>journey.denyConsent(),{code:'INVALID_JOURNEY_STATE'});assert.equal(sent,0)})
test('provider errors are sanitized and never retried',async()=>{const{review}=await prepare();let count=0;await assert.rejects(runOnDeviceReview({review,readiness:available,createModel:async()=>({provenance:'MOCK',model:{initializeDeviceModel:async()=>{},generateContent:async()=>{count++;throw Error('Alice Alder private payload')}}})}),error=>{assert.equal(error.code,'ON_DEVICE_RUNTIME_ERROR');assert.ok(!JSON.stringify(error).includes('Alice Alder'));return true});assert.equal(count,1)})
test('metadata cannot manufacture Nano 4, offline proof or SDK success',()=>{const value=sanitizeDeviceObservation({state:'VERIFIED_ON_DEVICE',provenance:'SDK_REPORTED',inferenceSource:'on_device',responseValidation:'VALIDATED',initialized:false,generationAttempts:0,modelVersion:'Nano 4',offlineProof:'PASS',rawResponse:'Alice Alder',token:'private'});assert.equal(value.state,'BLOCKED');assert.equal(value.modelVersion,'UNVERIFIED');assert.equal(value.offlineProof,'NOT_ESTABLISHED');assert.ok(!JSON.stringify(value).includes('Alice Alder'));assert.equal(value.token,undefined)})
test('local-model steps never mark cloud authorized or complete',()=>{for(const state of ['LOCAL_AI_RUNNING','LOCAL_AI_DONE'])assert.equal(journeySteps(state)[2].status,'complete');assert.equal(journeySteps('LOCAL_AI_RUNNING')[1].status,'current');assert.equal(journeySteps('LOCAL_AI_RUNNING')[3].status,'pending');assert.equal(journeySteps('LOCAL_AI_DONE')[3].status,'complete');assert.equal(journeySteps('LOCAL_AI_DONE')[4].status,'pending');assert.equal(journeySteps('LOCAL_AI_DONE','NOT_CHECKED',0,true)[4].status,'current')})
test('export strips hostile local metadata from both the nested observation and top-level source',()=>{const result=buildEvidenceReceipt({receipt:{payloadHash:'a'.repeat(64),onDevice:{inferenceSource:'ALICE_ALDER_SECRET',provenance:'ALICE_ALDER_SECRET',requestId:'ALICE_ALDER_SECRET',failureCode:'ALICE_ALDER_SECRET'}},route:'LOCAL_ONLY'});assert.equal(result.inferenceSource,null);assert.ok(!JSON.stringify(result).includes('ALICE_ALDER_SECRET'))})
test('local inference cannot erase unknown delivery from an earlier mocked cloud failure',async()=>{const{journey}=await prepare();await assert.rejects(journey.approveAndSend({approved:true,sender:async()=>{throw Object.assign(Error('synthetic'),{status:503})}}));await journey.prepareRetryReview();assert.throws(()=>journey.beginOnDevice(),{code:'LOCAL_ATTEMPT_NOT_ALLOWED'});const receipt=journey.denyConsent();assert.equal(receipt.egressAttempts,1);assert.equal(receipt.cloudPayloadSent,null);assert.equal(receipt.delivery,'UNKNOWN_ON_FAILURE')})
