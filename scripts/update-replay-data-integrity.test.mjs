import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as updater from './update-replay-data.mjs';
const start = new Date('2024-01-01T00:00:00Z');
const end = new Date('2024-02-01T00:00:00Z');
const row = (minute = 0) => ({ timestamp: `2024-01-01T00:${String(minute).padStart(2,'0')}:00.000Z`, open:2, high:3, low:1, close:2, volume:1 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
async function setup(t) {
 assert.equal(typeof updater.writeMonth,'function','writeMonth must be exported for isolated archive preservation tests');
 const replayRoot = await fs.mkdtemp(path.join(os.tmpdir(),'replay-revisions-'));
 t.after(() => fs.rm(replayRoot,{recursive:true,force:true}));
 const manifest={version:1,symbols:{}};
 const write = rows => updater.writeMonth(manifest,'EURUSD','2024-01',rows,start,end,{replayRoot});
 return {replayRoot,manifest,write,active:path.join(replayRoot,'EURUSD','2024-01.json')};
}
test('changed existing month preserves exact active bytes and metadata, stages checksum-addressed correction',async t=>{
 const x=await setup(t);await x.write([row()]);
 // Preserve formatting as well as parsed data.
 const original=Buffer.from(JSON.stringify(JSON.parse(await fs.readFile(x.active)),null,2)+'\n');await fs.writeFile(x.active,original);
 const before=structuredClone(x.manifest.symbols.EURUSD['2024-01']);
 const result=await x.write([{...row(),close:2.5},row(5)]);
 assert.deepEqual(await fs.readFile(x.active),original);
 assert.deepEqual(x.manifest.symbols.EURUSD['2024-01'],before);
 assert.equal(result.count,1);assert.equal(result.candidateCount,2);assert.equal(result.promoted,false);
 const bytes=await fs.readFile(result.candidatePath);assert.equal(path.basename(result.candidatePath),sha(bytes)+'.json');assert.equal(result.candidateChecksum,sha(bytes));
 const candidate=JSON.parse(bytes);assert.equal(candidate.correction.parentSha256,sha(original));assert.equal(candidate.provenance.priceSide,'UNKNOWN');assert.equal(candidate.provenance.account,'UNKNOWN');assert.equal(candidate.provenance.conversionIdentity,'UNKNOWN');assert.equal(candidate.correction.requiresExplicitPromotion,true);
});
test('identical candidate writes are idempotent and exclusive',async t=>{
 const x=await setup(t);await x.write([row()]);const a=await x.write([row(),row(5)]);const stat=await fs.stat(a.candidatePath);const b=await x.write([row(),row(5)]);assert.equal(a.candidatePath,b.candidatePath);assert.equal((await fs.stat(a.candidatePath)).mtimeMs,stat.mtimeMs);assert.equal(b.changed,false);
});
test('new month is created once; subsequent rows cannot replace it',async t=>{
 const x=await setup(t);const first=await x.write([row()]);assert.equal(first.promoted,true);const bytes=await fs.readFile(x.active);const next=await x.write([row(),row(5)]);assert.deepEqual(await fs.readFile(x.active),bytes);assert.equal(next.promoted,false);assert.equal(x.manifest.symbols.EURUSD['2024-01'].count,1);
});
test('identical active rows create no candidate and preserve bytes',async t=>{
 const x=await setup(t);await x.write([row()]);const bytes=await fs.readFile(x.active);const same=await x.write([row()]);assert.equal(same.changed,false);assert.equal(same.candidatePath,null);assert.deepEqual(await fs.readFile(x.active),bytes);
});
for(const [name,rows] of [
 ['equal duplicate',[row(),row()]],['conflicting duplicate',[row(),{...row(),close:2.5}]],['null OHLC',[{...row(),open:null}]],['invalid OHLC',[{...row(),high:1}]],['off grid',[{...row(),timestamp:'2024-01-01T00:01:00Z'}]],['malformed calendar timestamp',[{...row(),timestamp:'2024-02-30T00:00:00Z'}]],
])test(`rejects ${name} without archive mutation`,async t=>{const x=await setup(t);await x.write([row()]);const before=await fs.readFile(x.active);await assert.rejects(x.write(rows),/duplicate|OHLC|grid|timestamp/i);assert.deepEqual(await fs.readFile(x.active),before);});
test('concurrent first writers do not overwrite active bytes',async t=>{const x=await setup(t);const results=await Promise.all([x.write([row()]),x.write([{...row(),close:2.5}])]);assert.equal(results.filter(r=>r.promoted).length,1);assert.equal(results.filter(r=>r.candidatePath).length,1);});
