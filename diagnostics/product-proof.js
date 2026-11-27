// Actual product UI proof. Pass-through observers call the original SDK/native methods unchanged.
import '../src/main.js'
import { GenerativeModel, InferenceMode } from 'firebase/ai'
import { nanoTextOptions, requireReadyNano } from '../src/nano-readiness.js'
import { computePayloadHash } from '../src/privacy-guard.js'

const query=new URL(location.href).searchParams
const state={schema:'veil-proof-product-nano-proof/v1',at:new Date().toISOString(),verdict:'NOT_RUN',sdkInitializations:[],sdkGenerations:[],nativeCreates:[],nativePrompts:[],productRuns:[],network:{},scope:'Real product UI + original SDK/native calls; no mocked generation, cloud authorization, download, flags or profile changes. Offline scope must be assessed independently.'}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const stage=text=>{document.title='VEIL PROOF P0 - '+text;banner.textContent='AUTHORIZED LOCAL PROOF / '+text}
const banner=document.createElement('aside');banner.id='p0-proof-banner';banner.style.cssText='padding:16px;background:#182641;color:#F3F7FF;font:15px system-ui;border-bottom:2px solid #799BFF';document.body.prepend(banner)
const safeError=e=>({name:['FirebaseError','TypeError','AbortError','NotAllowedError','NotSupportedError','InvalidStateError','UnknownError'].includes(e?.name)?e.name:'Error',code:/^[A-Z][A-Z0-9_]{1,79}$/.test(e?.code??'')?e.code:null})
const wait=async fn=>{const deadline=Date.now()+240000;while(Date.now()<deadline){if(fn())return;await pause(50)}throw Object.assign(Error(),{code:'PRODUCT_STATE_TIMEOUT'})}
const blobs=new Map(),receipts=[]
const oldUrl=URL.createObjectURL.bind(URL)
URL.createObjectURL=blob=>{const url=oldUrl(blob);blobs.set(url,blob);return url}
const oldClick=HTMLAnchorElement.prototype.click
HTMLAnchorElement.prototype.click=function(){if(this.download.startsWith('veil-proof-evidence-')&&blobs.has(this.href)){void blobs.get(this.href).text().then(text=>receipts.push(JSON.parse(text)));return}return Reflect.apply(oldClick,this,arguments)}
const instances=new WeakMap();let instanceCount=0
const idFor=model=>{if(!instances.has(model))instances.set(model,'sdk-instance-'+(++instanceCount));return instances.get(model)}
const initialize=GenerativeModel.prototype.initializeDeviceModel
GenerativeModel.prototype.initializeDeviceModel=async function(){const entry={instance:idFor(this),at:new Date().toISOString(),onlyOnDevice:this.chromeAdapter?.mode===InferenceMode.ONLY_ON_DEVICE,resolved:false};state.sdkInitializations.push(entry);try{const result=await Reflect.apply(initialize,this,arguments);entry.resolved=true;return result}catch(e){entry.error=safeError(e);throw e}}
const generate=GenerativeModel.prototype.generateContent
GenerativeModel.prototype.generateContent=async function(request){const entry={instance:idFor(this),at:new Date().toISOString(),inputHash:await computePayloadHash(typeof request==='string'?request:JSON.stringify(request)),navigatorOnline:navigator.onLine};state.sdkGenerations.push(entry);try{const result=await Reflect.apply(generate,this,arguments);entry.inferenceSource=result.response.inferenceSource??null;entry.responseKeys=Object.keys(result.response);entry.modelVersion=typeof result.response.modelVersion==='string'&&/^[a-z0-9_.-]{1,80}$/i.test(result.response.modelVersion)?result.response.modelVersion:null;const text=result.response.text();entry.outputHash=await computePayloadHash(text);try{const p=JSON.parse(text),g=JSON.parse(document.querySelector('#journey-graph').textContent);if(g.edges.some(e=>e.source===p.source&&e.target===p.target&&e.type===p.relationship))entry.output={source:p.source,relationship:p.relationship,target:p.target}}catch{}return result}catch(e){entry.error=safeError(e);throw e}}
if(typeof globalThis.LanguageModel?.create==='function'){
 const nativeCreate=globalThis.LanguageModel.create
 state.nativeCreateWasNative=/native code/.test(Function.prototype.toString.call(nativeCreate))
 globalThis.LanguageModel.create=async function(){const entry={at:new Date().toISOString(),navigatorOnline:navigator.onLine,created:false};state.nativeCreates.push(entry);try{const session=await Reflect.apply(nativeCreate,this,arguments);entry.created=true;const prompt=session.prompt;session.prompt=async function(input){const item={at:new Date().toISOString(),navigatorOnline:navigator.onLine};state.nativePrompts.push(item);try{const text=await Reflect.apply(prompt,this,arguments);item.outputHash=await computePayloadHash(text);item.returnedText=true;return text}catch(e){item.error=safeError(e);throw e}};return session}catch(e){entry.error=safeError(e);throw e}}
}
async function capture(){
 state.finishedAt=new Date().toISOString()
 if(query.get('offline')==='wait'&&!navigator.onLine){stage('COMPLETE - RESTORE ONLINE TO SAVE');while(!navigator.onLine)await pause(250)}
 location.href='/capture?nonce='+encodeURIComponent(query.get('nonce')??'')+'&proof='+encodeURIComponent(JSON.stringify(state))
}
async function run(){
 const authorization=await(await fetch('/authorize?nonce='+encodeURIComponent(query.get('nonce')??''))).json()
 if(!authorization.allowed){stage('NO AUTHORIZATION - NO GENERATION');return}
 state.authorization={scope:'Two independent owner-authorized synthetic product attempts; stop on failure',maximum:2}
 stage('CHECKING EXISTING MODEL')
 try{state.readiness=await requireReadyNano(globalThis.LanguageModel,30000)}catch(e){state.error=safeError(e);state.verdict='BLOCKED_AT_READINESS';await capture();return}
 state.api={present:true,secureContext:isSecureContext,brands:navigator.userAgentData?.brands??[],navigatorOnline:navigator.onLine}
 if(query.get('offline')==='wait'){
  stage('READY FOR DEVTOOLS OFFLINE')
  while(navigator.onLine)await pause(250)
  state.network.navigatorOfflineBeforeInitialization=!navigator.onLine
  try{await fetch('/offline-control',{cache:'no-store'});state.network.offlineControlFailed=false}catch{state.network.offlineControlFailed=true}
 }
 if(query.get('offline')==='wait'&&!state.network.offlineControlFailed)throw Error('OFFLINE_CONTROL_NOT_BLOCKED')
 const policy=document.createElement('meta');policy.httpEquiv='Content-Security-Policy';policy.content="connect-src 'none'; object-src 'none'; frame-src 'none'";document.head.append(policy)
 state.network.pagePolicy='CONNECT_SRC_NONE'
 try{await fetch('/csp-control',{cache:'no-store'});state.network.cspControlFailed=false}catch{state.network.cspControlFailed=true}
 if(!state.network.cspControlFailed)throw Error('CSP_CONTROL_NOT_BLOCKED')
 state.network.scope=query.get('offline')==='wait'?'DEVTOOLS_TAB_NETWORK_OFFLINE_PLUS_PAGE_CSP; OS/browser-component transport not independently disconnected':'PAGE_CSP_ONLY; full offline NOT established'
 for(let trial=1;trial<=2;trial++){
  stage('LOCAL PRODUCT TRIAL '+trial)
  if(trial>1)document.querySelector('#journey-reset').click()
  document.querySelector('#journey-run').click();await wait(()=>document.querySelector('#journey-status').textContent==='REVIEW')
  const run={trial,payloadHash:document.querySelector('#journey-hash').textContent,bytes:new TextEncoder().encode(document.querySelector('#journey-payload').textContent).length,navigatorOnline:navigator.onLine}
  state.productRuns.push(run)
  document.querySelector('#journey-on-device').click()
  await wait(()=>document.querySelector('#journey-status').textContent==='LOCAL_AI_DONE'||['UNAVAILABLE','DOWNLOAD_REQUIRED','BLOCKED'].includes(document.querySelector('#on-device-state').textContent)&&document.querySelector('#journey-on-device-cancel').hidden)
  run.journeyState=document.querySelector('#journey-status').textContent;run.modelState=document.querySelector('#on-device-state').textContent;run.message=document.querySelector('#on-device-progress').textContent
  if(run.journeyState!=='LOCAL_AI_DONE'||run.modelState!=='VERIFIED_ON_DEVICE'){
   if(!document.querySelector('#journey-export').disabled){const prior=receipts.length;document.querySelector('#journey-export').click();await wait(()=>receipts.length>prior);run.receipt=receipts.at(-1)}
   state.verdict='PRODUCT_ATTEMPT_BLOCKED_OR_FAILED';break
  }
  const prior=receipts.length;document.querySelector('#journey-export').click();await wait(()=>receipts.length>prior)
  run.receipt=receipts.at(-1)
  const sourceLabels=['Alice Alder','Ben Brooks','Cara Dune','Devin Frost','Evan Gray','Cedar Labs','Delta Works']
  if(sourceLabels.some(label=>JSON.stringify(run.receipt).includes(label)))throw Error('UNSAFE_RECEIPT_BLOCKED')
  run.validatedOutput={...state.sdkGenerations.at(-1)?.output}
  run.sourceBinding=state.sdkGenerations.at(-1)?.inferenceSource===run.receipt.onDevice?.inferenceSource
  run.promptHashBinding=state.sdkGenerations.at(-1)?.inputHash===run.receipt.onDevice?.promptHash
  run.cloudAttempts=run.receipt.egressAttempts
  document.querySelector('#on-device-inspect').click()
  const graph=JSON.parse(document.querySelector('#journey-graph').textContent),index=graph.edges.findIndex(e=>e.source===run.validatedOutput.source&&e.target===run.validatedOutput.target&&e.type===run.validatedOutput.relationship)
  run.graphSelectionMatchesAnswer=Number(document.querySelector('.graph-relationship[aria-pressed=true]')?.dataset.edgeIndex)===index
  if(!run.sourceBinding||!run.promptHashBinding||run.cloudAttempts!==0||!run.graphSelectionMatchesAnswer)throw Object.assign(Error(),{code:'PRODUCT_PROOF_BINDING_FAILED'})
  state.verdict=trial===2?'TWO_GENUINE_PRODUCT_RESULTS':'ONE_GENUINE_PRODUCT_RESULT'
 }
 await capture()
}
window.__p0Proof=state
if(query.has('nonce'))run().catch(async e=>{state.error=safeError(e);state.verdict='HARNESS_FAILED';try{await capture()}catch{stage('PROOF RETAINED IN PAGE MEMORY')}})
else stage('MANUAL PRODUCT REVIEW - NO AUTO GENERATION')
