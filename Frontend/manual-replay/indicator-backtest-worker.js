self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=4');
self.onmessage=({data})=>{try{
 if(data.optimize){self.postMessage(optimize(data));return;}
 const run=filters=>{const engine=self.NathauxReplayIndicator.create({rr:data.rr,...filters});const result=engine.sync(data.candles,{signalStartIndex:data.signalStartIndex});return {trades:result.trades,stats:result.stats};};
 const selected=run(data.filters||{});
 const variants=data.compare?[['V1',{}],['M15',{structure:true}],['Major liquidity',{major:true}],['Minimum FVG',{minGap:data.gap}],['Retest',{retest:true}],['Session',{session:true}]].map(([name,f])=>({name,...run(f)})):[];
 self.postMessage({...selected,variants});
}catch(e){self.postMessage({error:e.message});}};
function optimize(data){
 const split=data.candles.findIndex(c=>Date.parse(c.timestamp)>=data.split);
 if(split<=data.signalStartIndex||split>=data.candles.length)throw Error('Validation split outside history');
 const train=data.candles.slice(0,split), validation=data.candles.slice(Math.max(0,split-9000)), offset=Math.min(split,9000);
 const metric=trades=>{let equity=1,peak=1,dd=0,gain=0,loss=0,n=0;for(const t of trades){if(!t.result)continue;const r=(t.result==='AMBIGUOUS'?-1:t.r)-data.cost/t.risk;n++;gain+=Math.max(0,r);loss+=Math.max(0,-r);equity*=Math.max(0,1+data.risk*r);peak=Math.max(peak,equity);dd=Math.max(dd,1-equity/peak);}return {n,pf:loss?gain/loss:gain?Infinity:0,ret:(equity-1)*100,dd:dd*100};};
 const run=(bars,index,config)=>metric(self.NathauxReplayIndicator.create(config).sync(bars,{signalStartIndex:index}).trades);
 const rows=[];const unit=data.symbol==='XAUUSD'?0.1:0.0001;
 for(const rr of [1,1.5,2,2.5,3])for(let mask=0;mask<16;mask++)for(const gap of [0,.5,1,1.5,2,3]){
 const config={rr,structure:!!(mask&1),major:!!(mask&2),retest:!!(mask&4),session:!!(mask&8),minGap:gap*unit};
 const m=run(train,data.signalStartIndex,config);
 rows.push({config,gap,train:m,score:m.n>=30&&m.ret>0&&m.pf>1?m.ret/(1+m.dd):-Infinity});
 if(rows.length%5===0)self.postMessage({progress:rows.length});
 }
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf||b.train.n-a.train.n);
 const finalists=rows.filter(x=>Number.isFinite(x.score)).slice(0,10);
 for(const x of finalists)x.validation=run(validation,offset,x.config);
 return {optimizer:true,rows:rows.slice(0,20),qualified:rows.filter(x=>Number.isFinite(x.score)).length,finalists:finalists.length};
}
