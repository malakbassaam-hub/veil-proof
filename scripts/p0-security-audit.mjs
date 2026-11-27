// Private local scan. Credential values and matching text are never emitted.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const root=path.resolve('..'),repo=process.cwd(),original='C:/Users/user/veil-proof'
const raw=JSON.parse(fs.readFileSync(path.join(root,'p0-object-audit.json')))
const git=(cwd,...args)=>execFileSync('git',args,{cwd,windowsHide:true,maxBuffer:128*1024*1024}).toString().trim()
const sha=b=>createHash('sha256').update(b).digest('hex')
const secrets=[...fs.readFileSync(path.join(original,'.env.local'),'utf8').matchAll(/^\s*(\w*(?:TOKEN|SECRET|PASSWORD|API_KEY)\w*)\s*=\s*(.*?)\s*$/gm)].map(m=>m[2].replace(/^["']|["']$/g,'')).filter(x=>x.length>=8)
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>['.git','node_modules'].includes(e.name)?[]:e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)])
const files=[...walk(repo),...walk(path.join(root,'proof-site'))]
const workingHits=files.filter(file=>{const b=fs.readFileSync(file);return secrets.some(s=>[Buffer.from(s),Buffer.from(s,'utf16le'),Buffer.from(Buffer.from(s).toString('base64'))].some(value=>b.includes(value)))}).map(file=>path.relative(root,file))
// These exact historical blob IDs were already reviewed as synthetic negative-test fixtures.
const reviewed=new Set(['2481af75a6f1ddd1eeab2276f8e2a447e80cece4','7e5eb0cd7a3257be4a010caaa764e21c42ea1a8f','ac0d70e31dfb7dd0132751d4e5fb14dfd36672cd','b690057dc6d28826668d5c814d74ceeda392d832'])
const unexpectedGeneric=raw.genericFindings.filter(x=>!(x.kind==='firebase'&&reviewed.has(x.oid)&&x.paths.every(p=>/^test\//.test(p))))
const protectedCode=['src/cloud-boundary.js','src/consent-router.js','src/privacy.js','src/privacy-guard.js','src/g2-cloud.js','src/cloud-graph.js','src/graph-preparation.js','src/graph-schema.js','src/deterministic-extractor.js','src/graph-view.js','src/graph-view.css','package.json','package-lock.json']
const unchanged=protectedCode.every(file=>!git(repo,'diff','fbcba68','--',file))
const sourceRepos=[['private',original,'d564ab6f3042b243c4e6d6d849680cec38606b3c'],['candidate','C:/Users/user/AppData/Local/Temp/veil-proof-nano-rescue-20261120-201908/candidate','351a42c8c83a7e0455fda7ef1b1c5045a54f0d0b'],['OpenCode','C:/Users/user/AppData/Local/Temp/opencode/veil-proof-integration-20261121/repo','fbcba68ce0b0f9b73bcf58b8efddd73f2b9688f0']].map(([name,dir,expected])=>({name,head:git(dir,'rev-parse','HEAD'),expected,trackedChanges:git(dir,'diff','HEAD','--name-only')}))
const required=['LICENSE','README.md','.env.example','docs/DISCLOSURE.md','.gitignore']
const licenses={};const lock=JSON.parse(fs.readFileSync('package-lock.json'))
const unknown=[]
for(const [name,pkg]of Object.entries(lock.packages)){
 if(!name||pkg.dev)continue
 let license=pkg.license;try{license=JSON.parse(fs.readFileSync(path.join(name,'package.json'))).license??license}catch{}
 if(typeof license!=='string'){unknown.push(name);continue}
 licenses[license]=(licenses[license]??0)+1
}
const r={date:new Date().toISOString(),head:git(repo,'rev-parse','HEAD'),objectAuditHead:raw.head,objects:raw.objects,commits:raw.commits,workingFilesScanned:files.length,configuredCredentialHistoryHits:raw.configuredValueFindings.filter(x=>/TOKEN|SECRET|PASSWORD|API_KEY/.test(x.variable)),configuredCredentialWorkingHits:workingHits,reviewedSyntheticPatternBlobs:raw.genericFindings.length-unexpectedGeneric.length,unexpectedGeneric,excludedAssetContentHits:raw.excludedContentFindings,excludedPaths:raw.forbiddenPaths,privateOriginalCommitImported:raw.originalCommitPresent,sourceRepos,protectedCoreAndLockUnchanged:unchanged,requiredFiles:required.every(f=>fs.existsSync(f)),apacheLicense:fs.readFileSync('LICENSE','utf8').includes('Version 2.0, January 2004'),dependencyLicenses:licenses,unknownDependencyLicenses:unknown,remotes:git(repo,'remote'),newAssets:'Only screenshots of this synthetic product. No new image/font/icon/model dependency; installed Chrome model is not redistributed.',limitations:'Bounded credential/pattern/content scan, not a proof that arbitrary unknown secrets cannot exist. Four exact pre-existing synthetic Firebase-shaped fixture blobs remain disclosed.'}
r.pass=r.configuredCredentialHistoryHits.length===0&&workingHits.length===0&&unexpectedGeneric.length===0&&r.excludedAssetContentHits.length===0&&r.excludedPaths.length===0&&!r.privateOriginalCommitImported&&r.sourceRepos.every(x=>x.head===x.expected&&!x.trackedChanges)&&unchanged&&r.requiredFiles&&r.apacheLicense&&unknown.length===0&&!r.remotes
fs.writeFileSync(process.argv[2]??'docs/reports/evidence/2026-11-22-p0-security.json',JSON.stringify(r,null,2))
console.log(JSON.stringify({pass:r.pass,objects:r.objects,commits:r.commits,workingFiles:r.workingFilesScanned,credentialHistoryHits:r.configuredCredentialHistoryHits.length,credentialWorkingHits:workingHits.length,reviewedSyntheticFixtures:r.reviewedSyntheticPatternBlobs,unexpectedGeneric,dependencyLicenses:licenses,unknownDependencyLicenses:unknown,sourceReposPreserved:r.sourceRepos.every(x=>x.head===x.expected&&!x.trackedChanges)},null,2))
if(!r.pass)process.exitCode=1
