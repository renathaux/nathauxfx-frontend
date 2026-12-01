self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=5');
self.onmessage=({data})=>{try{
 if(data.v4){self.postMessage(v4(data));return;}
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
 const years=(data.split-Date.parse(data.candles[data.signalStartIndex].timestamp))/(365.25*86400000);
 const validationYears=(Date.parse(data.candles.at(-1).timestamp)-data.split)/(365.25*86400000);
 const total=data.day?288:480;
 for(const rr of (data.day?[2]:[1,1.5,2,2.5,3]))for(const setupWindow of (data.day?[4,8,12,24]:[4]))for(const confirmation of (data.day?['engulfing','directional','retest']:['engulfing']))for(const mask of (data.day?[0,4,8,12]:Array.from({length:16},(_,i)=>i)))for(const gap of [0,.5,1,1.5,2,3]){
 const config={rr,setupWindow,confirmation,structure:!!(mask&1),major:!!(mask&2),retest:!!(mask&4),session:!!(mask&8),minGap:gap*unit};
 const m=run(train,data.signalStartIndex,config);
 rows.push({config,gap,train:m,score:m.n>=Math.max(30,data.day?data.minAnnual*years:0)&&m.ret>0&&m.pf>1?m.ret/(1+m.dd):-Infinity});
 if(rows.length%5===0)self.postMessage({progress:rows.length,total});
 }
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf||b.train.n-a.train.n);
 const finalists=rows.filter(x=>Number.isFinite(x.score)).slice(0,10);
 for(const x of finalists)x.validation=run(validation,offset,x.config);
 return {optimizer:true,total,years,validationYears,rows:rows.slice(0,20),qualified:rows.filter(x=>Number.isFinite(x.score)).length,finalists:finalists.length};
}

function v4(data){
 const bars=data.candles, split=bars.findIndex(c=>Date.parse(c.timestamp)>=data.split), start=data.signalStartIndex;
 if(split<=start||split>=bars.length)throw Error('Invalid split');
 const year=365.25*86400000, stamp=i=>Date.parse(bars[i].timestamp);
 const years=(stamp(split)-stamp(start))/year, validationYears=(stamp(bars.length-1)-stamp(split))/year;
 function simulate(from,to,config){
 let active=null, pending=null, trades=[], ema=0, prevEma=0;
 const begin=Math.max(0,from-200);
 for(let i=begin;i<to;i++){
 const c=bars[i], close=+c.close, hi=+c.high, lo=+c.low, open=+c.open;
 prevEma=ema;ema=i===begin?close:ema+(close-ema)*2/51;
 if(active){const stop=active.side===1?lo<=active.sl:hi>=active.sl,target=active.side===1?hi>=active.tp:lo<=active.tp;if(stop||target){trades.push((stop?-1:2)-data.cost/active.risk);active=null;}else continue;}
 if(i<from||i<begin+50)continue;
 const hour=new Date(stamp(i)+300000).getUTCHours();if(config.session&&(hour<7||hour>=21)){pending=null;continue;}
 const hist=bars.slice(i-config.lookback,i), high=Math.max(...hist.map(x=>+x.high)),low=Math.min(...hist.map(x=>+x.low)),width=high-low;
 const atr=hist.reduce((s,x)=>s+(+x.high-+x.low),0)/hist.length;
 if(!(atr>0))continue;
 let side=0,sl=0;
 if(config.engine==='range'&&Math.abs(ema-prevEma)<atr*.08&&width>atr*3){if(lo<=low+width*.15&&close>open&&close>low){side=1;sl=Math.min(lo,low)-atr*.2;}else if(hi>=high-width*.15&&close<open&&close<high){side=-1;sl=Math.max(hi,high)+atr*.2;}}
 if(config.engine==='continuation'){
 if(pending&&i-pending.i>12)pending=null;
 if(pending&&i>pending.i){if(pending.side===1&&lo<=pending.level&&close>pending.level&&close>open&&close>ema){side=1;sl=lo-atr*.2;}else if(pending.side===-1&&hi>=pending.level&&close<pending.level&&close<open&&close<ema){side=-1;sl=hi+atr*.2;}}
 if(!side&&close>high&&close>ema&&ema>prevEma)pending={side:1,level:high,i};else if(!side&&close<low&&close<ema&&ema<prevEma)pending={side:-1,level:low,i};
 }
 if(side){const risk=Math.abs(close-sl);if(risk>=atr*.5&&risk<=atr*4){active={side,sl,risk,tp:close+side*2*risk};pending=null;}}
 }
 return trades;
 }
 function metric(rs){let e=1,p=1,dd=0,g=0,l=0;for(const r of rs){e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,r);l+=Math.max(0,-r);}return {n:rs.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100};}
 const rows=[],configs=[];
 for(const engine of ['range','continuation','reversal'])for(const lookback of [12,24,48])for(const session of [false,true])configs.push({engine,lookback,session,rr:2});
 function run(a,b,c){if(c.engine!=='reversal')return metric(simulate(a,b,c));const begin=Math.max(0,a-9000);const t=self.NathauxReplayIndicator.create({rr:2,setupWindow:c.lookback,session:c.session,retest:true,minGap:data.gap}).sync(bars.slice(begin,b),{signalStartIndex:a-begin}).trades;return metric(t.filter(x=>x.result).map(x=>(x.result==='AMBIGUOUS'?-1:x.r)-data.cost/x.risk));}
 const mid=start+Math.floor((split-start)/2);
 for(const config of configs){const train=run(start,split,config),a=run(start,mid,config),b=run(mid,split,config);const ok=train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8&&a.ret>0&&b.ret>0;rows.push({config,train,score:ok?Math.min(a.pf,b.pf):-Infinity,gap:config.engine==='reversal'?data.gap:0});self.postMessage({progress:rows.length,total:configs.length});}
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf);const finalists=rows.filter(x=>Number.isFinite(x.score));for(const x of finalists)x.validation=run(split,bars.length,x.config);
 return {rows,years,validationYears,total:configs.length,qualified:finalists.length,finalists:finalists.length};
}
