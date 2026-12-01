self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=4');
self.onmessage=({data})=>{try{
 const run=filters=>{const engine=self.NathauxReplayIndicator.create({rr:data.rr,...filters});const result=engine.sync(data.candles,{signalStartIndex:data.signalStartIndex});return {trades:result.trades,stats:result.stats};};
 const selected=run(data.filters||{});
 const variants=data.compare?[['V1',{}],['M15',{structure:true}],['Major liquidity',{major:true}],['Minimum FVG',{minGap:data.gap}],['Retest',{retest:true}],['Session',{session:true}]].map(([name,f])=>({name,...run(f)})):[];
 self.postMessage({...selected,variants});
}catch(e){self.postMessage({error:e.message});}};