const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {webcrypto}=require('node:crypto');
const code=fs.readFileSync(__dirname+'/manual-replay-api.js','utf8');
function fixture(edit=()=>{}){
 const candles=Array.from({length:24},(_,i)=>({timestamp:new Date(Date.UTC(2024,0,1)+i*300000).toISOString(),open:2,high:3,low:1,close:2,volume:1}));
 const meta={count:24,first_timestamp:candles[0].timestamp,last_timestamp:candles[23].timestamp};
 const month={version:1,symbol:'EURUSD',timeframe:'5m',month:'2024-01',source:'CTRADER_CLOSED_CANDLES_STATIC_EXPORT',...meta,candles};
 const manifest={version:1,base_timeframe:'5m',source:month.source,symbols:{EURUSD:{months:['2024-01'],'2024-01':{...meta}}}};
 edit(month,manifest);
 const window={};vm.runInNewContext(code,{window,crypto:webcrypto,TextEncoder,fetch:async p=>({ok:true,json:async()=>p.endsWith('manifest.json')?manifest:month})});
 return args=>window.ManualReplayApi.loadHistory({symbol:'EURUSD',timeframe:'5m',start:'2024-01-01T00:00:00Z',end:'2024-01-01T02:00:00Z',...args});
}
for(const [name,edit,pattern] of [
 ['equal duplicate',m=>m.candles[1]={...m.candles[0]},/duplicate/i],
 ['conflicting duplicate',m=>m.candles[1]={...m.candles[0],close:2.5},/duplicate/i],
 ['offgrid',m=>m.candles[1].timestamp='2024-01-01T00:06:00.000Z',/grid/i],
 ['OHLC',m=>m.candles[1].high=1,/OHLC/i],
 ['null price',m=>m.candles[1].open=null,/OHLC/i],
 ['string price',m=>m.candles[1].open='2',/OHLC/i],
 ['malformed stamp',m=>m.candles[1].timestamp='2024-02-30T00:00:00.000Z',/timestamp/i],
 ['source mismatch',m=>m.source='other',/source/i],
 ['month mismatch',m=>m.month='2024-02',/month/i],
 ['metadata mismatch',m=>m.count=23,/metadata/i],
 ['manifest metadata mismatch',(m,x)=>x.symbols.EURUSD['2024-01'].last_timestamp=null,/metadata/i],
 ['manifest source absent',(m,x)=>delete x.source,/manifest/i],
 ['invalid volume',m=>m.candles[1].volume=null,/volume/i],
 ['nonpositive price',m=>m.candles[1].low=0,/OHLC/i],
 ['outside month',m=>m.candles[1].timestamp='2024-02-01T00:00:00.000Z',/month/i],
 ['out of order',m=>[m.candles[1],m.candles[2]]=[m.candles[2],m.candles[1]],/order/i],
 ])test(name,async()=>assert.rejects(fixture(edit)(),pattern));
test('forming M5 excluded',async()=>assert.equal((await fixture()({end:'2024-01-01T00:12:00Z'})).candles.length,2));
test('complete HTF only',async()=>assert.equal((await fixture()({timeframe:'15m',end:'2024-01-01T00:44:00Z'})).candles.length,2));
test('warmup clamped at inception',async()=>{const x=await fixture()({start:'2023-12-01T00:00:00Z',evaluationStart:'2024-01-01T00:30:00Z',clampWarmup:true});assert.equal(x.warmup.clamped,true);assert.equal(x.warmup.availableBars,6);});
test('evaluation earlier than inception rejected',async()=>assert.rejects(fixture()({start:'2023-12-01T00:00:00Z',evaluationStart:'2023-12-31T00:00:00Z',clampWarmup:true}),/inception/i));
test('missing month rejected',async()=>assert.rejects(fixture()({end:'2024-02-02T00:00:00Z'}),/downloaded/i));
test('revision stable and content sensitive, honest side',async()=>{const a=await fixture()();const b=await fixture()();const c=await fixture(m=>m.candles[1].close=2.5)();assert.match(a.dataset.revision,/^sha256:[a-f0-9]{64}$/);assert.equal(a.dataset.revision,b.dataset.revision);assert.notEqual(a.dataset.revision,c.dataset.revision);assert.equal(a.dataset.priceSide,'unknown');});

test('validation includes rows beyond requested cutoff',async()=>assert.rejects(fixture(m=>m.candles[23].open=null)({end:'2024-01-01T00:10:00Z'}),/OHLC/i));
test('warmup cannot silently clamp legacy calls',async()=>assert.rejects(fixture()({start:'2023-12-01T00:00:00Z',evaluationStart:'2024-01-01T00:30:00Z'}),/downloaded/i));
