// Offline evidence validation. Does not call any model or infer evidence from labels alone.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
const file=process.argv[2];assert.ok(file,'Supply a retained product proof JSON')
const p=JSON.parse(fs.readFileSync(file,'utf8'))
assert.equal(p.verdict,'TWO_GENUINE_PRODUCT_RESULTS')
assert.equal(p.nativeCreateWasNative,true)
for(const key of ['sdkInitializations','sdkGenerations','nativeCreates','nativePrompts','productRuns'])assert.equal(p[key]?.length,2,key)
assert.equal(new Set(p.sdkInitializations.map(x=>x.instance)).size,2)
assert.equal(new Set(p.sdkGenerations.map(x=>x.inputHash)).size,2)
assert.equal(new Set(p.productRuns.map(x=>x.receipt.onDevice.requestId)).size,2)
for(let i=0;i<2;i++){
 const init=p.sdkInitializations[i],gen=p.sdkGenerations[i],native=p.nativePrompts[i],run=p.productRuns[i],r=run.receipt.onDevice
 assert.ok(init.onlyOnDevice&&init.resolved&&p.nativeCreates[i].created&&native.returnedText)
 assert.equal(gen.instance,init.instance);assert.equal(gen.inferenceSource,'on_device')
 assert.equal(gen.outputHash,native.outputHash);assert.equal(gen.inputHash,r.promptHash)
 assert.equal(r.reviewedPayloadHash,run.payloadHash);assert.equal(r.provenance,'SDK_REPORTED')
 assert.equal(r.inferenceSource,'on_device');assert.equal(r.responseValidation,'VALIDATED')
 assert.equal(run.cloudAttempts,0);assert.equal(run.receipt.egressAttempts,0)
 assert.equal(run.journeyState,'LOCAL_AI_DONE');assert.equal(run.modelState,'VERIFIED_ON_DEVICE')
 assert.ok(run.sourceBinding&&run.promptHashBinding&&run.graphSelectionMatchesAnswer)
 assert.deepEqual(gen.output,run.validatedOutput)
 assert.equal(r.modelVersion,'UNVERIFIED');assert.equal(r.offlineProof,'NOT_ESTABLISHED')
}
assert.equal(p.network.pagePolicy,'CONNECT_SRC_NONE');assert.equal(p.network.cspControlFailed,true)
const hashes=Object.entries(p.sourceHashes??{});assert.ok(hashes.length>=6)
for(const [file,hash]of hashes){assert.ok(/^src\/[a-z0-9-]+\.(js|css)$/.test(file));assert.equal(createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex'),hash,'Runtime source differs: '+file)}
const offline=p.network.navigatorOfflineBeforeInitialization===true&&p.network.offlineControlFailed===true&&p.independentServer.offlineControlReached===false&&[...p.sdkGenerations,...p.nativeCreates,...p.nativePrompts].every(x=>x.navigatorOnline===false)
console.log(JSON.stringify({pass:true,independentSDKResults:2,nativeOutputHashesMatched:2,sourceFilesMatched:hashes.length,cloudAttempts:0,pageCspBlocked:true,tabOfflineProven:offline,allInterfaceOfflineProven:false,exactModelVersion:'UNVERIFIED'},null,2))
