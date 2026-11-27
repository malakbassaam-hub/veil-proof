// Records actual Chrome compositor frames, not reconstructed or simulated UI.
import fs from'node:fs/promises';import path from'node:path';import{openLocalBrowser}from'./local-browser.mjs';
const b=await openLocalBrowser(process.argv[2]??'http://127.0.0.1:5197');const stages=[];let busy=false,painted=0,frames=0;let unsubscribe;
const mark=async(name,expression,hold)=>{stages.push({name,at:new Date().toISOString()});if(expression)await b.evaluate(expression);await b.delay(hold);if(globalThis.__recordingActive){const shot=await b.call('Page.captureScreenshot',{format:'jpeg',quality:95,captureBeyondViewport:false});await b.evaluate('window.__vpPaint('+JSON.stringify(shot.data)+')');painted++}}
try{
 await b.viewport(1440,810);await b.evaluate('window.scrollTo({top:0,behavior:"instant"})')
 const setup=await b.evaluate(`(()=>{const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=810;const ctx=canvas.getContext('2d');const chunks=[];const type=['video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return false;const recorder=new MediaRecorder(canvas.captureStream(12),{mimeType:type,videoBitsPerSecond:4500000});window.__vpPaint=async data=>{const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));const image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));ctx.drawImage(image,0,0,1440,810);image.close();return true};window.__vpStop=()=>new Promise(resolve=>{recorder.onstop=async()=>{const blob=new Blob(chunks,{type});const reader=new FileReader();reader.onload=()=>resolve({data:reader.result.split(',')[1],bytes:blob.size,mime:type});reader.readAsDataURL(blob)};recorder.stop()});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.start(250);return type})()`)
 if(!setup)throw Error('Native MediaRecorder WebM encoder unavailable')
 unsubscribe=b.onEvent(event=>{if(event.method!=='Page.screencastFrame')return;frames++;void b.call('Page.screencastFrameAck',{sessionId:event.params.sessionId}).catch(()=>{});if(busy)return;busy=true;b.evaluate('window.__vpPaint('+JSON.stringify(event.params.data)+')').then(()=>painted++).catch(()=>{}).finally(()=>busy=false)})
 globalThis.__recordingActive=true
 await b.call('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:1440,maxHeight:810,everyNthFrame:2})
 await mark('Hero - actual idle state',null,3500)
 await mark('Workbench - local deterministic analysis','document.querySelector("#workbench").scrollIntoView({behavior:"smooth"})',1800)
 await b.evaluate('document.querySelector("#journey-run").click()');await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await mark('Actual grounded graph entrance','document.querySelector("#journey-visual-graph").scrollIntoView({behavior:"smooth"})',2600)
 await mark('Real connected node selection','document.querySelector(".graph-node").focus()',1800)
 await mark('Actual local rehydrated labels','document.querySelector("#graph-show-originals").click()',1800)
 await mark('Original and exact sanitized comparison','document.querySelector(".journey-comparison").scrollIntoView({behavior:"smooth"})',3500)
 await mark('Exact payload hash and consent gate','document.querySelector(".consent-lock").scrollIntoView({behavior:"smooth"})',3000)
 await mark('Consent alone cannot bypass missing App Check','document.querySelector("#journey-approval").click()',1800)
 await b.evaluate('document.querySelector("#journey-deny").click()')
 await mark('Actual local-denial receipt - no cloud attempt','document.querySelector("#evidence").scrollIntoView({behavior:"smooth"})',4300)
 await b.call('Page.stopScreencast');unsubscribe();while(busy)await b.delay(30)
 const recording=await b.evaluate('window.__vpStop()');const file=path.resolve('demo/assets/real-workbench-take.webm');await fs.writeFile(file,Buffer.from(recording.data,'base64'))
 const magic=(await fs.readFile(file)).subarray(0,4).toString('hex');if(magic!=='1a45dfa3'||painted<12)throw Error('Recording container/frame validation failed')
 const report={date:new Date().toISOString(),source:'Actual Chrome compositor frames plus stable milestone screenshots, encoded locally with canvas MediaRecorder',browser:b.version,file:'demo/assets/real-workbench-take.webm',bytes:recording.bytes,mime:recording.mime,viewport:{width:1440,height:810},framesReceived:frames,framesPainted:painted,stages,audio:false,modelRequests:0,externalAttempts:b.blocked,pageErrors:b.errors,scope:'Silent real UI B-roll, not a finished 175-second demo. Local deterministic workbench and actual denial only; no live cloud/Nano performance portrayed.'};await fs.writeFile('demo/assets/recording-evidence.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}finally{unsubscribe?.();await b.close()}
