// Real pinned SDK, synthetic stalled token provider and an unconditional no-network transport.
// This is a local SDK regression, never live App Check or cloud inference evidence.
import test from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import { initializeAppCheck, CustomProvider } from 'firebase/app-check'
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from '../node_modules/@firebase/ai/dist/esm/index.esm.js'
import { createG2CloudSender } from '../src/g2-cloud.js'

test('pinned SDK waiting for a mocked App Check provider is bounded before any transport',async()=>{
 const originalFetch=globalThis.fetch;let tokenCalls=0,transportCalls=0,observedAborted=false,release,raw,rawSettled=false
 globalThis.fetch=async(_url,options)=>{transportCalls++;observedAborted=options.signal.aborted;throw new DOMException('LOCAL_TEST_TRANSPORT_BLOCKED','AbortError')}
 const app=initializeApp({apiKey:'SYNTHETIC_NOT_A_REAL_KEY',projectId:'synthetic-stalled-provider',appId:'1:123456789:web:synthetic'},'technical-sdk-stall')
 try{
  const gate=new Promise(r=>release=r)
  initializeAppCheck(app,{provider:new CustomProvider({getToken:async()=>{tokenCalls++;await gate;return{token:'synthetic-not-a-valid-attestation',expireTimeMillis:Date.now()+60000}}}),isTokenAutoRefreshEnabled:false})
  const model=getGenerativeModel(getAI(app,{backend:new GoogleAIBackend()}),{mode:InferenceMode.ONLY_IN_CLOUD,inCloudParams:{model:'gemini-3.5-flash-lite'}})
  const sender=createG2CloudSender({reviewedPayload:'synthetic-reviewed',timeoutMs:40,model:{generateContent:(...args)=>{raw=model.generateContent(...args);raw.finally(()=>{rawSettled=true}).catch(()=>{});return raw}}})
  await assert.rejects(sender('synthetic-reviewed'),{code:'CLOUD_REQUEST_TIMEOUT'})
  assert.ok(tokenCalls>=1);assert.equal(transportCalls,0)
  release();await raw.catch(()=>{});assert.equal(transportCalls,1);assert.equal(observedAborted,true)
 }finally{
  release?.();if(raw&&!rawSettled)await raw.catch(()=>{});await deleteApp(app);globalThis.fetch=originalFetch
 }
})
