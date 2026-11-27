import { initializeApp } from 'firebase/app'
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from 'firebase/ai'
import { nanoTextOptions, requireReadyNano } from '../src/nano-readiness.js'

const SCHEMA = {type:'object',properties:{agent:{type:'string'},action:{type:'string'},count:{type:'integer'},color:{type:'string'},container:{type:'string'}},required:['agent','action','count','color','container'],additionalProperties:false}
const state = {schema:'veil-proof-nano-diagnostic/v1',recordedAt:new Date().toISOString(),api:null,runs:[],verdict:'UNVERIFIED',offlineProof:'NOT_ESTABLISHED',sdkVersion:'firebase 13.2.0 / @firebase/ai 3.0.0',configuration:'Synthetic local SDK config only; no Firebase App Check initialization or live project credentials',limitations:['A source string alone is not proof.','Native Prompt API has no Firebase inferenceSource property.','Offline proof must come from an independent browser network capture.']}
const output=()=>document.querySelector('#out').textContent=JSON.stringify(state,null,2)
const errorCode=e=>({name:/^[A-Za-z]+Error$/.test(e?.name??'')?e.name:'Error',code:/^[A-Za-z0-9_/-]{1,100}$/.test(e?.code??'')?e.code:null,reason:['kErrorUnknown','InvalidStateError','api-not-enabled'].find(x=>(e?.message??'').includes(x))??null})
async function bounded(task,ms=10000){let timer;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error(),{code:'NANO_TIMEOUT'})),ms)})])}finally{clearTimeout(timer)}}
async function availability(options){try{return await bounded(globalThis.LanguageModel.availability(options))}catch(e){return errorCode(e)}}
export async function probe(){
  const present=typeof globalThis.LanguageModel?.availability==='function'
  state.api={present,secureContext:isSecureContext,browser:navigator.userAgentData?.brands?.map(b=>({brand:b.brand,version:b.version}))??[],default:null,textOnly:null,sdkDefaultTextImage:null}
  if(present){state.api.default=await availability();state.api.textOnly=await availability(nanoTextOptions());state.api.sdkDefaultTextImage=await availability({expectedInputs:[{type:'text',languages:['en']},{type:'image'}],expectedOutputs:[{type:'text',languages:['en']}]})}
  state.verdict=present?'PARTIAL':'BLOCKED_BY_RUNTIME';output();return structuredClone(state)
}

export async function run(path, trialCount=2){
  if(!Number.isInteger(trialCount)||trialCount<1||trialCount>2)throw Error("Invalid trial budget")
  if(!['native','sdk'].includes(path))throw Error('Invalid diagnostic path')
  for(let trial=1;trial<=trialCount;trial++){
    const record={path,trial,at:new Date().toISOString(),readiness:null,inferenceSource:null,nontrivialResult:false,fixtureValidated:false,networkContext:'Requires independent capture',sdkReported:false,classification:'UNVERIFIED'}
    let nativeSession
    try{
      record.readiness=await requireReadyNano()
      const count=3+crypto.getRandomValues(new Uint8Array(1))[0]%12
      record.fixture={agent:'Robot Luma',action:'packed',count,color:'blue',container:'Vega'}
      const prompt=`Extract the actor, action, number, color and container from this synthetic sentence: Robot Luma packed ${count} blue cubes into crate Vega. Return only JSON with keys agent, action, count (integer), color, container. Use agent "Robot Luma" and container "Vega".`
      const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),45000)
      try{
        if(path==='native'){
          nativeSession=await globalThis.LanguageModel.create({...nanoTextOptions(),signal:controller.signal})
          record.output=await nativeSession.prompt(prompt,{responseConstraint:SCHEMA,signal:controller.signal})
          record.inferenceSource='CHROME_NATIVE_PROMPT_API';record.classification='NATIVE_RESULT_OFFLINE_UNVERIFIED'
        }else{
          // These are declared synthetic placeholders, not live Firebase credentials.
          const app=initializeApp({apiKey:'SYNTHETIC_NOT_A_REAL_KEY',projectId:'nano-local-diagnostic',appId:'1:123456789012:web:0000000000000000000000'},'nano-rescue-'+crypto.randomUUID())
          const ai=getAI(app,{backend:new GoogleAIBackend()})
          const model=getGenerativeModel(ai,{mode:InferenceMode.ONLY_ON_DEVICE,onDeviceParams:{createOptions:{...nanoTextOptions(),signal:controller.signal},promptOptions:{responseConstraint:SCHEMA,signal:controller.signal}}})
          await model.initializeDeviceModel()
          await requireReadyNano() // Do not proceed if readiness changed during initialization.
          const result=await model.generateContent(prompt)
          record.inferenceSource=result.response.inferenceSource??null
          record.sdkReported=record.inferenceSource===InferenceSource.ON_DEVICE
          record.output=result.response.text()
          record.classification=record.sdkReported?'SDK_ON_DEVICE_OFFLINE_UNVERIFIED':'SOURCE_NOT_CONFIRMED'
        }
      }finally{clearTimeout(timer)}
      record.nontrivialResult=typeof record.output==='string'&&record.output.length>20
      if(record.output.length>2048)record.output=record.output.slice(0,2048)
      try{const parsed=JSON.parse(record.output);record.fixtureValidated=Object.entries(record.fixture).every(([k,v])=>parsed[k]===v)}catch{}
    }catch(e){record.error=errorCode(e);record.classification='BLOCKED';state.runs.push(record);output();break}
    finally{nativeSession?.destroy()}
    state.runs.push(record);state.verdict='PARTIAL';output()
  }
  return structuredClone(state)
}
globalThis.nanoRescue={probe,run,snapshot:()=>structuredClone(state)}
let busy=false;async function action(fn){if(busy)return;busy=true;try{await fn()}finally{busy=false}}
document.querySelector('#probe').onclick=()=>action(probe)
document.querySelector('#native').onclick=()=>action(()=>run('native'))
document.querySelector('#sdk').onclick=()=>action(()=>run('sdk'))
document.querySelector('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='nano-local-evidence.json';a.click();URL.revokeObjectURL(a.href)}
output()

async function boundedOfflineAttempt(){
 await probe();await fetch('/phase-start',{cache:'no-store'})
 const policy=document.createElement('meta');policy.httpEquiv='Content-Security-Policy';policy.content="default-src 'none'; connect-src 'none'; script-src 'none'; frame-src 'none'; object-src 'none'";document.head.append(policy)
 let canaryFailed=false;try{await fetch('/__nano_offline_canary__',{cache:'no-store'})}catch{canaryFailed=true}
 state.networkIsolation={kind:'BROWSER_ENFORCED_CSP_CONNECT_NONE',canaryFailed,navigatorOnline:navigator.onLine,scope:'Page fetch/XHR/WebSocket/beacon; OS and browser component transport are not disabled',independentFullOfflineProof:false}
 if(canaryFailed){await run('native',1);await run('sdk',2)}
 state.verdict='PARTIAL';state.offlineProof='PAGE_NETWORK_BLOCKED_FULL_OFFLINE_UNVERIFIED';output()
 location.href='/capture?e='+encodeURIComponent(JSON.stringify(state))
}
if(new URL(location.href).searchParams.get('auto')==='bounded-proof')boundedOfflineAttempt().catch(()=>{location.href='/capture?e='+encodeURIComponent(JSON.stringify({...state,runnerFailed:true}))})
