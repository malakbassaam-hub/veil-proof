import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { openLocalBrowser } from './local-browser.mjs'
const b=await openLocalBrowser(process.argv[2]??'http://127.0.0.1:5200')
try{
 await b.viewport(390,1100)
 await b.call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
 await b.evaluate('document.querySelector("#journey-run").click()')
 await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await b.evaluate('document.querySelector(".graph-scroll").scrollIntoView({behavior:"instant",block:"center"})')
 await b.delay(250)
 const before=await b.evaluate('(()=>{const n=document.querySelector(".graph-scroll"),r=n.getBoundingClientRect();return{camera:JSON.parse(n.dataset.camera),point:{x:r.x+14,y:r.y+14},payload:document.querySelector("#journey-payload").textContent,hash:document.querySelector("#journey-hash").textContent}})()')
 const touch=(x,y)=>({x,y,id:1,radiusX:3,radiusY:3,force:1})
 await b.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(before.point.x,before.point.y)]})
 await b.call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch(before.point.x+55,before.point.y+35)]})
 await b.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 const after=await b.evaluate('({camera:JSON.parse(document.querySelector(".graph-scroll").dataset.camera),payload:document.querySelector("#journey-payload").textContent,hash:document.querySelector("#journey-hash").textContent})')
 assert.ok(Math.abs(after.camera.x-before.camera.x-55)<2&&Math.abs(after.camera.y-before.camera.y-35)<2)
 assert.equal(after.payload,before.payload);assert.equal(after.hash,before.hash)
 assert.equal(b.errors.length,0);assert.equal(b.blocked.length,0);assert.ok(b.requests.every(r=>r.method==='GET'))
 const report={date:new Date().toISOString(),pass:true,browser:b.version,viewport:{width:390,height:1100},beforeCamera:before.camera,afterCamera:after.camera,payloadAndHashUnchanged:true,pageErrors:b.errors,externalAttempts:b.blocked,modelRequests:0,scope:'Actual production page with DevTools-emulated single-finger touch input. Not physical-phone or multi-touch/pinch verification.'}
 await fs.writeFile('docs/reports/evidence/2026-11-21-living-network-touch.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
}finally{await b.close()}
