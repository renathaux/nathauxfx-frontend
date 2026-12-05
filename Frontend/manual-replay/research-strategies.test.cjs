'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
function api(){return require('./research-strategies.js');}
const start=Date.parse('2025-07-01T00:00:00Z'),STEP=300000;
const values=[[10,11,9,10],[10,10.5,8,9],[8,9,5,7],[8,9.5,8,9],[9,10,9,9.5],[6,7,4,6.5],[7,8,6,7.5],[10,10.5,9,9.2],[9,11,8.9,10.6]];
const candles=values.map(([open,high,low,close],i)=>({timestamp:new Date(start+i*STEP).toISOString(),open,high,low,close}));
const base={strategyId:'V1',candles,config:{from:start,to:start+20*STEP,initialBalance:10000,riskFraction:.01,cost:0}};
const plain=x=>JSON.parse(JSON.stringify(x));
test('registry identifies every original major, minor and report without substitution',()=>{
 const r=api().registry;for(let i=1;i<=22;i++)assert.ok(r.find(x=>x.id==='V'+i));for(const id of ['V8.1','V13.1',...Array.from({length:9},(_,i)=>'V16.'+(i+1)),'V17.1','V17.2','V17.3'])assert.ok(r.find(x=>x.id===id));
 for(const row of r){assert.match(row.sourceSha256,/^[a-f0-9]{64}$/);assert.ok(row.classification);assert.ok(row.status);assert.ok(row.reason);}
 assert.throws(()=>api().runRequest({...base,strategyId:'V23'}),/Unknown strategy/);assert.throws(()=>api().runRequest({...base,strategyId:'V21'}),/statistical|unsupported|unavailable/i);
});
test('V1 emits original first signal levels with close availability and corrected next-open entry',()=>{
 const result=api().runRequest({...base,candles:[...candles,{timestamp:new Date(start+9*STEP).toISOString(),open:12,high:29,low:11,close:28}]});
 assert.equal(result.signals.length,1);const s=result.signals[0];assert.equal(s.signalTime,start+9*STEP);assert.equal(s.availableAt,s.signalTime);assert.equal(s.stop,4);assert.equal(s.referencePrice,10.6);assert.equal(s.rr,2);
 assert.equal(result.trades[0].entryTime,start+9*STEP);assert.equal(result.trades[0].entry,12);
});
test('V1 detector obeys causal core occupancy and never reads legacy trade outcomes',()=>{
 const detector=api().createDetector('V1',{});let intents=[];for(let i=0;i<candles.length;i++)intents.push(...detector.onClose(candles[i],{position:i>=4?{id:'active'}:null,pending:null,halted:false}));assert.equal(intents.length,0);
 const fresh=api().createDetector('V1',{});for(let i=0;i<candles.length;i++)intents.push(...fresh.onClose(candles[i],{position:null,pending:null,halted:false}));assert.equal(intents.length,1);
});
test('V1/V2 optional filter identity is preserved rather than substituted with default',()=>{
 const r=api().runRequest({...base,strategyId:'V2',configuration:{minGap:100}});assert.equal(r.signals.length,0);assert.equal(r.strategyId,'V2');assert.equal(r.configuration.minGap,100);
 assert.throws(()=>api().runRequest({...base,configuration:{imaginaryFilter:true}}),/Unknown.*configuration/i);
});
test('future candles cannot alter previously available adapter intents',()=>{
 const first=api().runRequest(base).signals;const future={timestamp:new Date(start+9*STEP).toISOString(),open:100,high:150,low:50,close:120};const after=api().runRequest({...base,candles:[...candles,future]}).signals.filter(s=>s.availableAt<=start+9*STEP);assert.deepEqual(plain(after),plain(first));
});
test('request rejects conflicting aliases and unknown identity/management settings',()=>{
 assert.throws(()=>api().runRequest({...base,start:start+STEP}),/conflict/i);assert.throws(()=>api().runRequest({...base,config:{...base.config,protect:true}}),/Unsupported|Unknown/i);
});
test('V22 retains exact phase2 signal rules and runs selected fixed engine on shared core',()=>{
 const archive=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,1000),from=Date.parse(archive[0].timestamp),to=Date.parse(archive.at(-1).timestamp)+STEP;
 const H=require('./historical-integrity.js'),legacy=require('./integrity-backtest.js');const configuration={engine:'B M15 EMA reversion',session:'07–13',stop:'10',exit:'2'};
 const expected=legacy.buildSignals({candles:archive,start:from,end:to}).signals.filter(s=>s.engine===configuration.engine&&s.session===configuration.session);
 const result=api().runRequest({strategyId:'V22',symbol:'EURUSD',candles:archive,configuration,config:{from,to,initialBalance:10000,riskFraction:.01,cost:.0001}});
 assert.ok(expected.length>0);assert.deepEqual(result.signals.map(s=>[s.signalTime,s.side,s.signalIndex,s.horizonBars]),expected.map(s=>[s.t,s.side,s.i,s.horizon]));assert.ok(result.signals.every(s=>s.stopDistance===.001));assert.equal(result.engineVersion,require('./research-execution.js').version);
});
test('incremental runner and batch yield identical signals, fills, trades and equity after rewind reconstruction',()=>{
 const input={...base,candles:[...candles,{timestamp:new Date(start+9*STEP).toISOString(),open:12,high:29,low:11,close:28}]};
 const runner=api().createRunner(input);for(const b of input.candles)runner.advance(b);assert.deepEqual(plain(runner.finish()),plain(api().runRequest(input)));
 const rewound=api().createRunner(input);for(const b of input.candles.slice(0,5))rewound.advance(b);assert.equal(rewound.snapshot().signals.length,0);for(const b of input.candles.slice(5))rewound.advance(b);assert.deepEqual(plain(rewound.finish()),plain(api().runRequest(input)));
});
for(const id of ['V4','V5','V6','V7'])test(id+' explicit fixed candidate preserves identity and uses shared execution',()=>{
 const configuration=api().defaultConfiguration(id),archive=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles.slice(0,1000);
 const result=api().runRequest({strategyId:id,candles:archive,configuration,config:{from:Date.parse(archive[0].timestamp),to:Date.parse(archive.at(-1).timestamp)+STEP,initialBalance:10000,riskFraction:.005,cost:0}});
 assert.equal(result.strategyId,id);assert.deepEqual(result.configuration,configuration);assert.equal(result.engineVersion,require('./research-execution.js').version);assert.equal(result.migration.selection,'FIXED_FIRST_ORIGINAL_CONFIGURATION_NO_SEARCH');
});
function legacyCandidateSignals(id,input,configuration){
 const source=fs.readFileSync(path.join(__dirname,'indicator-backtest-worker.js'),'utf8'),name=id.toLowerCase(),startFunction=source.indexOf('function '+name+'(data)'),next=source.indexOf('\nfunction ',startFunction+1),body=source.slice(startFunction,next<0?source.length:next);
 const inputBars=input.map(x=>({t:Date.parse(x.timestamp),o:x.open,h:x.high,l:x.low,c:x.close}));let setup='',run;
 if(id==='V4')run=body.slice(body.indexOf(' function simulate('),body.indexOf(' function metric(')).replace('active={side,sl,risk,tp:close+side*2*risk};','audit.push({i,side,stop:sl,referencePrice:close});active={side,sl,risk,tp:close+side*2*risk};');
 else{
  if(id==='V6')setup=body.slice(body.indexOf(' const features=[];'),body.indexOf(' function run('));
  if(id==='V7')setup=body.slice(body.indexOf(' let bucket='),body.indexOf(' function run('));
  run=body.slice(body.indexOf(' function run('),body.indexOf(' function metric(')).replace(id==='V5'?'active={side,sl,tp,risk,t:b.t,hour};':id==='V6'?'active={side,sl:stop,tp,risk,t:b.t,hour};':'active={side,sl,tp,risk,t:b.t};',id==='V6'?'audit.push({i,side,stop,referencePrice:b.c});active={side,sl:stop,tp,risk,t:b.t,hour};':id==='V5'?'audit.push({i,side,stop:sl,referencePrice:b.c});active={side,sl,tp,risk,t:b.t,hour};':'audit.push({i,side,stop:sl,referencePrice:b.c});active={side,sl,tp,risk,t:b.t};');
 }
 const context={bars:id==='V4'?input:inputBars,stamp:i=>Date.parse(input[i].timestamp),unit:.0001,data:{cost:0},audit:[]};vm.createContext(context);vm.runInContext(setup+run,context);context[id==='V4'?'simulate':'run'](0,input.length,configuration);return context.audit;
}
for(const [id,configuration] of [['V4',{engine:'range',lookback:12,session:false,rr:2}],['V5',{engine:'wick range',rr:2,lookback:24,flat:2,costRatio:3,wick:false}],['V6',{engine:'dynamic range',rr:1.5,confirmation:'break',structure:false,wick:false}],['V7',{engine:'trend',side:'both',rr:1.5,minSL:5,maxCost:.1,bias:true}]])test(id+' first original signal matches source-isolated fixed candidate without legacy outcomes',()=>{
 const input=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles,expected=legacyCandidateSignals(id,input,configuration);assert.ok(expected.length>0,'fixture exercises original candidate');const detector=api().createDetector(id,configuration,{from:start,to:start+32*86400000});let actual=[];for(const b of input){actual.push(...detector.onClose(b,{position:null,pending:null,halted:false}));if(actual.length)break;}
 assert.ok(actual.length>0);assert.equal(actual[0].signalIndex,expected[0].i);assert.equal(actual[0].side,expected[0].side);assert.equal(actual[0].referencePrice,expected[0].referencePrice);assert.ok(Math.abs(actual[0].stop-expected[0].stop)<1e-12);
});
for(const id of ['V14','V15'])test(id+' original fixed candidate uses shared core and unsupported management fails clearly',()=>{
 const input=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles;
 const configuration=api().defaultConfiguration(id),r=api().runRequest({strategyId:id,candles:input,configuration,config:{from:start,to:start+32*86400000,initialBalance:10000,riskFraction:.005,cost:0}});assert.equal(r.strategyId,id);assert.deepEqual(r.configuration,configuration);assert.equal(r.engineVersion,require('./research-execution.js').version);
 if(id==='V15'){assert.throws(()=>api().runRequest({...base,strategyId:id,configuration:{protect:true}}),/Unsupported/);assert.throws(()=>api().runRequest({...base,strategyId:id,configuration:{entryMode:'limit'}}),/Unsupported/);}
});
test('adapter bridges verified session calendar to core exposure across scheduled closure',()=>{
 const first=[...candles,{timestamp:new Date(start+9*STEP).toISOString(),open:12,high:13,low:11,close:12}],last={timestamp:new Date(start+12*STEP).toISOString(),open:12,high:13,low:11,close:12};
 const calendar={id:'fixture-calendar',source:'fixture-source',verified:true,evidence:'synthetic-calendar-fixture',coverageStart:start,coverageEnd:start+13*STEP,sessions:[{id:'before',open:start,close:start+10*STEP,intervals:[[start,start+10*STEP]]},{id:'after',open:start+12*STEP,close:start+13*STEP,intervals:[[start+12*STEP,start+13*STEP]]}]};
 const request={...base,candles:[...first,last],calendar,dataset:{source:'fixture-source'}};
 const r=api().runRequest(request);assert.equal(r.certified,true);assert.ok(r.position);assert.equal(r.trades.filter(t=>t.reason==='UNVERIFIED_GAP').length,0);
 assert.throws(()=>api().runRequest({...request,dataset:{source:'different-source'}}),/source mismatch/i);
});
for(const id of ['V16','V17','V17.1','V17.2','V17.3'])test(id+' fixed original signal extraction is causal and uses shared fills',()=>{
 const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles;
 const request={strategyId:id,symbol:'EURUSD',candles:rows,config:{from:Date.parse(rows[0].timestamp),to:Date.parse(rows.at(-1).timestamp)+STEP,initialBalance:10000,riskFraction:.005,cost:.0001,configuration:api().defaultConfiguration(id)}};
 const r=api().runRequest(request);assert.equal(r.strategyId,id);assert.equal(r.engineRevision,'research-execution/1');
 const short=api().runRequest({...request,candles:rows.slice(0,3000)});assert.deepEqual(r.signals.filter(s=>s.availableAt<=Date.parse(rows[2999].timestamp)+STEP),short.signals);
 assert.throws(()=>api().runRequest({...request,config:{...request.config,configuration:{...request.config.configuration,management:'Partial50@1'}}}),/Unsupported|Unknown/);
});
for(const [id,name] of [['V16','v16'],['V17','v17'],['V17.1','v171'],['V17.2','v172'],['V17.3','v173']])test(id+' full-month signals match isolated untouched original first configuration',()=>{
 const source=fs.readFileSync(path.join(__dirname,'indicator-backtest-worker.js'),'utf8'),begin=source.indexOf('function '+name+'(data)'),end=source.indexOf('\nfunction v',begin+10);let body=source.slice(begin,end<0?source.length:end);
 body=id==='V16'?body.replace(' function run(',' return {sourceSignals:signals}; function run('):body.replace('diagnostics.push(d);','return {sourceSignals:signals}; diagnostics.push(d);');
 const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles,from=Date.parse(rows[0].timestamp),to=Date.parse(rows.at(-1).timestamp)+STEP,ctx={};vm.createContext(ctx);vm.runInContext(body+';this.extract='+name,ctx);
 const original=ctx.extract({candles:rows,symbol:'EURUSD',start:from,end:to,split:from+STEP,signalStartIndex:0,cost:.0001,risk:.005}).sourceSignals.filter(s=>s.t>=from&&s.t<to&&(id==='V16'||s.engine==='Range'));
 const actual=api().runRequest({strategyId:id,symbol:'EURUSD',candles:rows,config:{from,to,cost:.0001,configuration:api().defaultConfiguration(id)}}).signals;
 const fields=s=>[s.t??s.signalTime,s.side,s.entry??s.referencePrice,s.stop,s.target];assert.ok(original.length>0);assert.deepEqual(plain(actual.map(fields)),plain(original.map(fields)));
});
for(const id of ['V9','V12'])test(id+' fixed candidate preserves original feature chronology without running ranking',()=>{const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles,from=Date.parse(rows[0].timestamp),to=Date.parse(rows.at(-1).timestamp)+STEP,request={strategyId:id,symbol:'EURUSD',candles:rows,config:{from,to,cost:.0001,configuration:api().defaultConfiguration(id)}};const r=api().runRequest(request);assert.ok(r.signals.length>0);assert.equal(r.engineRevision,'research-execution/1');const short=api().runRequest({...request,candles:rows.slice(0,3000)});assert.deepEqual(r.signals.filter(s=>s.availableAt<=Date.parse(rows[2999].timestamp)+STEP),short.signals);assert.throws(()=>api().runRequest({...request,config:{...request.config,configuration:{optimize:true}}}),/Unknown/);});
test('V9 allows only original grid values and defaults to first original candidate',()=>{assert.deepEqual(api().defaultConfiguration('V9'),{event:'both',confirmation:'engulfing',minRR:1.5});assert.throws(()=>api().runRequest({...base,strategyId:'V9',config:{...base.config,configuration:{minRR:1}}}),/Unsupported/);const r=api().runRequest({...base,strategyId:'V9',config:{...base.config,configuration:{minRR:3}}});assert.equal(r.configuration.minRR,3);});
test('unsupported top-level instructions are rejected instead of silently ignored',()=>{assert.throws(()=>api().runRequest({...base,optimize:true}),/Unknown research request/);assert.throws(()=>api().runRequest({...base,v17:true}),/Unknown research request/);});
test('V17 minor configurations retain their actual target identities and reject invented engines',()=>{for(const [id,engine] of [['V17.1','Boundary'],['V17.2','Internal'],['V17.3','Internal']]){assert.equal(api().defaultConfiguration(id).engine,engine);assert.throws(()=>api().runRequest({...base,strategyId:id,config:{...base.config,configuration:{engine:'Continuation'}}}),/Unsupported/);}const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles;for(const [id,engine] of [['V17.1','Wick'],['V17.2','External'],['V17.3','External']]){const r=api().runRequest({strategyId:id,symbol:'EURUSD',candles:rows,config:{from:Date.parse(rows[0].timestamp),to:Date.parse(rows.at(-1).timestamp)+STEP,configuration:{engine}}});assert.equal(r.configuration.engine,engine);assert.ok(r.signals.every(s=>s.engine===engine));}});
for(const [id,name,engine,key] of [['V17.1','v171','Wick','wick'],['V17.2','v172','External','external'],['V17.3','v173','External','external']])test(id+' alternate target equals untouched original target field for every signal',()=>{const source=fs.readFileSync(path.join(__dirname,'indicator-backtest-worker.js'),'utf8'),begin=source.indexOf('function '+name+'(data)'),end=source.indexOf('\nfunction v',begin+10);const body=source.slice(begin,end<0?source.length:end).replace('diagnostics.push(d);','return {sourceSignals:signals}; diagnostics.push(d);'),ctx={};vm.createContext(ctx);vm.runInContext(body+';this.extract='+name,ctx);const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../replay-data/EURUSD/2025-07.json'),'utf8')).candles,from=Date.parse(rows[0].timestamp),to=Date.parse(rows.at(-1).timestamp)+STEP;const expected=ctx.extract({candles:rows,symbol:'EURUSD',start:from,end:to,cost:.0001,risk:.005}).sourceSignals.filter(s=>s.t>=from&&s.t<to&&Number.isFinite(s[key])).map(s=>[s.t,s.side,s[key]]);const actual=api().runRequest({strategyId:id,symbol:'EURUSD',candles:rows,config:{from,to,cost:.0001,configuration:{engine}}}).signals.map(s=>[s.signalTime,s.side,s.target]);assert.ok(expected.length);assert.deepEqual(plain(actual),plain(expected));});
