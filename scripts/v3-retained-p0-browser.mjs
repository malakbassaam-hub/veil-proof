// Negative readiness simulations test product controls. Never simulate a successful generation.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { openLocalBrowser } from './local-browser.mjs'
const origin=process.argv[2]??'http://127.0.0.1:5211'
const out=path.resolve('docs/reports/evidence/2026-11-22-v3-v2-browser.json')
const shots=path.resolve('docs/screenshots/2026-11-22/v3-v2-retained')
await fs.mkdir(path.dirname(out),{recursive:true});await fs.mkdir(shots,{recursive:true})
const b=await openLocalBrowser(origin),checks=[]
const check=async(name,expression)=>{console.log('CHECK '+name);const pass=await b.evaluate(expression);checks.push({name,pass:pass===true});assert.equal(pass,true,name)}
let failed
try{
 await b.call('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.__negativeReadiness='unavailable';window.__nativeCreates=0;
 Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
 availability:()=>window.__negativeReadiness==='pending'?new Promise(()=>{}):Promise.resolve(window.__negativeReadiness),
 create:()=>{window.__nativeCreates++;throw Error('GENERATION_FORBIDDEN_IN_NEGATIVE_TEST')}
 }});window.__negativeStubInstalled=true;`})
 await b.call('Page.navigate',{url:origin});await b.until('Boolean(document.querySelector("#journey-run"))')
 await check('negative-only readiness stub installed; no real model used','window.__negativeStubInstalled===true&&__nativeCreates===0')
 await b.evaluate('document.querySelector("#journey-run").click()');await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await b.evaluate('window.__hash=document.querySelector("#journey-hash").textContent;window.__payload=document.querySelector("#journey-payload").textContent;document.querySelector("#journey-approval").checked=true;document.querySelector("#journey-approval").dispatchEvent(new Event("change"));document.querySelector("#journey-on-device").click()')
 await b.until('document.querySelector("#on-device-state").textContent==="UNAVAILABLE"&&document.querySelector("#journey-on-device-cancel").hidden')
 await check('unavailable keeps reviewed graph and exact hash','document.querySelector("#journey-status").textContent==="REVIEW"&&document.querySelector("#journey-hash").textContent===__hash&&document.querySelector("#journey-payload").textContent===__payload')
 await check('local attempt clears earlier cloud checkbox without sending','!document.querySelector("#journey-approval").checked&&document.querySelector("#journey-approve").disabled&&__nativeCreates===0')
 await check('failed model cannot be retried from same review','document.querySelector("#journey-on-device").disabled')
 await check('unavailable message states no automatic retry or cloud authorization','document.querySelector("#on-device-progress").textContent.includes("No automatic retry or cloud authorization")')
 for(const width of [1440,900,390]){
  await b.viewport(width,1000);await b.evaluate('document.querySelector(".on-device-panel").scrollIntoView({block:"center",behavior:"instant"})')
  await check('local model controls remain in viewport at '+width,'document.documentElement.scrollWidth<=innerWidth&&document.querySelector("#journey-on-device").getBoundingClientRect().width>100')
  await b.screenshot(path.join(shots,'on-device-unavailable-'+width+'.png'))
 }
 await b.evaluate('document.querySelector("#journey-deny").click()')
 await check('denial after failed readiness preserves zero cloud egress','document.querySelector("#journey-status").textContent==="CONSENT_DENIED"&&document.querySelector("#journey-receipt").textContent.includes("0")&&__nativeCreates===0')
 for(const [readiness,expected] of [['downloadable','DOWNLOAD_REQUIRED'],['downloading','DOWNLOAD_REQUIRED'],['unknown','BLOCKED']]){
  await b.evaluate('document.querySelector("#journey-reset").click();window.__negativeReadiness='+JSON.stringify(readiness)+';document.querySelector("#journey-run").click()')
  await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
  await check('fresh journey clears old model result '+readiness,'document.querySelector("#on-device-state").textContent==="NOT CHECKED"&&!document.querySelector("#journey-on-device").disabled')
  await b.evaluate('document.querySelector("#journey-on-device").click()')
  await b.until('document.querySelector("#on-device-state").textContent==='+JSON.stringify(expected)+'&&document.querySelector("#journey-on-device-cancel").hidden')
  await check(readiness+' does not initialize, generate or authorize cloud','__nativeCreates===0&&!document.querySelector("#journey-approval").checked&&document.querySelector("#journey-status").textContent==="REVIEW"')
 }
 await b.evaluate('document.querySelector("#journey-reset").click();window.__negativeReadiness="pending";document.querySelector("#journey-run").click()')
 await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await b.evaluate('document.querySelector("#journey-on-device").click()')
 await b.until('document.querySelector("#journey-status").textContent==="LOCAL_AI_RUNNING"')
 await check('pending local model blocks overlapping cloud, denial and reset','document.querySelector("#journey-approve").disabled&&document.querySelector("#journey-deny").disabled&&document.querySelector("#journey-reset").disabled&&!document.querySelector("#journey-on-device-cancel").hidden')
 await b.evaluate('document.querySelector("#journey-on-device-cancel").click()')
 await b.until('document.querySelector("#journey-status").textContent==="REVIEW"&&document.querySelector("#journey-on-device-cancel").hidden')
 await check('explicit cancellation aborts and never starts a model','__nativeCreates===0&&document.querySelector("#on-device-progress").textContent.includes("ON_DEVICE_CANCELLED")')
 await b.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
 await check('test tab genuinely reports offline','navigator.onLine===false')
 await check('loopback control fetch fails while tab offline','fetch("/offline-control",{cache:"no-store"}).then(()=>false,()=>true)')
 await b.evaluate('document.querySelector("#journey-reset").click();window.__negativeReadiness="unavailable";document.querySelector("#journey-run").click()')
 await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await check('deterministic graph remains usable with network disabled','document.querySelectorAll(".graph-node").length>1&&document.querySelectorAll(".graph-edge").length>1&&document.querySelector("#journey-hash").textContent.length===64')
 await b.evaluate('document.querySelector("#journey-deny").click()')
 await check('offline local-only choice completes without any model call','document.querySelector("#journey-status").textContent==="CONSENT_DENIED"&&__nativeCreates===0')
 await b.call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
 await check('no local or session storage persisted','localStorage.length===0&&sessionStorage.length===0')
 assert.equal(b.blocked.length,0,'No attempted external page request');assert.equal(b.errors.length,0,'No unhandled page error')
 checks.push({name:'no external page request or unhandled page error',pass:true})
}catch(error){failed=error.message;console.error('FAIL '+failed)}finally{
 await fs.writeFile(out,JSON.stringify({classification:'REAL_BROWSER_WITH_NEGATIVE_READINESS_SIMULATIONS_ONLY; NOT GENUINE NANO PROOF',origin,checks,pass:!failed,failure:failed??null,blockedRequests:b.blocked,pageErrors:b.errors},null,2));await b.close()
}
if(failed)process.exitCode=1;else console.log(checks.length+' browser checks PASS; no model generation attempted.')
