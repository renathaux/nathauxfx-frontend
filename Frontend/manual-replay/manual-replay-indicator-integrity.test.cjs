'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={window:{}};vm.runInNewContext(fs.readFileSync(__dirname+'/manual-replay-indicator.js','utf8'),context);
const create=options=>context.window.NathauxReplayIndicator.create({integrityVersion:2,...options});
const start=Date.parse('2025-07-01T00:00:00Z')/1000;
const values=[[10,11,9,10],[10,10.5,8,9],[8,9,5,7],[8,9.5,8,9],[9,10,9,9.5],[6,7,4,6.5],[7,8,6,7.5],[10,10.5,9,9.2],[9,11,8.9,10.6]];
const bars=values.map(([open,high,low,close],i)=>({time:start+300*i,open,high,low,close}));
const plain=x=>JSON.parse(JSON.stringify(x));
const mirror=b=>({...b,open:30-b.open,high:30-b.low,low:30-b.high,close:30-b.close});
const tail=(open,high,low,close,offset=9)=>({time:start+300*offset,open,high,low,close});
test('integrity opt-in declares signal-close availability and keeps original default unchanged',()=>{
 const t=create().sync(bars).trades[0];assert.equal(t.signalTime,start+2700);assert.equal(t.signalCandleTime,start+2400);assert.equal(t.availableAt,start+2700);assert.equal(t.entryTime,t.availableAt);assert.equal(t.entryModel,'SIGNAL_CLOSE');
 const legacy=context.window.NathauxReplayIndicator.create().sync(bars).trades[0];assert.equal(legacy.entryTime,start+2400);assert.equal(legacy.availableAt,undefined);
});
for(const side of ['BUY','SELL'])test(side+' golden open fills and intrabar ambiguity',()=>{
 const f=side==='BUY'?x=>x:mirror;const fixture=bars.map(f);assert.equal(create().sync(fixture.slice(0,8)).trades.length,0);
 const entry=create().sync(fixture).trades[0];assert.equal(entry.side,side);assert.equal(entry.entryIndex,8);assert.ok(Math.abs(entry.risk-6.6)<1e-10);
 const stopped=create().sync([...fixture,f(tail(2,3,1,2))]).trades[0];assert.equal(stopped.exitPrice,f(tail(2,3,1,2)).open);assert.ok(Math.abs(stopped.r-(-8.6/6.6))<1e-10);
 const target=create().sync([...fixture,f(tail(26,27,25,26))]).trades[0];assert.equal(target.exitPrice,entry.tp);assert.equal(target.r,2);
 const both=create().sync([...fixture,f(tail(10,25,3,10))]);assert.equal(both.trades[0].result,'AMBIGUOUS');assert.equal(both.trades[0].r,null);assert.equal(both.stats.netR,0);assert.equal(both.stats.ambiguityPolicy,'excluded');
});
test('each prefix, rewind and interior correction equal a fresh batch ledger',()=>{
 const fixture=[...bars,tail(11,25,8,24)];const replay=create();for(let i=0;i<=fixture.length;i++)assert.deepEqual(plain(replay.sync(fixture.slice(0,i))),plain(create().sync(fixture.slice(0,i))));
 replay.sync(fixture.slice(0,6));assert.deepEqual(plain(replay.sync(fixture)),plain(create().sync(fixture)));
 const corrected=fixture.map(b=>({...b}));corrected[8].close=9.5;assert.deepEqual(plain(replay.sync(corrected)),plain(create().sync(corrected)));assert.equal(replay.snapshot().trades.length,0);
});
test('strict validation rejects raw index atomically without coercion, sort or dropping',()=>{
 for(const replacement of [{...bars[3],open:null},{...bars[3],time:bars[2].time},{...bars[3],time:bars[3].time+1},{...bars[3],open:100},{...bars[3],close:'9'}]){
 const e=create();const before=plain(e.sync(bars.slice(0,3)));const invalid=bars.map(x=>({...x}));invalid[3]=replacement;assert.throws(()=>e.sync(invalid),err=>err.rawIndex===3);assert.deepEqual(plain(e.snapshot()),before);
 }
});
test('unverified gaps quarantine open exposure, while scheduled gaps execute at actual open',()=>{
 const gap=tail(2,3,1,2,12);const unknown=create().sync([...bars,gap]);assert.equal(unknown.trades[0].result,'QUARANTINED');assert.equal(unknown.trades[0].r,null);assert.equal(unknown.stats.netR,0);
 const known=create({classifyGap:()=>({classification:'SCHEDULED_CLOSURE'})}).sync([...bars,gap]);assert.equal(known.trades[0].exitPrice,2);assert.equal(known.continuity[0].classification,'SCHEDULED_CLOSURE');
});
test('gaps clear pending setups; missing history cannot fabricate cross-gap signals',()=>{
 const fixture=bars.map(x=>({...x}));fixture[8].time+=900;const result=create().sync(fixture);assert.equal(result.trades.length,0);assert.equal(result.processedCandles,9);
});
test('pivots require right confirmation bars and HTF is available only at completed close',()=>{
 const e=create();assert.equal(e.sync(bars.slice(0,2)).structureState.higherTimeframeBars,0);
 const m15=e.sync(bars.slice(0,3)).structureState;assert.equal(m15.higherTimeframeBars,1);assert.equal(m15.higherTimeframeAvailableAt,start+900);
 assert.equal(e.sync(bars.slice(0,4)).structureState.swingLow,null);
 assert.equal(e.sync(bars.slice(0,5)).structureState.swingLow.index,2);
});
test('scheduled closures preserve confirmed structure but cannot complete a partial HTF bucket',()=>{
 const e=create({classifyGap:()=>({classification:'SCHEDULED_CLOSURE'})});e.sync(bars.slice(0,5));
 const after=[...bars.slice(0,5),{...bars[5],time:start+2400}];
 const s=e.sync(after);assert.equal(s.structureState.higherTimeframeBars,1);assert.equal(s.structureState.swingLow.index,2);assert.equal(s.processedCandles,6);
});
test('sparse rows and calendar rollover timestamps are rejected at their raw index',()=>{
 const sparse=bars.slice();delete sparse[3];assert.throws(()=>create().sync(sparse),e=>e.rawIndex===3);
 const invalid=bars.map(b=>({...b}));invalid[3]={...invalid[3],timestamp:'2026-02-30T00:00:00Z'};assert.throws(()=>create().sync(invalid),e=>e.rawIndex===3);
});
