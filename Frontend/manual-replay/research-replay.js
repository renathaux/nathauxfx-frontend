/* Presentation bridge only: all signal, execution and accounting work stays in the shared registry/core. */
(function(root,factory){
 const common=typeof module==='object'&&module.exports;
 const api=factory(common?require('./research-controlled.js'):root.NathauxControlledResearch);
 if(common)module.exports=api;else root.NathauxResearchReplay=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(defaultRegistry){
 'use strict';
 const STEP=300000;
 const stamp=b=>typeof b.timestamp==='number'?b.timestamp:Date.parse(b.timestamp);
 const key=b=>[b.timestamp,b.open,b.high,b.low,b.close].join('|');
 function trade(row){return row?{...row,side:row.side===1?'BUY':'SELL',sl:row.stop,tp:row.target,entryTime:row.entryTime/1000,exitTime:row.exitTime==null?null:row.exitTime/1000}:null;}
 function presentation(coreResult,processedCandles){
  return {integrityVersion:3,coreResult,processedCandles,stats:{...coreResult.metrics,signals:coreResult.signals.length},
   trades:coreResult.trades.map(trade),activeTrade:trade(coreResult.position),setup:null,lastSignal:null,zones:[],
   markers:coreResult.signals.map(s=>({time:s.signalCandleTime/1000,position:s.side===1?'belowBar':'aboveBar',color:s.side===1?'#18b994':'#ef5350',shape:s.side===1?'arrowUp':'arrowDown',text:'V1 signal'}))};
 }
 function create(options={}){
  const registry=options.registry||defaultRegistry;
  if(!registry?.createRunner)throw Error('Shared research engine is unavailable');
  let runner=null,keys=[],source=null,revision=null,configKey=null,cached=null,savedSettings=null;let revealed=[];
  function reset(){runner=null;keys=[];source=null;revision=null;configKey=null;cached=null;}
  function sync(candles,settings={}){
   const count=settings.endIndex==null?candles.length:Math.min(candles.length,settings.endIndex+1);
   if(!count){reset();return null;}
   const signalStartIndex=settings.signalStartIndex??0;
   if(signalStartIndex>=count)throw Error('Replay activation candle has not been revealed');
   const config={from:stamp(candles[signalStartIndex])+STEP,to:settings.to??options.to,
    initialBalance:settings.initialBalance??options.initialBalance??10000,riskFraction:settings.riskFraction??options.riskFraction??.005,cost:settings.cost??options.cost??.0001,
    configuration:{rr:settings.rr??options.rr??2},signalStartIndex};
   if(!Number.isFinite(config.to))throw Error('Replay session end is required');
   const nextKey=JSON.stringify([config,settings.dataset??options.dataset??null,settings.calendar??options.calendar??null]);
   let rebuild=!runner||count<keys.length||nextKey!==configKey||settings.revision!==revision;
   // The UI retains one immutable source array. A replaced array or explicit revision
   // verifies the consumed prefix, while ordinary forward steps do no prefix scan.
   if(!rebuild&&source!==candles)for(let i=0;i<keys.length;i++)if(key(candles[i])!==keys[i]){rebuild=true;break;}
   if(rebuild){runner=registry.createRunner({strategyId:'V1',symbol:settings.symbol??options.symbol??'EURUSD',candles:[],config,dataset:settings.dataset??options.dataset??null,calendar:settings.calendar??options.calendar??null});keys=[];cached=null;}
   savedSettings={...settings,to:config.to,initialBalance:config.initialBalance,riskFraction:config.riskFraction,cost:config.cost,rr:config.configuration.rr,symbol:settings.symbol??options.symbol??'EURUSD',dataset:settings.dataset??options.dataset??null,calendar:settings.calendar??options.calendar??null,endIndex:count-1};revealed=candles.slice(0,count).map(b=>({...b}));source=candles;revision=settings.revision;configKey=nextKey;
   const advanced=count>keys.length;
   for(let i=keys.length;i<count;i++){runner.advance(candles[i]);keys.push(key(candles[i]));}
   if(advanced||!cached){cached=presentation(runner.snapshot(),count);cached.revealedThrough=stamp(candles[count-1])+STEP;}
   return cached;
  }
  function checkpoint(){if(!cached)throw Error('No revealed research state');return {schema:'research-replay-event-state/1',engineVersion:'research-execution/4-exact-boundaries',candles:revealed,settings:savedSettings};}
  function restore(raw){const c=JSON.parse(JSON.stringify(raw));if(c.schema!=='research-replay-event-state/1'||c.engineVersion!=='research-execution/4-exact-boundaries'||!Array.isArray(c.candles)||!c.candles.length||c.settings?.endIndex!==c.candles.length-1)throw Error('Invalid research checkpoint');options={...options,to:c.settings.to,initialBalance:c.settings.initialBalance,riskFraction:c.settings.riskFraction,cost:c.settings.cost,rr:c.settings.rr,symbol:c.settings.symbol,dataset:c.settings.dataset,calendar:c.settings.calendar};reset();return sync(c.candles,c.settings);}
  return {sync,reset,snapshot:()=>cached,checkpoint,restore};
 }
 return {create};
});
