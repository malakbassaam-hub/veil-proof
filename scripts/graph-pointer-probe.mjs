import fs from 'node:fs/promises'
import { openLocalBrowser } from './local-browser.mjs'
const b=await openLocalBrowser('http://127.0.0.1:5197')
try{
 await b.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 await b.evaluate('document.querySelector("#journey-run").click()');await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
 await b.evaluate('document.querySelector(".graph-scroll").scrollIntoView({behavior:"instant",block:"center"});window.__events=[];for(const type of ["pointerdown","pointermove","pointerup","pointercancel","lostpointercapture"])document.querySelector(".graph-scroll").addEventListener(type,e=>__events.push({type,target:e.target.tagName,id:e.target.closest(".graph-node")?.dataset.nodeId,x:e.clientX,y:e.clientY,primary:e.isPrimary}))')
 await b.delay(300)
 const before=await b.evaluate('(()=>{const n=document.querySelector(".graph-node"),r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,hit:document.elementFromPoint(x,y)?.outerHTML.slice(0,250),position:[n.dataset.x,n.dataset.y],path:document.querySelector(".graph-edge").getAttribute("d"),camera:document.querySelector(".graph-scroll").dataset.camera}})()')
 await b.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:before.x,y:before.y})
 for(let i=1;i<=8;i++){await b.call('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:before.x+45*i/8,y:before.y+15*i/8});await b.delay(20)}
 await b.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:before.x+45,y:before.y+15});await b.delay(100)
 const after=await b.evaluate('({events:__events,position:[document.querySelector(".graph-node").dataset.x,document.querySelector(".graph-node").dataset.y],path:document.querySelector(".graph-edge").getAttribute("d"),camera:document.querySelector(".graph-scroll").dataset.camera})')
 await fs.writeFile('docs/reports/evidence/2026-11-21-graph-pointer-probe.json',JSON.stringify({before,after},null,2));console.log(JSON.stringify({before,after},null,2))
}finally{await b.close()}
