import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const repo=process.cwd(),source='C:/Users/user/VEIL-PROOF-SAFE-20261122'
const git=(cwd,...args)=>execFileSync('git',args,{cwd,windowsHide:true,maxBuffer:256*1024*1024})
const base='7d60ef673d1d5e0be319f45f1c18a73822286562'
const originals=git(repo,'ls-tree','-r','--name-only',base,'--','src').toString().trim().split(/\r?\n/)
const protectedFiles=[...originals.filter(f=>f!=='src/main.js'),'package.json','package-lock.json','index.html','vite.config.js','LICENSE','NOTICE','.env.example','docs/DISCLOSURE.md','docs/THIRD-PARTY-NOTICES.txt']
const normalize=b=>b.toString('utf8').replaceAll('\r\n','\n')
const checkoutLineEndingOnly=[]
const changedProtected=protectedFiles.filter(f=>{const original=git(repo,'show',base+':'+f),working=fs.readFileSync(f);if(original.equals(working))return false;if(normalize(original)===normalize(working)){checkoutLineEndingOnly.push(f);return false}return true})
const main=fs.readFileSync('src/main.js','utf8').replaceAll('\r\n','\n').replace("import { mountNetworkV3 } from './network-v3.js'\n",'').replace('mountNetworkV3()\n','')
const mainPreserved=main===git(repo,'show',base+':src/main.js').toString().replaceAll('\r\n','\n')
const files=fs.readdirSync('src').filter(f=>/network-v3|graph-view-v3/.test(f)&&f.endsWith('.js'))
const forbiddenRuntime=files.filter(f=>/\bfetch\s*\(|new\s+(?:WebSocket|XMLHttpRequest)|\b(?:localStorage|sessionStorage|indexedDB)\b|from\s+['"]firebase/.test(fs.readFileSync('src/'+f,'utf8')))
const patterns={firebase:/AIza[0-9A-Za-z_-]{20,}/,github:/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|github_pat_[A-Za-z0-9_]{20,}/,privateKey:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,serviceAccount:/"type"\s*:\s*"service_account"/,aws:/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/}
const objects=git(repo,'cat-file','--batch-all-objects','--batch-check=%(objectname) %(objecttype)').toString().trim().split(/\r?\n/).map(x=>x.split(' '))
const packed=execFileSync('git',['cat-file','--batch'],{cwd:repo,windowsHide:true,input:objects.map(x=>x[0]).join('\n')+'\n',maxBuffer:256*1024*1024})
const reviewed=new Set(['2481af75a6f1ddd1eeab2276f8e2a447e80cece4','7e5eb0cd7a3257be4a010caaa764e21c42ea1a8f','ac0d70e31dfb7dd0132751d4e5fb14dfd36672cd','b690057dc6d28826668d5c814d74ceeda392d832'])
let cursor=0,fixtures=0;const findings=[]
for(const [oid,type]of objects){const end=packed.indexOf(10,cursor),parts=packed.subarray(cursor,end).toString().split(' '),length=Number(parts[2]);if(parts[0]!==oid||parts[1]!==type||!Number.isSafeInteger(length))throw Error('Object framing failed');const text=packed.subarray(end+1,end+1+length).toString();cursor=end+length+2;for(const [kind,re]of Object.entries(patterns))if(re.test(text)){if(kind==='firebase'&&reviewed.has(oid))fixtures++;else findings.push({oid,kind})}}
const objectPaths=git(repo,'rev-list','--objects','--all').toString().split(/\r?\n/).map(x=>x.slice(41))
const banned=['src/assets/hero.png','src/assets/vite.svg','src/assets/javascript.svg','public/favicon.svg','public/icons.svg','docs/VEIL-PROOF-Master-Plan.docx']
const forbiddenPaths=objectPaths.filter(f=>banned.includes(f)||/(^|\/)\.env(?!\.example$)|\.(?:pem|p12|pfx|docx|bundle)$/.test(f))
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>['.git','node_modules'].includes(e.name)?[]:e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)])
const workingFiles=walk(repo),workingFindings=[]
for(const file of workingFiles){const bytes=fs.readFileSync(file),text=bytes.toString(),normalized=Buffer.from(text.replaceAll('\r\n','\n')),oid=createHash('sha1').update('blob '+normalized.length+'\0').update(normalized).digest('hex');for(const [kind,re]of Object.entries(patterns))if(re.test(text)&&!(kind==='firebase'&&reviewed.has(oid)))workingFindings.push({file:path.relative(repo,file),kind})}
const sourceHead=git(source,'rev-parse','HEAD').toString().trim(),sourceStatus=git(source,'status','--porcelain').toString().trim(),remotes=git(repo,'remote').toString().trim()
const r={date:new Date().toISOString(),head:git(repo,'rev-parse','HEAD').toString().trim(),sourceHead,sourceStatus,protectedFilesChecked:protectedFiles.length,changedProtected,mainHandlersPreserved:mainPreserved,forbiddenRuntime,gitObjects:objects.length,reviewedSyntheticFixtureObjects:fixtures,unexpectedCredentialPatterns:findings,forbiddenHistoryPaths:forbiddenPaths,remotes,dependencies:'Unchanged; existing modules copied locally. No installation or download.',assets:'Authored SVG/CSS and screenshots only; system fonts; no new third-party material.',scope:'All local Git objects scanned for bounded patterns; exact original credentials were not read from other private repos. Earlier base audit remains historical evidence.'}
r.workingFilesScanned=workingFiles.length;r.workingCredentialPatterns=workingFindings;r.checkoutLineEndingOnly=checkoutLineEndingOnly;r.protectedComparison='Exact Git content after CRLF/LF normalization only; no whitespace/content differences ignored.'
r.pass=sourceHead===base&&!sourceStatus&&!remotes&&changedProtected.length===0&&mainPreserved&&forbiddenRuntime.length===0&&findings.length===0&&forbiddenPaths.length===0&&workingFindings.length===0
fs.writeFileSync(process.argv[2]??'docs/reports/evidence/2026-11-22-v3-preservation.json',JSON.stringify(r,null,2))
console.log(JSON.stringify(r,null,2));if(!r.pass)process.exitCode=1
