self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=3');
self.onmessage=({data})=>{try{const engine=self.NathauxReplayIndicator.create({rr:data.rr});const result=engine.sync(data.candles,{signalStartIndex:data.signalStartIndex});self.postMessage({trades:result.trades,stats:result.stats});}catch(e){self.postMessage({error:e.message});}};