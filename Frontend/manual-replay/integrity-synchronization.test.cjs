'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const frontend=path.resolve(__dirname,'..');
function indicator(){const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'manual-replay-indicator.js'),'utf8'),context);return options=>context.window.NathauxReplayIndicator.create({integrityVersion:2,...options});}
function worker(data){const sent=[],context={};context.self=context;context.postMessage=x=>sent.push(x);context.importScripts=(...urls)=>{for(const url of urls){const local=path.join(frontend,url.split('?')[0]);vm.runInContext(fs.readFileSync(local,'utf8'),context,{filename:local});}};vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'indicator-backtest-worker.js'),'utf8'),context);context.onmessage({data});assert.equal(sent.length,1);assert.equal(sent[0].error,undefined,sent[0].error);return sent[0];}
const plain=x=>JSON.parse(JSON.stringify(x));
const signals=s=>s.trades.map(({id,side,entryIndex,signalCandleTime,signalTime,availableAt,entryTime,entry,sl,tp,risk,rr})=>({id,side,entryIndex,signalCandleTime,signalTime,availableAt,entryTime,entry,sl,tp,risk,rr}));
const ledger=s=>plain({signals:signals(s),trades:s.trades});
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const evidence=[];
for(const symbol of ['EURUSD','XAUUSD'])test(symbol+' July 2025 exact batch/replay shared signal and trade ledgers',()=>{
 const file=path.join(frontend,'replay-data',symbol,'2025-07.json'),raw=fs.readFileSync(file),archive=JSON.parse(raw),candles=archive.candles,create=indicator();
 const batch=create().sync(candles),replay=create();let last;
 for(let i=1;i<=candles.length;i++)last=replay.sync(candles.slice(0,i));
 assert.ok(batch.trades.length>0,'representative archive must exercise actual signals');assert.deepEqual(ledger(last),ledger(batch));assert.deepEqual(plain(last.stats),plain(batch.stats));
 for(const t of batch.trades){const candleStart=Date.parse(candles[t.entryIndex].timestamp)/1000;assert.equal(t.signalCandleTime,candleStart);assert.equal(t.signalTime,candleStart+300);assert.equal(t.availableAt,t.signalTime);assert.equal(t.entryTime,t.availableAt);}
 const cut=Math.floor(candles.length*.63);replay.sync(candles.slice(0,cut));assert.deepEqual(ledger(replay.sync(candles)),ledger(batch));
 evidence.push({symbol,month:'2025-07',archiveSha256:crypto.createHash('sha256').update(raw).digest('hex'),candles:candles.length,signals:signals(batch).length,trades:batch.trades.length,resultCounts:batch.trades.reduce((a,t)=>(a[t.result||'OPEN']=(a[t.result||'OPEN']||0)+1,a),{}),batchLedgerSha256:hash(ledger(batch)),incrementalLedgerSha256:hash(ledger(last)),rewindLedgerSha256:hash(ledger(replay.snapshot())),policy:plain(batch.executionPolicy)});
});
test('interior corrected prefix, activation and repeated rewind rebuild every signal and trade',()=>{
 const candles=JSON.parse(fs.readFileSync(path.join(frontend,'replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,600),create=indicator(),engine=create();
 const original=engine.sync(candles);assert.ok(original.trades.length>0);
 const i=original.trades[0].entryIndex,corrected=candles.map(b=>({...b}));corrected[i].close=corrected[i].open;
 const fresh=create().sync(corrected);assert.notDeepEqual(ledger(fresh),ledger(original));assert.deepEqual(ledger(engine.sync(corrected)),ledger(fresh));
 engine.sync(corrected.slice(0,i));assert.deepEqual(ledger(engine.sync(corrected)),ledger(fresh));
 assert.deepEqual(ledger(engine.sync(corrected,{signalStartIndex:i+1})),ledger(create().sync(corrected,{signalStartIndex:i+1})));
});
test('actual shared worker dispatch uses v2 identical settings and ledgers',()=>{
 const candles=JSON.parse(fs.readFileSync(path.join(frontend,'replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,600),options={rr:1.5,confirmation:'directional'},signalStartIndex=25;
 const expected=indicator()(options).sync(candles,{signalStartIndex});const actual=worker({integrityVersion:2,candles,rr:options.rr,filters:{confirmation:options.confirmation},signalStartIndex,calendar:null});
 assert.deepEqual(ledger(actual),ledger(expected));assert.deepEqual(plain(actual.stats),plain(expected.stats));
});
test.after(()=>{if(process.env.INTEGRITY_EVIDENCE_PATH)fs.writeFileSync(process.env.INTEGRITY_EVIDENCE_PATH,JSON.stringify({integrityVersion:2,ambiguityPolicies:{sharedIndicator:'excluded',V22:'stop-first'},calendar:'unverified; no empirical closure certification',comparisons:evidence},null,2)+'\n');});
test('actual n22 integrity worker dispatch equals the versioned module ledgers',()=>{
 const candles=JSON.parse(fs.readFileSync(path.join(frontend,'replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,900);
 const data={n22:true,integrityVersion:2,includeLedgers:true,candles,start:Date.parse(candles[0].timestamp),split:Date.parse(candles[450].timestamp),end:Date.parse(candles.at(-1).timestamp)+300000,cost:0.0001,risk:0.01,calendar:null};
 const context={self:{}};vm.createContext(context);for(const file of ['historical-integrity.js','integrity-backtest.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context);
 const expected=context.self.NathauxIntegrityBacktest.runV22(data),actual=worker(data);assert.equal(actual.integrityVersion,2);assert.equal(actual.strategyVersion,'V22/integrity-2');assert.deepEqual(plain(actual),plain(expected));
 assert.ok(Array.isArray(actual.signals));assert.ok(Array.isArray(actual.ledgers));
 evidence.push({route:'n22/integrity-2',signals:actual.signals.length,ledgers:actual.ledgers.length,workerSignalsSha256:hash(actual.signals),moduleSignalsSha256:hash(expected.signals),workerLedgersSha256:hash(actual.ledgers),moduleLedgersSha256:hash(expected.ledgers)});
});
test('unsupported legacy flag never silently dispatches the shared V1 integrity strategy',()=>{assert.throws(()=>worker({integrityVersion:2,v4:true,candles:[]}),/unsupported|Unsupported/);});
test('shared worker excludes forming and future candles at explicit cutoff',()=>{const candles=JSON.parse(fs.readFileSync(path.join(frontend,'replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,20);const end=Date.parse(candles[10].timestamp)+150000;const result=worker({integrityVersion:2,candles,end,rr:2});assert.equal(result.processedCandles,10);assert.deepEqual(ledger(result),ledger(indicator()().sync(candles.slice(0,10))));});
