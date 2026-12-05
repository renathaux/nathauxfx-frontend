'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('./research-controlled.js'),S={...C,runRequest:r=>C.runRequest({symbol:'EURUSD',...r})},STEP=300000,start=Date.parse('2025-07-01T00:00:00Z');
const candles=[[10,11,9,10],[10,10.5,8,9],[8,9,5,7],[8,9.5,8,9],[9,10,9,9.5],[6,7,4,6.5],[7,8,6,7.5],[10,10.5,9,9.2],[9,11,8.9,10.6],[12,29,11,28]].map(([open,high,low,close],i)=>({timestamp:new Date(start+i*STEP).toISOString(),open,high,low,close}));
function api(){return require('./research-replay.js');}
const config={from:start+STEP,to:start+11*STEP,initialBalance:10000,riskFraction:.005,cost:0,configuration:{rr:2},signalStartIndex:0};
test('replay prefix and rewind expose exactly shared batch ledgers',()=>{
 const r=api().create({to:config.to,cost:0});let result;
 for(let i=0;i<candles.length;i++)result=r.sync(candles.slice(0,i+1),{signalStartIndex:0});
 const batch=S.runRequest({strategyId:'V1',candles,config});assert.deepEqual(result.coreResult,batch);assert.equal(result.coreResult.trades.length,1);assert.equal(result.activeTrade,null);
 assert.deepEqual(r.sync(candles.slice(0,9)).coreResult,S.runRequest({strategyId:'V1',candles:candles.slice(0,9),config}));assert.deepEqual(r.sync(candles).coreResult,batch);
});
test('each candle advances once; cached renders do not execute and rewind rebuilds',()=>{
 let advances=0,creates=0;const registry={...S,createRunner(request){creates++;const r=S.createRunner(request);return {...r,advance(b){advances++;return r.advance(b);}};}};
 const r=api().create({registry,to:config.to,cost:0});for(let i=1;i<=candles.length;i++)r.sync(candles.slice(0,i));assert.equal(advances,10);r.sync(candles);assert.equal(advances,10);assert.equal(creates,1);r.sync(candles.slice(0,5));assert.equal(creates,2);assert.equal(advances,15);
});
test('corrections and capital changes rebuild with revealed data only',()=>{
 const r=api().create({to:config.to,cost:0});r.sync(candles.slice(0,6));const changed=candles.slice(0,6).map(b=>({...b}));changed[2].close=6.9;
 assert.deepEqual(r.sync(changed).coreResult,S.runRequest({strategyId:'V1',candles:changed,config}));assert.equal(r.sync(changed,{initialBalance:20000}).coreResult.metadata.initialBalance,20000);
});
test('browser adapter and page select shared default and disclose freehand scope',()=>{
 const context={NathauxControlledResearch:S};vm.runInNewContext(fs.readFileSync(require.resolve('./research-replay.js'),'utf8'),context);assert.equal(typeof context.NathauxResearchReplay.create,'function');
 const html=fs.readFileSync(require('node:path').join(__dirname,'../manual-replay.html'),'utf8');assert.match(html,/<option value="3" selected>/);assert.match(html,/Freehand manual positions/);for(const name of ['research-execution','research-strategies','research-replay'])assert.ok(html.indexOf(name+'.js')<html.indexOf('manual-replay.js?v='));
 const source=fs.readFileSync(require.resolve('./manual-replay.js'),'utf8');assert.match(source,/NathauxResearchReplay\.create/);assert.match(source,/coreResult/);
});
test('full source with reveal cursor never reads future OHLC; browser core ledger equals batch',()=>{
 const context={console};for(const name of ['historical-integrity','integrity-backtest','research-rational','research-execution','research-strategies','research-eligibility','research-controlled','research-replay'])vm.runInNewContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'),context,{filename:name});
 const future={timestamp:new Date(start+10*STEP).toISOString(),get open(){throw Error('future read');}};
 const source=[...candles,future],r=context.NathauxResearchReplay.create({to:config.to,cost:0});
 const result=r.sync(source,{endIndex:9});assert.deepEqual(JSON.parse(JSON.stringify(result.coreResult)),S.runRequest({strategyId:'V1',candles,config}));assert.equal(result.revealedThrough,start+10*STEP);
 const same=r.sync(source,{endIndex:9});assert.equal(same,result);
});
test('source revisions rebuild after in-place correction and activation limits first signal',()=>{
 const source=candles.map(x=>({...x})),r=api().create({to:config.to,cost:0});r.sync(source,{endIndex:8,revision:1});source[2].close=6.9;
 assert.deepEqual(r.sync(source,{endIndex:8,revision:2}).coreResult,S.runRequest({strategyId:'V1',candles:source.slice(0,9),config}));
 const active=api().create({to:config.to,cost:0}).sync(candles,{signalStartIndex:9});assert.equal(active.coreResult.signals.length,0);assert.equal(active.coreResult.metadata.from,start+10*STEP);
});
