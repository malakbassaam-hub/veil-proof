import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const repo=process.argv[2], original='C:/Users/user/veil-proof';
const git=(cwd,...args)=>execFileSync('git',args,{cwd,windowsHide:true,maxBuffer:128*1024*1024});
const sha=b=>createHash('sha256').update(b).digest('hex');
const excluded=['src/assets/hero.png','src/assets/vite.svg','src/assets/javascript.svg','public/favicon.svg','public/icons.svg','docs/VEIL-PROOF-Master-Plan.docx'];
const forbidden=excluded.map(file=>({file,bytes:git(original,'show',`b56f91f:${file}`)}));
const env=fs.readFileSync(path.join(original,'.env.local'),'utf8');
const known=[...env.matchAll(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/gm)].map(m=>({name:m[1],value:m[2].replace(/^["']|["']$/g,'')})).filter(x=>x.value.length>=8);
const patterns={firebase:/AIza[0-9A-Za-z_-]{20,}/,privateKey:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,serviceAccount:/"type"\s*:\s*"service_account"/,github:/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|github_pat_[A-Za-z0-9_]{20,}/,aws:/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,slack:/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,openai:/\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/};
const commits=git(repo,'rev-list','--all').toString().trim().split(/\r?\n/);
const paths=new Set(); const objectPaths=new Map(); const forbiddenPaths=[];const nonRegular=[];
for(const c of commits){for(const row of git(repo,'ls-tree','-rz',c).toString().split('\0').filter(Boolean)){const [meta,file]=row.split('\t');const [mode,type,oid]=meta.split(' ');paths.add(file);objectPaths.set(oid,[...(objectPaths.get(oid)??[]),file]);if(!['100644','100755'].includes(mode)||type!=='blob')nonRegular.push({file,mode,type});if(excluded.includes(file)||/(^|\/)(?:\.env(?!\.example$)|\.npmrc$|backups|node_modules|dist|id_rsa|id_ed25519)|\.(?:docx|pdf|pem|key|p12|pfx|jks|keystore|zip|bundle)$/i.test(file))forbiddenPaths.push(file)}}
const objects=git(repo,'cat-file','--batch-all-objects','--batch-check=%(objectname) %(objecttype)').toString().trim().split(/\r?\n/).map(x=>x.split(' '));
const findings=[],generic=[],assetHits=[];
let packed;try{packed=execFileSync('git',['cat-file','--batch'],{cwd:repo,windowsHide:true,input:objects.map(([oid])=>oid).join('\n')+'\n',maxBuffer:384*1024*1024})}catch{throw Error('Local Git object batch failed; no contents emitted')}
let cursor=0;
for(const [oid,type]of objects){const lineEnd=packed.indexOf(10,cursor),header=packed.subarray(cursor,lineEnd).toString().split(' '),size=Number(header[2]);if(lineEnd<0||header[0]!==oid||header[1]!==type||!Number.isSafeInteger(size)||size<0)throw Error('Invalid object batch framing; no contents emitted');const bytes=packed.subarray(lineEnd+1,lineEnd+1+size);cursor=lineEnd+2+size;const names=[...new Set(objectPaths.get(oid)??[])];for(const k of known)if(bytes.includes(Buffer.from(k.value)))findings.push({oid,paths:names,variable:k.name});for(const [kind,re]of Object.entries(patterns))if(re.test(bytes.toString()))generic.push({oid,paths:names,kind});for(const f of forbidden)if(sha(bytes)===sha(f.bytes)||bytes.includes(f.bytes)||bytes.includes(Buffer.from(f.bytes.toString('base64'))))assetHits.push({oid,asset:f.file})}
const originalCommitPresent=(()=>{try{git(repo,'cat-file','-e','b56f91f1157f248eb48fd381dbb9250cc9d3daf3');return true}catch{return false}})();
const backup='C:/Users/user/AppData/Local/Temp/veil-proof-recovery-20261120-155913';
const backupAssets=forbidden.map(f=>({file:f.file,originalSHA256:sha(f.bytes),backupPresent:fs.existsSync(path.join(backup,f.file)),backupMatches:fs.existsSync(path.join(backup,f.file))&&sha(fs.readFileSync(path.join(backup,f.file)))===sha(f.bytes)}));
const media=[...paths].filter(p=>/\.(?:png|jpg|jpeg|svg|gif|webp|ico|woff2?|ttf|otf|mp[34]|wav|mov)$/i.test(p));
const result={date:new Date().toISOString(),candidate:repo,head:git(repo,'rev-parse','HEAD').toString().trim(),commits:commits.length,roots:git(repo,'rev-list','--max-parents=0','--all').toString().trim().split(/\r?\n/),objects:objects.length,blobs:objects.filter(x=>x[1]==='blob').length,historyFiles:paths.size,originalCommitPresent,remotes:git(repo,'remote').toString().trim().split(/\r?\n/).filter(Boolean).length,status:git(repo,'status','--porcelain').toString(),forbiddenPaths,nonRegular,configuredValueFindings:findings,genericFindings:generic,excludedContentFindings:assetHits,backupAssets,media,notes:'Known values include all original env configuration strings >=8 characters; no values or matched snippets are emitted. All Git objects including commit/tag/tree scanned; exact and full base64 excluded bytes checked. Common patterns are bounded detection, not proof of absence of all possible secrets.'};
fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
