import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const port=Number(process.env.VEIL_PROOF_PORT??5214),mode=process.env.VEIL_PROOF_MODE??'wait'
if(![5214,5215].includes(port)||!['wait','csp'].includes(mode))throw Error('Unapproved local proof configuration')
const filename=mode==='csp'?'product-proof-csp.json':'product-proof.json'
const descriptorFile=mode==='csp'?'proof-server-csp.json':'proof-server.json'
const root=path.resolve('..'),site=path.join(root,'proof-site'),nonce=randomUUID(),events=[]
const sourceFiles=fs.readdirSync('src').filter(f=>/\.(?:js|css)$/.test(f)).map(f=>'src/'+f)
const sourceHashes=Object.fromEntries(sourceFiles.map(f=>[f,createHash('sha256').update(fs.readFileSync(f)).digest('hex')]))
let authorized=false
const server=http.createServer({maxHeaderSize:128*1024},(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:5214');events.push({at:new Date().toISOString(),method:req.method,path:url.pathname})
 if(url.pathname==='/authorize'){const allowed=url.searchParams.get('nonce')===nonce&&!authorized;if(allowed)authorized=true;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({allowed}));return}
 if(url.pathname==='/storage-capture'){
  if(!authorized||url.searchParams.get('nonce')!==nonce||req.method!=='POST'){res.writeHead(403);res.end('Audit authorization required');return}
  let body='';req.on('data',chunk=>{body+=chunk;if(body.length>4096)req.destroy()});req.on('end',()=>{try{const result=JSON.parse(body);if(result.schema!=='veil-proof-post-inference-storage/v1')throw Error();fs.writeFileSync(path.join(root,'product-storage-audit.json'),JSON.stringify(result,null,2));res.end('Saved')}catch{res.writeHead(400);res.end('Invalid audit')}});return
 }
 if(url.pathname==='/capture'){
  if(!authorized||url.searchParams.get('nonce')!==nonce){res.writeHead(403);res.end('Local proof authorization required');return}
  let proof;try{proof=JSON.parse(url.searchParams.get('proof'))}catch{res.writeHead(400);res.end('Invalid proof');return}
  proof.independentServer={events,offlineControlReached:events.some(e=>e.path==='/offline-control'),scope:'Own loopback requests only; not an all-interface capture'}
  proof.sourceHashes=sourceHashes;proof.baseCommit=execFileSync('git',['rev-parse','HEAD'],{windowsHide:true}).toString().trim()
  fs.writeFileSync(path.join(root,filename),JSON.stringify(proof,null,2))
  res.setHeader('Content-Type','text/html');res.end('<title>VEIL PROOF P0 - PROOF SAVED</title><h1>Sanitized product proof saved locally.</h1><pre>'+JSON.stringify({verdict:proof.verdict,runs:proof.productRuns?.length,network:proof.network},null,2).replace(/</g,'&lt;')+'</pre>');return
 }
 if(url.pathname==='/status'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({saved:fs.existsSync(path.join(root,filename))}));return}
 let file=path.resolve(site,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(site+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('Not found');return}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.svg')?'image/svg+xml':'application/octet-stream');res.end(fs.readFileSync(file))
})
server.listen(port,'127.0.0.1',()=>{const descriptor={port,url:'http://127.0.0.1:'+port+'/diagnostics/product-proof.html?offline='+mode+'&nonce='+nonce,pid:process.pid,scope:'Owner-authorized two local attempts only. No new profile, flags, cloud or download.'};fs.writeFileSync(path.join(root,descriptorFile),JSON.stringify(descriptor,null,2));console.log('Proof server ready on loopback '+port+'; model not started.')})
