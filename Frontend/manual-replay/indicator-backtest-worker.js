self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=6');
importScripts('/manual-replay/historical-integrity.js?v=1','/manual-replay/integrity-backtest.js?v=1');
importScripts('/manual-replay/research-rational.js?v=71','/manual-replay/research-execution.js?v=71','/manual-replay/research-strategies.js?v=71','/manual-replay/research-eligibility.js?v=71','/manual-replay/research-controlled.js?v=71');
self.onmessage=({data})=>{try{
 if(data.researchRequest){self.postMessage(self.NathauxControlledResearch.runRequest(data.researchRequest));return;}
 if(data.integrityVersion===2){
  if(data.n22){self.postMessage(self.NathauxIntegrityBacktest.runV22(data));return;}
  if(data.optimize||data.day)throw Error('Integrity v2 does not optimize strategies');
  if(Object.keys(data).some(key=>data[key]&&(key==='adaptiveN'||/^v\d/.test(key)||/^n\d/.test(key))))throw Error('Unsupported legacy strategy in integrity v2; select V1 or V22 explicitly');
  if(data.end!==undefined&&!Number.isFinite(data.end))throw Error('Invalid closed-candle cutoff');
  const calendar=self.NathauxHistoricalIntegrity.createCalendar(data.calendar);
  if(calendar.verified&&data.dataset&&calendar.source!==data.dataset.source)throw Error('Calendar/data source mismatch');
  const candles=data.end===undefined?data.candles:self.NathauxHistoricalIntegrity.validate(data.candles).filter(row=>row.t+300000<=data.end);
  const config={...(data.filters||{}),rr:data.rr,integrityVersion:2,classifyGap:calendar.classifyGap};
  const result=self.NathauxReplayIndicator.create(config).sync(candles,{signalStartIndex:data.signalStartIndex});
  self.postMessage({...result,variants:[],dataset:data.dataset||null,runMetadata:{engineRevision:'V1/integrity-2',codeRevision:data.codeRevision||null,start:data.start??null,end:data.end??null,signalStartIndex:data.signalStartIndex??0,cost:data.cost??0,riskFraction:data.risk??null,config:{...data.filters,rr:data.rr},executionPolicy:result.executionPolicy}});return;
 }
 if(data.n22){self.postMessage(n22(data));return;}
 if(data.n21){self.postMessage(n21(data));return;}
 if(data.n20){self.postMessage(n20(data));return;}
 if(data.n19){self.postMessage(n19(data));return;}
 if(data.adaptiveN){self.postMessage(adaptiveN(data));return;}
 if(data.v173){self.postMessage(v173(data));return;}
 if(data.v172){self.postMessage(v172(data));return;}
 if(data.v171){self.postMessage(v171(data));return;}
 if(data.v17){self.postMessage(v17(data));return;}
 if(data.v169){self.postMessage(v169(data));return;}
 if(data.v168){self.postMessage(v168(data));return;}
 if(data.v167){self.postMessage(v167(data));return;}
 if(data.v166){self.postMessage(v166(data));return;}
 if(data.v165){self.postMessage(v165(data));return;}
 if(data.v164){self.postMessage(v164(data));return;}
 if(data.v163){self.postMessage(v163(data));return;}
 if(data.v162){self.postMessage(v162(data));return;}
 if(data.v161){self.postMessage(v161(data));return;}
 if(data.v16){self.postMessage(v16(data));return;}
 if(data.v15){self.postMessage(v15(data));return;}
 if(data.v14){self.postMessage(v14(data));return;}
 if(data.v13){self.postMessage(v13(data));return;}
 if(data.v12){self.postMessage(v12(data));return;}
 if(data.v11||data.v10){self.postMessage(v9(data));return;}
 if(data.v9){self.postMessage(v9(data));return;}
 if(data.v8){self.postMessage(v8(data));return;}
 if(data.v7){self.postMessage(v7(data));return;}
 if(data.v6){self.postMessage(v6(data));return;}
 if(data.v5){self.postMessage(v5(data));return;}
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

function v5(data){
 const bars=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close}));
 const split=bars.findIndex(c=>c.t>=data.split),start=data.signalStartIndex;
 if(split<=start||split>=bars.length)throw Error('Invalid validation split');
 const year=365.25*86400000,years=(bars[split].t-bars[start].t)/year,validationYears=(bars.at(-1).t-bars[split].t)/year;
 function run(from,to,cfg){
 let active=null, trades=[], ema=0,slow=0;
 for(let i=Math.max(0,from-200);i<to;i++){
 const b=bars[i],p=bars[i-1];ema=ema?ema+(b.c-ema)*2/21:b.c;slow=slow?slow+(b.c-slow)*2/81:b.c;
 if(active){const stop=active.side===1?b.l<=active.sl:b.h>=active.sl,target=active.side===1?b.h>=active.tp:b.l<=active.tp;if(stop||target){trades.push({...active,r:stop?-1:2});active=null;}else continue;}
 if(i<from||i<cfg.lookback+2||!p)continue;
 const hour=new Date(b.t+300000).getUTCHours();if(hour<7||hour>=21)continue;
 const h=bars.slice(i-cfg.lookback,i-1),hi=Math.max(...h.map(x=>x.h)),lo=Math.min(...h.map(x=>x.l)),width=hi-lo,atr=h.reduce((s,x)=>s+x.h-x.l,0)/h.length;
 if(!(atr>0&&width>=atr*4&&Math.abs(ema-slow)<=atr*cfg.flat))continue;
 if(p.c<lo||p.c>hi||b.c<lo||b.c>hi)continue;
 const buy=p.c<p.o&&b.c>b.o&&b.o<=p.c&&b.c>=p.o&&Math.min(p.l,b.l)<=lo+width*.2;
 const sell=p.c>p.o&&b.c<b.o&&b.o>=p.c&&b.c<=p.o&&Math.max(p.h,b.h)>=hi-width*.2;
 const side=buy?1:sell?-1:0;if(!side)continue;
 const sl=side===1?Math.min(p.l,b.l)-atr*.15:Math.max(p.h,b.h)+atr*.15,risk=Math.abs(b.c-sl);
 if(risk<Math.max(atr*.5,data.cost*cfg.costRatio)||risk>atr*4)continue;
 const tp=b.c+side*2*risk;if(side===1?tp>hi:tp<lo)continue;
 // A historical wick tip toward the target must not have been revisited by any later bar.
 let wick=false;
 for(let j=i-cfg.lookback;j<i-1;j++){const w=bars[j],tip=side===1?w.h:w.l,body=side===1?Math.max(w.o,w.c):Math.min(w.o,w.c);if(Math.abs(tip-body)<atr*.3||(side===1?tip<tp:tip>tp))continue;let filled=false;for(let k=j+1;k<=i;k++){if(side===1?bars[k].h>=tip:bars[k].l<=tip){filled=true;break;}}if(!filled){wick=true;break;}}
 if(cfg.wick&&!wick)continue;
 active={side,sl,tp,risk,t:b.t,hour};
 }
 return trades;
 }
 function metric(ts,cost){let e=1,p=1,dd=0,g=0,l=0;for(const t of ts){const r=t.r-cost/t.risk;e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,r);l+=Math.max(0,-r);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100};}
 const rows=[],total=36;
 for(const lookback of [24,48,96])for(const flat of [.5,1,2])for(const costRatio of [3,6])for(const wick of [true,false]){
 const config={engine:'wick range',rr:2,lookback,flat,costRatio,wick},ts=run(start,split,config),train=metric(ts,data.cost),gross=metric(ts,0);
 const qualified=train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8;
 rows.push({config,train,gross,gap:0,score:qualified?train.pf:-Infinity});self.postMessage({progress:rows.length,total});
 }
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf);
 const finalists=rows.filter(x=>Number.isFinite(x.score));for(const x of finalists)x.validation=metric(run(split,bars.length,x.config),data.cost);
 const best=rows[0],ts=run(start,split,best.config),groups=new Map();
 for(const t of ts){for(const k of ['All','Month '+new Date(t.t).toISOString().slice(0,7),t.hour<13?'UTC 07–13':'UTC 13–21']){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}}
 const diagnostics=Array.from(groups,([k,v])=>({k,gross:metric(v,0),net:metric(v,data.cost),avgRisk:v.reduce((s,t)=>s+t.risk,0)/v.length,winRate:v.filter(t=>t.r>0).length/v.length*100}));
 return {rows,years,validationYears,total,qualified:finalists.length,finalists:finalists.length,diagnostics};
}

function v6(data){
 const bars=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close}));
 const start=data.signalStartIndex,split=bars.findIndex(b=>b.t>=data.split),year=365.25*86400000;
 if(split<=start||split>=bars.length)throw Error('Invalid split');
 const years=(bars[split].t-bars[start].t)/year,validationYears=(bars.at(-1).t-bars[split].t)/year;
 const unit=data.symbol==='XAUUSD'?.1:.0001;
 // Precompute confirmed pivots and rolling volatility without future data.
 const features=[];let sh=null,sl=null,bias=0,atr=0;
 for(let i=0;i<bars.length;i++){const b=bars[i],p=bars[i-1]||b,tr=Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c));atr=i?atr+(tr-atr)/14:tr;
 if(i>=4){const q=bars[i-2],neighbors=[bars[i-4],bars[i-3],bars[i-1],b];if(neighbors.every(x=>q.h>x.h))sh=q.h;if(neighbors.every(x=>q.l<x.l))sl=q.l;}
 let event='';if(sh!==null&&b.c>sh&&p.c<=sh){event=bias===-1?'CHoCH':'BOS';bias=1;}else if(sl!==null&&b.c<sl&&p.c>=sl){event=bias===1?'CHoCH':'BOS';bias=-1;}
 features.push({atr,sh,sl,bias,event});}
 function run(from,to,cfg){let active=null,ts=[];
 for(let i=Math.max(from,100);i<to;i++){const b=bars[i],p=bars[i-1],f=features[i],a=f.atr;
 if(active){const stop=active.side===1?b.l<=active.sl:b.h>=active.sl,target=active.side===1?b.h>=active.tp:b.l<=active.tp;if(stop||target){ts.push({...active,r:stop?-1:cfg.rr});active=null;}else continue;}
 const hour=new Date(b.t+300000).getUTCHours();if(hour<7||hour>=21||!(a>0))continue;
 const n=a/features[i-50].atr>1.25?24:48,history=bars.slice(i-n,i-1),hi=Math.max(...history.map(x=>x.h)),lo=Math.min(...history.map(x=>x.l)),width=hi-lo;
 if(width<3*a||width>12*a||b.c<lo||b.c>hi)continue;
 let side=0;
 const bull=cfg.confirmation==='engulfing'?p.c<p.o&&b.c>b.o&&b.o<=p.c&&b.c>=p.o:cfg.confirmation==='break'?b.c>p.h&&b.c>b.o:b.l<lo&&b.c>lo&&b.c>b.o;
 const bear=cfg.confirmation==='engulfing'?p.c>p.o&&b.c<b.o&&b.o>=p.c&&b.c<=p.o:cfg.confirmation==='break'?b.c<p.l&&b.c<b.o:b.h>hi&&b.c<hi&&b.c<b.o;
 if(bull&&Math.min(b.l,p.l)<=lo+width*.25&&(!cfg.structure||f.bias!==-1))side=1;
 else if(bear&&Math.max(b.h,p.h)>=hi-width*.25&&(!cfg.structure||f.bias!==1))side=-1;
 if(!side)continue;
 const stop=side===1?Math.min(b.l,p.l)-a*.15:Math.max(b.h,p.h)+a*.15,risk=Math.abs(b.c-stop),tp=b.c+side*cfg.rr*risk;
 if(risk<Math.max(a*.5,data.cost*3)||risk>4*a||(side===1?tp>hi:tp<lo))continue;
 if(cfg.wick){let found=false;for(let j=i-n;j<i-1;j++){const w=bars[j],tip=side===1?w.h:w.l,body=side===1?Math.max(w.o,w.c):Math.min(w.o,w.c);if(Math.abs(tip-body)<a*.3||(side===1?tip<tp:tip>tp))continue;let filled=false;for(let k=j+1;k<=i;k++){if(side===1?bars[k].h>=tip:bars[k].l<=tip){filled=true;break;}}if(!filled){found=true;break;}}if(!found)continue;}
 active={side,sl:stop,tp,risk,t:b.t,hour};}
 return ts;}
 function metric(ts,cost){let e=1,p=1,dd=0,g=0,l=0;for(const t of ts){const r=t.r-cost/t.risk;e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,r);l+=Math.max(0,-r);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100};}
 const rows=[],total=36;
 for(const rr of [1.5,2,3])for(const confirmation of ['engulfing','break','sweep'])for(const structure of [true,false])for(const wick of [true,false]){const config={rr,confirmation,structure,wick,engine:'dynamic range'},ts=run(start,split,config),train=metric(ts,data.cost),ok=train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8;rows.push({config,train,gap:0,score:ok?train.pf:-Infinity});self.postMessage({progress:rows.length,total});}
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf);const finalists=rows.filter(x=>Number.isFinite(x.score));for(const x of finalists)x.validation=metric(run(split,bars.length,x.config),data.cost);
 const ts=run(start,split,rows[0].config),diagnostics=[];
 for(const [name,v] of [['All',ts],['BUY',ts.filter(t=>t.side===1)],['SELL',ts.filter(t=>t.side===-1)]])for(const cost of [0,.5*unit,unit,1.5*unit])diagnostics.push({k:name+' / cost '+cost,gross:metric(v,0),net:metric(v,cost),avgRisk:v.length?v.reduce((s,t)=>s+t.risk,0)/v.length:0,winRate:v.length?v.filter(t=>t.r>0).length/v.length*100:0});
 return {rows,years,validationYears,total,qualified:finalists.length,finalists:finalists.length,diagnostics};
}

function v7(data){
 const bars=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close})),start=data.signalStartIndex,split=bars.findIndex(b=>b.t>=data.split),year=365.25*86400000,unit=data.symbol==='XAUUSD'?.1:.0001;
 if(split<=start||split>=bars.length)throw Error('Invalid split');
 const years=(bars[split].t-bars[start].t)/year,validationYears=(bars.at(-1).t-bars[split].t)/year;
 // Completed M15 bars only; discard incomplete buckets.
 let bucket=null,fast=null,slow=null,atr=0;const features=[];
 for(let i=0;i<bars.length;i++){const b=bars[i],p=bars[i-1]||b,k=Math.floor(b.t/900000);
 if(!bucket||bucket.k!==k){if(bucket&&bucket.n===3&&bucket.k===k-1){fast=fast===null?bucket.c:fast+(bucket.c-fast)*2/21;slow=slow===null?bucket.c:slow+(bucket.c-slow)*2/51;}bucket={k,n:0,c:b.c};}bucket.n++;bucket.c=b.c;
 const tr=Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c));atr=i?atr+(tr-atr)/14:tr;
 if(i<50){features.push(null);continue;}
 const n=atr/features[i-50]?.atr>1.25?24:48,h=bars.slice(i-n,i-1),hi=Math.max(...h.map(x=>x.h)),lo=Math.min(...h.map(x=>x.l)),w=hi-lo,bias=fast===null?0:fast>slow?1:fast<slow?-1:0;
 const bull=b.c>p.h&&b.c>b.o,bear=b.c<p.l&&b.c<b.o;
 const range=w>=3*atr&&w<=12*atr&&b.c>=lo&&b.c<=hi?(bull&&Math.min(b.l,p.l)<=lo+w*.25?1:bear&&Math.max(b.h,p.h)>=hi-w*.25?-1:0):0;
 // Trend continuation: pullback to completed M15 fast EMA followed by M5 directional break.
 const trend=bias===1&&bull&&Math.min(b.l,p.l)<=fast+atr*.5&&b.c>fast?1:bias===-1&&bear&&Math.max(b.h,p.h)>=fast-atr*.5&&b.c<fast?-1:0;
 features.push({atr,hi,lo,bias,range,trend});}
 function run(from,to,cfg){let active=null,ts=[];for(let i=Math.max(from,100);i<to;i++){const b=bars[i],p=bars[i-1],f=features[i];if(active){const stop=active.side===1?b.l<=active.sl:b.h>=active.sl,target=active.side===1?b.h>=active.tp:b.l<=active.tp;if(stop||target){ts.push({...active,r:stop?-1:cfg.rr});active=null;}else continue;}
 const hour=new Date(b.t+300000).getUTCHours();if(hour<7||hour>=21||!f||!(f.atr>0))continue;
 const side=cfg.engine==='range'?f.range:f.trend;if(!side||(cfg.side!=='both'&&cfg.side!==(side===1?'buy':'sell'))||(cfg.bias&&side!==f.bias))continue;
 const sl=side===1?Math.min(b.l,p.l)-f.atr*.15:Math.max(b.h,p.h)+f.atr*.15,risk=Math.abs(b.c-sl),tp=b.c+side*cfg.rr*risk;
 if(risk<Math.max(cfg.minSL*unit,data.cost/cfg.maxCost)||risk>f.atr*6)continue;
 if(cfg.engine==='range'&&(side===1?tp>f.hi:tp<f.lo))continue;
 active={side,sl,tp,risk,t:b.t};}return ts;}
 function metric(ts,cost){let e=1,p=1,dd=0,g=0,l=0;for(const t of ts){const r=t.r-cost/t.risk;e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,r);l+=Math.max(0,-r);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100};}
 const rows=[],total=270;
 for(const engine of ['range','trend'])for(const side of ['both','buy','sell'])for(const rr of [1.5,2,3])for(const minSL of [5,8,10,12,15])for(const maxCost of [.1,.15,.2]){const config={engine,side,rr,minSL,maxCost,bias:engine==='trend'},ts=run(start,split,config),train=metric(ts,data.cost),qualified=train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8;rows.push({config,train,qualified,gap:0,score:qualified?train.pf:-Infinity});self.postMessage({progress:rows.length,total});}
 rows.sort((a,b)=>Number(b.qualified)-Number(a.qualified)||((b.train.n>=30?b.train.pf:0)-(a.train.n>=30?a.train.pf:0))||b.train.n-a.train.n);
 const finalists=rows.slice(0,10);for(const x of finalists)x.validation=metric(run(split,bars.length,x.config),data.cost);
 const diagnostics=[];for(const [label,from,to] of [['TRAIN',start,split],['VALIDATION',split,bars.length]]){const ts=run(from,to,rows[0].config);for(const cost of [0,.5*unit,unit,1.5*unit])diagnostics.push({k:label+' / cost '+cost.toFixed(5),gross:metric(ts,0),net:metric(ts,cost),avgRisk:ts.length?ts.reduce((s,t)=>s+t.risk,0)/ts.length:0,winRate:ts.length?ts.filter(t=>t.r>0).length/ts.length*100:0});}
 return {rows,years,validationYears,total,qualified:rows.filter(x=>x.qualified).length,finalists:finalists.length,diagnostics};
}

function v8(data){
 const raw=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close})),start=raw[data.signalStartIndex].t,unit=data.symbol==='XAUUSD'?.1:.0001,rows=[];
 for(const minutes of [5,15,60]){
 const step=minutes*60000,n=minutes/5,bars=[];let bucket=null;
 for(const b of raw){const t=Math.floor(b.t/step)*step;if(!bucket||bucket.t!==t){if(bucket&&bucket.n===n&&bucket.valid)bars.push(bucket);bucket={...b,t,n:0,valid:true};}if(b.t!==t+bucket.n*300000)bucket.valid=false;bucket.n++;bucket.h=Math.max(bucket.h,b.h);bucket.l=Math.min(bucket.l,b.l);bucket.c=b.c;}if(bucket&&bucket.n===n&&bucket.valid)bars.push(bucket);
 const stats=new Map();let sh=null,sl=null,bias=0,gaps=[],wicks=[];
 function add(period,session,event,side,h,ret,mfe,mae,hit){const k=[period,session,event,side,h].join('|');let s=stats.get(k);if(!s){s={period,session,event,side,h,n:0,sum:0,mfe:0,mae:0,positive:0,hits:0,targets:0};stats.set(k,s);}s.n++;s.sum+=ret;s.mfe+=mfe;s.mae+=mae;s.positive+=ret>0?1:0;if(hit!==null){s.targets++;s.hits+=hit?1:0;}}
 for(let i=24;i<bars.length;i++){const b=bars[i],p=bars[i-1],q=bars[i-2],events=[['Baseline',1],['Baseline',-1]];
 if(bars[i-2].h>Math.max(bars[i-4].h,bars[i-3].h,p.h,b.h))sh=q.h;
 if(q.l<Math.min(bars[i-4].l,bars[i-3].l,p.l,b.l))sl=q.l;
 if(sh!==null&&b.h>sh&&b.c<sh)events.push(['Liquidity sweep',-1]);if(sl!==null&&b.l<sl&&b.c>sl)events.push(['Liquidity sweep',1]);
 if(sh!==null&&b.c>sh&&p.c<=sh){events.push([bias===-1?'CHoCH':'BOS',1]);bias=1;}else if(sl!==null&&b.c<sl&&p.c>=sl){events.push([bias===1?'CHoCH':'BOS',-1]);bias=-1;}
 if(p.c<p.o&&b.c>b.o&&b.o<=p.c&&b.c>=p.o)events.push(['Engulfing',1]);if(p.c>p.o&&b.c<b.o&&b.o>=p.c&&b.c<=p.o)events.push(['Engulfing',-1]);
 const hist=bars.slice(i-24,i),hi=Math.max(...hist.map(x=>x.h)),lo=Math.min(...hist.map(x=>x.l));
 if(b.c>hi)events.push(['Range breakout',1]);if(b.c<lo)events.push(['Range breakout',-1]);if(b.h>hi&&b.c<hi)events.push(['False breakout',-1]);if(b.l<lo&&b.c>lo)events.push(['False breakout',1]);
 gaps=gaps.filter(g=>{if(i-g.i>40)return false;if(g.side===1?b.l<=g.top:b.h>=g.bottom){events.push(['FVG retest',g.side]);return false;}return true;});
 if(b.l>q.h){events.push(['FVG formation',1]);gaps.push({i,side:1,top:b.l,bottom:q.h});}if(b.h<q.l){events.push(['FVG formation',-1]);gaps.push({i,side:-1,top:q.l,bottom:b.h});}
 wicks=wicks.filter(w=>i-w.i<=40&&(w.side===1?b.h<w.target:b.l>w.target));
 for(const side of [1,-1]){const body=side===1?Math.max(b.o,b.c):Math.min(b.o,b.c),tip=side===1?b.h:b.l;if(Math.abs(tip-body)>=unit&&Math.abs(tip-b.c)>=unit){events.push(['New unfilled wick',side,tip]);wicks.push({i,side,target:tip});}}
 for(const side of [1,-1])if(new Set(events.filter(e=>e[0]!=='Baseline'&&e[1]===side).map(e=>e[0])).size>=2)events.push(['Multiple confirmations',side]);
 const close=b.t+step;if(close<start)continue;const period=close<data.split?'TRAIN':'RESEARCH 2',hour=new Date(close).getUTCHours(),session=hour<7?'00–07':hour<13?'07–13':hour<21?'13–21':'21–24';
 let max=b.c,min=b.c;
 for(let h=1;h<=40&&i+h<bars.length;h++){const f=bars[i+h];if(f.t!==b.t+h*step||(period==='TRAIN'&&f.t+step>=data.split))break;max=Math.max(max,f.h);min=Math.min(min,f.l);if(![5,10,20,40].includes(h))continue;
 for(const [event,side,target] of events){const ret=(side*(f.c-b.c)-data.cost)/unit,mfe=(side===1?max-b.c:b.c-min)/unit,mae=(side===1?b.c-min:max-b.c)/unit,hit=target===undefined?null:side===1?max>=target:min<=target;add(period,session,event,side,h,ret,mfe,mae,hit);}}
 }
 for(const s of stats.values()){const base=stats.get([s.period,s.session,'Baseline',s.side,s.h].join('|'));rows.push({...s,minutes,mean:s.sum/s.n,edge:base?s.sum/s.n-base.sum/base.n:null,mfe:s.mfe/s.n,mae:s.mae/s.n,positive:100*s.positive/s.n,hit:s.targets?100*s.hits/s.targets:null});}
 self.postMessage({progress:[5,15,60].indexOf(minutes)+1,total:3});
 }
 return {research:rows,wickRace:wickRace(data,raw,unit)};
}

function wickRace(data,raw,unit){
 const stats=new Map(),start=raw[data.signalStartIndex].t;
 for(const minutes of [5,15,60]){
 const n=minutes/5,step=minutes*60000;let bucket=null;
 for(let i=0;i<raw.length;i++){const b=raw[i],t=Math.floor(b.t/step)*step;
 if(!bucket||bucket.t!==t)bucket={...b,t,n:0,valid:true};
 if(b.t!==t+bucket.n*300000)bucket.valid=false;
 bucket.n++;bucket.h=Math.max(bucket.h,b.h);bucket.l=Math.min(bucket.l,b.l);bucket.c=b.c;
 if(!bucket.valid||bucket.n!==n||t+step<start)continue;
 const close=t+step,period=close<data.split?'TRAIN':'RESEARCH 2',hour=new Date(close).getUTCHours(),session=hour<7?'00–07':hour<13?'07–13':hour<21?'13–21':'21–24';
 for(const side of [1,-1]){
 const target=side===1?bucket.h:bucket.l,body=side===1?Math.max(bucket.o,bucket.c):Math.min(bucket.o,bucket.c),entry=bucket.c,distance=side*(target-entry);
 if(Math.abs(target-body)<unit||distance<unit)continue;
 for(const rr of [0.5,1,1.5,2,3]){
 const risk=distance/rr,stop=entry-side*risk;
 if(risk<3*unit||distance<=data.cost)continue;
 let outcome=null,ambiguous=false,last=entry;
 for(let j=1;j<=40*n;j++){
 const f=raw[i+j];if(!f||f.t!==b.t+j*300000||(period==='TRAIN'&&f.t+300000>=data.split)){outcome=null;break;}
 last=f.c;const hit=side===1?f.h>=target:f.l<=target,loss=side===1?f.l<=stop:f.h>=stop;
 if(hit||loss){ambiguous=hit&&loss;outcome=loss?'stop':'target';break;}
 if(j===40*n)outcome='timeout';
 }
 const key=[period,minutes,session,side,rr].join('|');let s=stats.get(key);if(!s){s={period,minutes,session,side,rr,n:0,target:0,stop:0,timeout:0,censored:0,ambiguous:0,sum:0,risk:0,distance:0,gain:0,loss:0};stats.set(key,s);}
 if(!outcome){s.censored++;continue;}
 s.n++;s[outcome]++;s.ambiguous+=Number(ambiguous);const net=(outcome==='target'?distance:outcome==='stop'?-risk:side*(last-entry))-data.cost;s.sum+=net/unit;s.risk+=risk/unit;s.distance+=distance/unit;s.gain+=Math.max(0,net/risk);s.loss+=Math.max(0,-net/risk);
 }
 }
 }
 }
 return [...stats.values()].filter(s=>s.n).map(s=>({...s,mean:s.sum/s.n,avgRisk:s.risk/s.n,avgTarget:s.distance/s.n,pf:s.loss?s.gain/s.loss:null}));
}

function v9(data){
 const bars=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=bars[data.signalStartIndex].t;
 const states=[5,15,60].map(m=>({m,step:m*60000,n:m/5,b:null,hist:[],hi:null,lo:null,bias:0,event:null,wicks:[],setup:null}));
 function update(s,b){
 const t=Math.floor(b.t/s.step)*s.step;if(!s.b||s.b.t!==t)s.b={...b,t,n:0,valid:true};const a=s.b;
 if(b.t!==t+a.n*300000)a.valid=false;a.n++;a.h=Math.max(a.h,b.h);a.l=Math.min(a.l,b.l);a.c=b.c;
 if(!a.valid||a.n!==s.n)return;
 const time=t+s.step,h=s.hist,p=h.at(-1);s.wicks=s.wicks.filter(w=>time-w.time<=72*s.step&&(w.side===1?a.h<w.price:a.l>w.price));
 h.push({...a});if(h.length>100)h.shift();
 if(h.length>=5){const q=h.at(-3),neighbors=[h.at(-5),h.at(-4),h.at(-2),h.at(-1)];if(neighbors.every(x=>q.h>x.h))s.hi=q.h;if(neighbors.every(x=>q.l<x.l))s.lo=q.l;}
 let side=0,type='';
 if(s.hi!==null&&a.h>s.hi&&a.c<s.hi){side=-1;type='sweep';}
 else if(s.lo!==null&&a.l<s.lo&&a.c>s.lo){side=1;type='sweep';}
 else if(p&&s.hi!==null&&a.c>s.hi&&p.c<=s.hi){side=1;type='break';}
 else if(p&&s.lo!==null&&a.c<s.lo&&p.c>=s.lo){side=-1;type='break';}
 if(side){s.bias=side;s.event={side,type,time};}
 if(s.m===15&&p){const up=a.c>a.o&&a.l<=p.l&&a.c>p.l,down=a.c<a.o&&a.h>=p.h&&a.c<p.h;if(up||down)s.setup={side:up?1:-1,time,level:up?a.l:a.h};}
 for(const d of [1,-1]){const price=d===1?a.h:a.l,body=d===1?Math.max(a.o,a.c):Math.min(a.o,a.c);if(Math.abs(price-body)>=unit)s.wicks.push({side:d,price,time});}
 }
 const features=[];let atr=0,fast=0,slow=0,plus=0,minus=0,adx=0,atrBase=0;
 for(let i=0;i<bars.length;i++){const b=bars[i],p=bars[i-1]||b;const tr=Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c));atr=i?atr+(tr-atr)/14:tr;
 const oldFast=fast;fast=i?fast+(b.c-fast)*2/21:b.c;slow=i?slow+(b.c-slow)*2/81:b.c;atrBase=i?atrBase+(atr-atrBase)/100:atr;const up=b.h-p.h,down=p.l-b.l;plus+=( (up>down&&up>0?up:0)-plus)/14;minus+=((down>up&&down>0?down:0)-minus)/14;adx+=((plus+minus?100*Math.abs(plus-minus)/(plus+minus):0)-adx)/14;
 for(const s of states)update(s,b);if(data.v11)for(const s of states)if(s.m!==5)s.wicks=s.wicks.filter(w=>w.time===b.t+300000||(w.side===1?b.h<w.price:b.l>w.price));
 const [m5,m15,h1]=states,time=b.t+300000,side=h1.event?.side||0,setup=m15.setup;
 const valid=side&&time-h1.event.time<=10*3600000&&setup?.side===side&&setup.time>=h1.event.time&&time-setup.time<=3600000;
 const engulf=side===1?b.c>b.o&&p.c<p.o&&b.o<=p.c&&b.c>=p.o:b.c<b.o&&p.c>p.o&&b.o>=p.c&&b.c<=p.o;
 const br=side===1?b.c>b.o&&b.c>p.h:b.c<b.o&&b.c<p.l;
 const swing=side===1?m5.lo:m5.hi;
 const sl=swing===null?null:swing-side*.15*atr;
 const targets=valid?[...m15.wicks,...h1.wicks].filter(w=>w.side===side&&w.time<time&&side*(w.price-b.c)>0).map(w=>w.price).sort((a,b)=>side*(a-b)):[];
 features.push(valid&&sl!==null?{side,sl,atr,engulf,br,targets,type:h1.event.type,regime:Math.abs(fast-slow)<atr?'range':fast>slow?'uptrend':'downtrend',adx, slope:atr?(fast-oldFast)/atr:0,vol:atrBase?atr/atrBase:1,age:(time-h1.event.time)/3600000,displacement:atr?Math.abs(b.c-b.o)/atr:0}:null);
 }
 const split=bars.findIndex(b=>b.t>=data.split);if(split<=data.signalStartIndex)throw Error('Invalid split');
 const years=(data.split-start)/31557600000,validationYears=(bars.at(-1).t-data.split)/31557600000;
 function run(from,to,cfg){let a=null,ts=[],skipped=0;for(let i=from;i<to;i++){const b=bars[i];if(a){const gap=b.t!==bars[i-1].t+300000,stop=a.side===1?b.l<=a.sl:b.h>=a.sl,hit=a.side===1?b.h>=a.tp:b.l<=a.tp;if(gap||stop||hit||i-a.i>=120||i===to-1){const exit=gap?b.o:stop?(a.side===1?Math.min(a.sl,b.o):Math.max(a.sl,b.o)):hit?a.tp:b.c;ts.push({...a,exitIndex:i,reason:gap?'gap':stop?'stop':hit?'target':'timeout',r:a.side*(exit-a.entry)/a.risk-data.cost/a.risk});a=null;}continue;}
 const f=features[i],hour=new Date(b.t+300000).getUTCHours();if(!f||hour<7||hour>=21||i===to-1||!(cfg.confirmation==='engulfing'?f.engulf:f.br)||(cfg.event!=='both'&&cfg.event!==f.type))continue;
 const risk=f.side*(b.c-f.sl);if(risk<Math.max(5*unit,5*data.cost)||risk>4*f.atr)continue;
 const tp=f.targets.find(x=>f.side*(x-b.c)>=cfg.minRR*risk&&f.side*(x-b.c)<=4*risk);if(tp===undefined){skipped++;continue;}
 a={i,side:f.side,entry:b.c,sl:f.sl,tp,risk,atr:f.atr};
 }return {ts,skipped};}
 function metric({ts,skipped}){let e=1,p=1,dd=0,g=0,l=0,w=0;for(const t of ts){e*=Math.max(0,1+data.risk*t.r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,t.r);l+=Math.max(0,-t.r);w+=Number(t.r>0);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,skipped};}

 if(data.v11){
 const rows=[],recovery=[],cfg={event:'sweep',confirmation:'break',minRR:2};
 for(const [period,from,to] of [['TRAIN',data.signalStartIndex,split],['RESEARCH 2',split,bars.length]]){
 const {ts}=run(from,to,cfg),map=new Map();
 for(const t of ts){const f=features[t.i],side=t.side===1?'BUY':'SELL',reg=f.regime,str=f.adx<20?'ADX <20':f.adx<30?'ADX 20–30':'ADX >=30',vol=f.vol<.8?'Low relative ATR':f.vol>1.2?'High relative ATR':'Normal relative ATR',age=f.age<2?'Sweep age <2h':f.age<5?'Sweep age 2–5h':'Sweep age >=5h',disp=f.displacement>=1?'Body >=1 ATR':'Body <1 ATR',slope=f.slope>.05?'EMA rising':f.slope<-.05?'EMA falling':'EMA flat';
 const keys=['All',side,reg,str,vol,age,disp,slope,...[reg,str,vol,age,disp,slope].map(k=>side+' / '+k),side+' / '+reg+' / '+str,side+' / '+reg+' / '+vol];
 for(const k of keys){if(!map.has(k))map.set(k,[]);map.get(k).push(t);}
 }
 for(const [group,arr] of map)for(const cost of [0,.5,1,1.5]){let g=0,l=0,sum=0;for(const t of arr){const r=t.r+(data.cost-cost*unit)/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);sum+=r;}rows.push({period,group,cost,n:arr.length,pf:l?g/l:g?Infinity:0,mean:sum/arr.length,adequate:arr.length>=50});}
 for(const horizon of [12,48,120]){let stops=0,complete=0,hit=0;for(const t of ts){if(t.reason!=='stop')continue;stops++;const end=t.exitIndex+horizon;if(end>=to)continue;let valid=true,reached=false;for(let j=t.exitIndex+1;j<=end;j++){if(bars[j].t!==bars[j-1].t+300000){valid=false;break;}if(t.side===1?bars[j].h>=t.tp:bars[j].l<=t.tp)reached=true;}if(valid){complete++;hit+=Number(reached);}}recovery.push({period,horizon,stops,complete,hit});}
 }
 return {v11:rows,recovery};
 }
 if(data.v10){
 const groups=[],variants=[];
 const cfg={event:'sweep',confirmation:'break',minRR:2};
 function counter(t,to,kind){
 const b=bars[t.i],side=kind==='reverse'?-t.side:t.side;
 let entry=t.entry,sl=t.sl,tp=t.tp,at=t.i;
 if(kind==='reverse'){sl=t.entry+t.side*t.risk;tp=t.entry-t.side*Math.abs(t.tp-t.entry);}
 if(kind==='pullback'){entry=t.entry-t.side*.25*t.risk;let found=false;for(let j=t.i+1;j<Math.min(to,t.i+13);j++){const q=bars[j];if(q.t!==bars[j-1].t+300000)break;if(t.side===1?q.l<=entry:q.h>=entry){at=j;found=true;break;}if(t.side===1?q.h>=tp:q.l<=tp)break;}if(!found)return null;}
 if(kind==='wide stop')sl=t.entry-t.side*1.5*t.risk;
 const risk=Math.abs(entry-sl);if(!(risk>0))return null;
 for(let j=at+(kind==='pullback'?0:1);j<Math.min(to,at+121);j++){const q=bars[j],gap=q.t!==bars[j-1].t+300000,stop=side===1?q.l<=sl:q.h>=sl,hit=side===1?q.h>=tp:q.l<=tp;if(gap||stop||hit||j===Math.min(to,at+121)-1){const exit=gap?q.o:stop?(side===1?Math.min(sl,q.o):Math.max(sl,q.o)):hit&&!(kind==='pullback'&&j===at)?tp:q.c;if(kind==='pullback'&&j===at&&!stop&&!gap)continue;return side*(exit-entry)/risk-data.cost/risk;}}
 return null;
 }
 for(const [period,from,to] of [['TRAIN',data.signalStartIndex,split],['RESEARCH 2',split,bars.length]]){
 const {ts}=run(from,to,cfg),map=new Map();
 for(const t of ts){const hour=new Date(bars[t.i].t+300000).getUTCHours(),keys=['All',t.side===1?'BUY':'SELL',hour<13?'UTC 07–13':'UTC 13–21',t.risk/unit<10?'SL <10 units':t.risk/unit<15?'SL 10–15 units':'SL >=15 units',t.risk/t.atr<1.5?'SL/ATR <1.5':'SL/ATR >=1.5',t.atr/unit<2?'ATR <2 units':t.atr/unit<4?'ATR 2–4 units':'ATR >=4 units'];let recovered=false,observed=false;
 if(t.reason==='stop'){for(let j=t.exitIndex+1;j<Math.min(to,t.i+121);j++){if(bars[j].t!==bars[j-1].t+300000)break;if(t.side===1?bars[j].h>=t.tp:bars[j].l<=t.tp){recovered=true;break;}if(j===t.i+120)observed=true;}observed=observed||recovered;}
 for(const k of keys){if(!map.has(k))map.set(k,{n:0,g:0,l:0,gg:0,gl:0,sum:0,stops:0,observed:0,recovered:0});const m=map.get(k),gross=t.r+data.cost/t.risk;m.n++;m.g+=Math.max(0,t.r);m.l+=Math.max(0,-t.r);m.gg+=Math.max(0,gross);m.gl+=Math.max(0,-gross);m.sum+=t.r;m.stops+=Number(t.reason==='stop');m.observed+=Number(observed);m.recovered+=Number(recovered);}
 }
 for(const [group,m] of map)groups.push({period,group,...m});
 for(const kind of ['original','reverse','pullback','wide stop']){const rs=ts.map(t=>kind==='original'?t.r:counter(t,to,kind)).filter(x=>x!==null);variants.push({period,kind,n:rs.length,g:rs.reduce((s,r)=>s+Math.max(0,r),0),l:rs.reduce((s,r)=>s+Math.max(0,-r),0),sum:rs.reduce((s,r)=>s+r,0)});}
 }
 return {v10:groups,variants};
 }
 const rows=[];for(const event of ['both','break','sweep'])for(const confirmation of ['engulfing','break'])for(const minRR of [1.5,2,3]){const cfg={event,confirmation,minRR},train=metric(run(data.signalStartIndex,split,cfg)),research=metric(run(split,bars.length,cfg));rows.push({cfg,train,research,qualified:train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8});self.postMessage({progress:rows.length,total:18});}
 rows.sort((a,b)=>Number(b.qualified)-Number(a.qualified)||(b.train.n>=30?b.train.pf:0)-(a.train.n>=30?a.train.pf:0));return {v9:rows,years,validationYears};
}

function v12(data){
 const b=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close})),start=data.signalStartIndex,split=b.findIndex(x=>x.t>=data.split);
 if(split<=start||split>=b.length)throw Error('Invalid split');
 if(!Number.isFinite(data.cost)||data.cost<0||!(data.risk>0&&data.risk<=.05))throw Error('Invalid cost or risk');
 const unit=data.symbol==='XAUUSD'?.1:.0001, names=['Trend pullback','London breakout','Asian range reversal','Volatility expansion','Mean reversion','Momentum continuation','Failed breakout reversal','Liquidity sweep'];
 const f=[];let fast=0,slow=0,atr=0,base=0,day=-1,ah=-Infinity,al=Infinity,ac=0,contiguous=0,ph=null,pl=null;
 for(let i=0;i<b.length;i++){const q=b[i],p=b[i-1]||q,hour=new Date(q.t+300000).getUTCHours(),d=Math.floor(q.t/86400000),gap=i>0&&q.t!==p.t+300000;
 contiguous=gap?1:contiguous+1;if(gap){ph=null;pl=null;}if(d!==day){day=d;ah=-Infinity;al=Infinity;ac=0;}
 const prevFast=fast,prevAtr=atr;fast=i?fast+(q.c-fast)*2/21:q.c;slow=i?slow+(q.c-slow)*2/81:q.c;const tr=Math.max(q.h-q.l,Math.abs(q.h-p.c),Math.abs(q.l-p.c));atr=i?atr+(tr-atr)/14:tr;base=i?base+(atr-base)/100:atr;
 if(new Date(q.t).getUTCHours()<7){ah=Math.max(ah,q.h);al=Math.min(al,q.l);ac++;}
 if(i>=4&&contiguous>=5){const z=b[i-2],ns=[b[i-4],b[i-3],b[i-1],q];if(ns.every(x=>z.h>x.h))ph=z.h;if(ns.every(x=>z.l<x.l))pl=z.l;}
 const signals=Array(8).fill(0);if(i>=100&&contiguous>=25&&atr>0&&hour>=7&&hour<21){const hist=b.slice(i-24,i),hi=Math.max(...hist.map(x=>x.h)),lo=Math.min(...hist.map(x=>x.l)),mean=hist.reduce((s,x)=>s+x.c,0)/24,sd=Math.sqrt(hist.reduce((s,x)=>s+(x.c-mean)**2,0)/24),dir=q.c>q.o?1:q.c<q.o?-1:0,trend=fast>slow&&fast>prevFast?1:fast<slow&&fast<prevFast?-1:0;
 if(trend===1&&q.l<=fast&&q.c>fast&&dir===1)signals[0]=1;if(trend===-1&&q.h>=fast&&q.c<fast&&dir===-1)signals[0]=-1;
 if(ac>=80&&hour<11){if(p.c<=ah&&q.c>ah)signals[1]=1;if(p.c>=al&&q.c<al)signals[1]=-1;}
 if(ac>=80&&hour<13){if(q.l<al&&q.c>al&&dir===1)signals[2]=1;if(q.h>ah&&q.c<ah&&dir===-1)signals[2]=-1;}
 if(prevAtr<base&&tr>=1.8*prevAtr&&Math.abs(q.c-q.o)>=atr){if(q.c>hi)signals[3]=1;if(q.c<lo)signals[3]=-1;}
 if(sd>0&&Math.abs(fast-slow)<atr){if(p.c<mean-2*sd&&q.c>p.c&&dir===1)signals[4]=1;if(p.c>mean+2*sd&&q.c<p.c&&dir===-1)signals[4]=-1;}
 if(trend===1&&q.c>hi&&dir===1)signals[5]=1;if(trend===-1&&q.c<lo&&dir===-1)signals[5]=-1;
 if(q.h>hi&&q.c<hi&&dir===-1)signals[6]=-1;if(q.l<lo&&q.c>lo&&dir===1)signals[6]=1;
 if(pl!==null&&q.l<pl&&q.c>pl&&dir===1)signals[7]=1;if(ph!==null&&q.h>ph&&q.c<ph&&dir===-1)signals[7]=-1;
 }f.push({signals,atr});
 }
 function metric(ts){let e=1,p=1,dd=0,g=0,l=0,w=0;for(const t of ts){const r=t.r;g+=Math.max(0,r);l+=Math.max(0,-r);w+=Number(r>0);e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0};}
 function run(from,to,engine,rr,mult){let a=null,ts=[];for(let i=from;i<to;i++){const q=b[i];if(a){const gap=q.t!==b[i-1].t+300000,stop=a.side===1?q.l<=a.sl:q.h>=a.sl,hit=a.side===1?q.h>=a.tp:q.l<=a.tp;if(gap||stop||hit||i-a.i>=48||i===to-1){const exit=gap?q.o:stop?(a.side===1?Math.min(q.o,a.sl):Math.max(q.o,a.sl)):hit?a.tp:q.c;ts.push({year:new Date(b[a.i].t).getUTCFullYear(),r:(a.side*(exit-a.entry)-data.cost)/a.risk});a=null;}continue;}
 const side=f[i].signals[engine],risk=Math.max(mult*f[i].atr,5*unit,5*data.cost);if(!side||i===to-1||risk>4*f[i].atr)continue;a={i,side,risk,entry:q.c,sl:q.c-side*risk,tp:q.c+side*rr*risk};}return ts;}
 const years=(data.split-b[start].t)/31557600000,validationYears=(b.at(-1).t+300000-data.split)/31557600000,rows=[];
 for(let engine=0;engine<8;engine++)for(const rr of [1.5,2,3])for(const mult of [1,2]){const a=run(start,split,engine,rr,mult),z=run(split,b.length,engine,rr,mult),train=metric(a),research=metric(z),yearly=[];for(const [period,ts,from,to] of [['TRAIN',a,start,split],['RESEARCH 2',z,split,b.length]])for(let year=new Date(b[from].t).getUTCFullYear();year<=new Date(b[to-1].t).getUTCFullYear();year++)yearly.push({period,year,...metric(ts.filter(t=>t.year===year))});const ty=yearly.filter(x=>x.period==='TRAIN'),score=Math.min(...ty.map(x=>x.pf));rows.push({engine:names[engine],rr,mult,train,research,yearly,score,qualified:train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8&&ty.every(x=>x.ret>0)});self.postMessage({progress:rows.length,total:48});}
 rows.sort((a,b)=>Number(b.qualified)-Number(a.qualified)||b.score-a.score||b.train.pf-a.train.pf);return {v12:rows,years,validationYears};
}

function v13(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=raw[data.signalStartIndex].t;
 let gaps=0;for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid OHLC or timestamp at '+i);if(i&&q.t-raw[i-1].t!==300000)gaps++;}
 const rows=[],audit={bars:raw.length,gaps},series={},diagnostics=[];
 for(const n of [1,3,6,12]){const out=[];for(let i=0;i+n<=raw.length;){const q=raw[i],a=raw.slice(i,i+n);if(q.t%(n*300000)===0&&a.every((x,j)=>x.t===q.t+j*300000)){out.push({t:q.t+n*300000,o:q.o,h:Math.max(...a.map(x=>x.h)),l:Math.min(...a.map(x=>x.l)),c:a.at(-1).c,idx:i+n-1});i+=n;}else i++;}series[n]=out;}
 const h1=series[12],bias=[];let hi=null,lo=null,dir=0;for(let i=0;i<h1.length;i++){const q=h1[i];if(i>=4&&h1[i].t-h1[i-4].t===14400000){const p=h1[i-2],a=[h1[i-4],h1[i-3],h1[i-1],q];if(a.every(x=>p.h>x.h))hi=p.h;if(a.every(x=>p.l<x.l))lo=p.l;}if(hi!==null&&q.c>hi)dir=1;if(lo!==null&&q.c<lo)dir=-1;bias.push(dir);}
 for(const n of [1,3,6,12]){const a=series[n],map=new Map(),wicks=[],tf=n===12?'H1':'M'+n*5,counts={};for(const period of ['TRAIN','RESEARCH 2'])counts[period]={period,tf,bars:0,history:0,session:0,range:0,edges:0,noTarget:0,risk:0,censored:0,resolved:0};let h=0,seed=123456789;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function add(k,period,side,entry,stop,target,i){const d=counts[period],risk=Math.abs(entry-stop);if(!(risk>=3*unit&&risk>=3*data.cost&&side*(target-entry)>=risk)){d.risk++;return;}let end=i+48*n,exit=null,reason='timeout';for(let j=i+1;j<=end;j++){if(j>=raw.length||raw[j].t!==raw[j-1].t+300000||(period==='TRAIN'&&raw[j].t>=data.split)){d.censored++;return;}const q=raw[j],s=side===1?q.l<=stop:q.h>=stop,t=side===1?q.h>=target:q.l<=target;if(s||t){exit=s?stop:target;reason=s?'stop':'target';break;}if(j===end)exit=q.c;}d.resolved++;const r=side*(exit-entry)/risk;for(const costUnits of [0,.5,1,1.5]){const key=period+'|'+k+'|'+costUnits;if(!map.has(key))map.set(key,{period,group:k,costUnits,n:0,g:0,l:0,ng:0,nl:0,sum:0,hit:0});const m=map.get(key),net=r-costUnits*unit/risk;m.n++;m.g+=Math.max(0,r);m.l+=Math.max(0,-r);m.ng+=Math.max(0,net);m.nl+=Math.max(0,-net);m.sum+=net;m.hit+=Number(reason==='target');}}
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];while(h+1<h1.length&&h1[h+1].t<=q.t)h++;for(let j=wicks.length-1;j>=0;j--)if(i-wicks[j].i>72||(wicks[j].side===1?q.h>=wicks[j].price:q.l<=wicks[j].price))wicks.splice(j,1);
 const d=counts[q.t<=data.split?'TRAIN':'RESEARCH 2'];if(q.t>start){d.bars++;if(i<24||q.t-a[i-24].t!==24*n*300000)d.history++;else if(new Date(q.t).getUTCHours()<7||new Date(q.t).getUTCHours()>=21)d.session++;}
 if(i>=24&&q.t>start&&q.t-a[i-24].t===24*n*300000){const hist=a.slice(i-24,i),high=Math.max(...hist.map(x=>x.h)),low=Math.min(...hist.map(x=>x.l)),atr=hist.reduce((s,x)=>s+x.h-x.l,0)/24,period=q.t<=data.split?'TRAIN':'RESEARCH 2',hour=new Date(q.t).getUTCHours(),reg=h1[h]?.t<=q.t?bias[h]:0;
 if(hour>=7&&hour<21&&!(atr>0&&high-low>=4*atr))d.range++;
 if(atr>0&&high-low>=4*atr&&hour>=7&&hour<21)for(const side of [1,-1]){const edge=side===1?q.l<=low+.2*(high-low):q.h>=high-.2*(high-low),eng=side===1?q.c>q.o&&p.c<p.o&&q.o<=p.c&&q.c>=p.o:q.c<q.o&&p.c>p.o&&q.o>=p.c&&q.c<=p.o;if(!edge)continue;d.edges++;const stop=side===1?Math.min(low,q.l)-.1*atr:Math.max(high,q.h)+.1*atr,targets=wicks.filter(w=>w.side===side&&side*(w.price-q.c)>=Math.abs(q.c-stop)&&side*(w.price-q.c)<=4*Math.abs(q.c-stop)).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}const target=targets[0].price,group=(side===1?'BUY':'SELL')+' / '+(reg===side?'aligned':reg===-side?'opposed':'neutral');if(eng){add('Engulf / All',period,side,q.c,stop,target,q.idx);add('Engulf / '+group,period,side,q.c,stop,target,q.idx);}if(random()<.25){add('Random edge / All',period,side,q.c,stop,target,q.idx);add('Random edge / '+group,period,side,q.c,stop,target,q.idx);}}
 }if(q.h-Math.max(q.o,q.c)>=unit)wicks.push({i,side:1,price:q.h});if(Math.min(q.o,q.c)-q.l>=unit)wicks.push({i,side:-1,price:q.l});}
 for(const m of map.values())rows.push({...m,tf,gross:m.l?m.g/m.l:m.g?Infinity:null,net:m.nl?m.ng/m.nl:m.ng?Infinity:null,mean:m.sum/m.n});for(const d of Object.values(counts))diagnostics.push(d);}

 return {v13:rows,audit,diagnostics};
}

function v14(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),start=raw[data.signalStartIndex].t,unit=data.symbol==='XAUUSD'?.1:.0001;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid OHLC at '+i);}
 function aggregate(n){const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}return a;}
 // Complete buckets only; rolling history spans observed trading bars, not wall-clock hours.
 const h=aggregate(12),z=aggregate(6),bias=[];let hi=null,lo=null,dir=0;
 for(let i=0;i<h.length;i++){const q=h[i];if(i>=4&&h[i].t-h[i-4].t===14400000){const p=h[i-2],a=[h[i-4],h[i-3],h[i-1],q];if(a.every(x=>p.h>x.h))hi=p.h;if(a.every(x=>p.l<x.l))lo=p.l;}if(hi!==null&&q.c>hi)dir=1;if(lo!==null&&q.c<lo)dir=-1;bias.push(dir);}
 const zones=z.map((q,i)=>{if(i<24)return null;const a=z.slice(i-24,i),high=Math.max(...a.map(x=>x.h)),low=Math.min(...a.map(x=>x.l)),atr=a.reduce((s,x)=>s+x.h-x.l,0)/24;return atr>0&&high-low>=4*atr?{high,low,atr}:null;});
 const rows=[],years=[],diagnostics=[];
 for(const n of [1,3]){const a=aggregate(n),signals=[];let j=-1,k=-1,w=[],last=-1;
 for(let i=1;i<a.length;i++){const q=a[i],p=a[i-1];while(j+1<h.length&&h[j+1].t<=q.t)j++;while(k+1<z.length&&z[k+1].t<=q.t){k++;const b=z[k];if(b.h-Math.max(b.o,b.c)>=unit)w.push({side:1,price:b.h,k});if(Math.min(b.o,b.c)-b.l>=unit)w.push({side:-1,price:b.l,k});}
 // Remove targets touched by any subsequent M5 candle, including between completed M30 buckets.
 for(let m=Math.max(last+1,0);m<=q.i;m++){const b=raw[m];w=w.filter(x=>k-x.k<=72&&(b.t<z[x.k].t||(x.side===1?b.h<x.price:b.l>x.price)));}last=q.i;
 const zone=zones[k],side=bias[j],hour=new Date(q.t).getUTCHours();if(q.t<=start||!zone||!side||hour<7||hour>=21||q.t-p.t!==n*300000||q.t-z[k].t>=1800000)continue;
 const {high,low,atr}=zone,edge=side===1?q.l<=low+.2*(high-low):q.h>=high-.2*(high-low);if(!edge)continue;
 const engulf=side===1?q.c>q.o&&p.c<p.o&&q.o<=p.c&&q.c>=p.o:q.c<q.o&&p.c>p.o&&q.o>=p.c&&q.c<=p.o;
 const rejection=side===1?q.c>q.o&&Math.min(q.o,q.c)-q.l>=Math.abs(q.c-q.o):q.c<q.o&&q.h-Math.max(q.o,q.c)>=Math.abs(q.c-q.o);
 const br=side===1?q.c>p.h:q.c<p.l,stop=side===1?Math.min(low,q.l)-.1*atr:Math.max(high,q.h)+.1*atr,risk=Math.abs(q.c-stop);
 if(risk<5*unit||risk>4*atr)continue;
 const targets=w.filter(x=>x.side===side&&side*(x.price-q.c)>=risk&&side*(x.price-q.c)<=4*risk).map(x=>x.price).sort((x,y)=>side*(x-y));if(!targets.length)continue;
 signals.push({i:q.i,t:q.t,side,entry:q.c,stop,risk,targets,engulf,rejection,break:br});}
 diagnostics.push({tf:'M'+n*5,signals:signals.length,h1:h.length,m30:z.length});
 function metric(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,win=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);win+=r>0;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*win/ts.length:0};}
 for(const side of [1,-1])for(const confirmation of ['engulf','rejection','break'])for(const rr of [1,1.5,2]){
 const cfg={tf:'M'+n*5,side:side===1?'BUY':'SELL',confirmation,rr};
 function run(from,to){const ts=[];let busy=-1;for(const s of signals){if(s.t<=from||s.t>=to||s.i<=busy||s.side!==side||!s[confirmation])continue;const target=s.targets.find(x=>side*(x-s.entry)>=rr*s.risk);if(target===undefined)continue;let exit=s.entry,idx=s.i;for(let m=s.i+1;m<raw.length&&m<=s.i+48;m++){const b=raw[m];if(b.t>=to){break;}idx=m;if(b.t!==raw[m-1].t+300000){exit=b.o;break;}const sl=side===1?b.l<=s.stop:b.h>=s.stop,tp=side===1?b.h>=target:b.l<=target;if(sl||tp){exit=sl?s.stop:target;break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({t:s.t,r:side*(exit-s.entry)/s.risk,risk:s.risk});}return ts;}
 const train=run(start,data.split),research=run(data.split,Date.parse(data.candles.at(-1).timestamp)+300001),cost=data.cost;
 const tr=metric(train,cost),re=metric(research,cost),annual=tr.n/((data.split-start)/31557600000),qualified=annual>=data.minAnnual&&tr.pf>=1.5&&tr.dd<=8;
 rows.push({cfg,train:tr,research:re,grossTrain:metric(train,0).pf,grossResearch:metric(research,0).pf,annual,qualified});
 for(const [period,ts] of [['TRAIN',train],['RESEARCH 2',research]])for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({cfg,period,year:y,...metric(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),cost)});
 }}
 return {v14:rows,years,diagnostics};
}

function v15(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),start=raw[data.signalStartIndex].t,unit=data.symbol==='XAUUSD'?.1:.0001;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid OHLC at '+i);}
 function aggregate(n){const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}return a;}
 // Complete buckets only; rolling history spans observed trading bars, not wall-clock hours.
 const h=aggregate(data.biasTF===15?3:6),z=aggregate(6),bias=[];let hi=null,lo=null,dir=0;
 for(let i=0;i<h.length;i++){const q=h[i];if(i>=4&&h[i].t-h[i-4].t===4*data.biasTF*60000){const p=h[i-2],a=[h[i-4],h[i-3],h[i-1],q];if(a.every(x=>p.h>x.h))hi=p.h;if(a.every(x=>p.l<x.l))lo=p.l;}if(hi!==null&&q.c>hi)dir=1;if(lo!==null&&q.c<lo)dir=-1;bias.push(dir);}
 const zones=z.map((q,i)=>{if(i<24)return null;const a=z.slice(i-24,i),high=Math.max(...a.map(x=>x.h)),low=Math.min(...a.map(x=>x.l)),atr=a.reduce((s,x)=>s+x.h-x.l,0)/24;return atr>0&&high-low>=4*atr?{high,low,atr}:null;});
 const rows=[],years=[],diagnostics=[];
 for(const n of [1]){const a=aggregate(n),signals=[];let j=-1,k=-1,w=[],last=-1;
 for(let i=1;i<a.length;i++){const q=a[i],p=a[i-1];while(j+1<h.length&&h[j+1].t<=q.t)j++;while(k+1<z.length&&z[k+1].t<=q.t){k++;const b=z[k];if(b.h-Math.max(b.o,b.c)>=unit)w.push({side:1,price:b.h,k});if(Math.min(b.o,b.c)-b.l>=unit)w.push({side:-1,price:b.l,k});}
 // Remove targets touched by any subsequent M5 candle, including between completed M30 buckets.
 for(let m=Math.max(last+1,0);m<=q.i;m++){const b=raw[m];w=w.filter(x=>k-x.k<=72&&(b.t<z[x.k].t||(x.side===1?b.h<x.price:b.l>x.price)));}last=q.i;
 const zone=zones[k],side=bias[j],hour=new Date(q.t).getUTCHours();if(q.t<=start||!zone||!side||hour<7||hour>=21||q.t-p.t!==n*300000||q.t-z[k].t>=1800000)continue;
 const {high,low,atr}=zone,edge=side===1?q.l<=low+.2*(high-low):q.h>=high-.2*(high-low);if(!edge)continue;
 const engulf=side===1?q.c>q.o&&p.c<p.o&&q.o<=p.c&&q.c>=p.o:q.c<q.o&&p.c>p.o&&q.o>=p.c&&q.c<=p.o;
 const rejection=side===1?q.c>q.o&&Math.min(q.o,q.c)-q.l>=Math.abs(q.c-q.o):q.c<q.o&&q.h-Math.max(q.o,q.c)>=Math.abs(q.c-q.o);
 const br=side===1?q.c>p.h:q.c<p.l,stop=side===1?Math.min(low,q.l)-.1*atr:Math.max(high,q.h)+.1*atr,risk=Math.abs(q.c-stop);
 if(risk<=0)continue;
 const targets=w.filter(x=>x.side===side&&side*(x.price-q.c)>0).map(x=>x.price).sort((x,y)=>side*(x-y));if(!targets.length)continue;
 signals.push({i:q.i,t:q.t,side,entry:q.c,stop,risk,targets,engulf,rejection,break:br,atr,high,low});}
 diagnostics.push({tf:'M'+n*5,signals:signals.length,h1:h.length,m30:z.length});
 function metric(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,win=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);win+=r>0;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*win/ts.length:0};}
 for(const side of [1,-1])for(const confirmation of ['edge','engulf'])for(const entryMode of ['market','limit'])for(const stopMode of ['structure','volatility'])for(const protect of [false,true]){
 const cfg={tf:'M'+n*5,side:side===1?'BUY':'SELL',confirmation,entryMode,stopMode,protect,biasTF:data.biasTF,rr:1.5};

 function run(from,to){const ts=[];let busy=-1;for(const s of signals){if(s.t<=from||s.t>=to||s.i<=busy||s.side!==side||(confirmation==='engulf'&&!s.engulf))continue;
 const entry=entryMode==='market'?s.entry:s.entry-side*.25*s.atr,stop=stopMode==='structure'?s.stop:entry-side*s.atr,risk=side*(entry-stop);
 if(risk<Math.max(5*unit,3*data.cost)||risk>4*s.atr)continue;
 const target=s.targets.find(x=>side*(x-entry)>=1.5*risk&&side*(x-entry)<=4*risk);if(target===undefined)continue;
 let fill=s.i,filled=entryMode==='market';if(!filled){for(let m=s.i+1;m<=s.i+6&&m<raw.length;m++){const q=raw[m];busy=m;if(q.t>=to||q.t!==raw[m-1].t+300000)break;if(side*(q.o-stop)<=0||side*(q.o-target)>=0)break;if(side===1?q.l<=entry:q.h>=entry){fill=m;filled=true;break;}if(side===1?q.h>=target:q.l<=target)break;}}if(!filled)continue;
 let exit=entry,idx=fill,activeStop=stop,partial=false,realized=0;
 if(entryMode==='limit'&&(side===1?raw[fill].l<=stop:raw[fill].h>=stop)){exit=stop;}else for(let m=fill+1;m<raw.length&&m<=fill+48;m++){const q=raw[m];if(q.t>=to)break;idx=m;if(q.t!==raw[m-1].t+300000||side*(q.o-activeStop)<=0){exit=q.o;break;}if(side*(q.o-target)>=0){exit=target;break;}const sl=side===1?q.l<=activeStop:q.h>=activeStop,tp=side===1?q.h>=target:q.l<=target;if(sl||tp){exit=sl?activeStop:target;break;}if(protect&&!partial&&(side===1?q.h>=entry+risk:q.l<=entry-risk)){partial=true;realized=.5;activeStop=entry;}exit=q.c;}
 busy=idx;ts.push({t:raw[fill].t,r:realized+(partial?.5:1)*side*(exit-entry)/risk,risk});}return ts;}

 const train=run(start,data.split),research=run(data.split,Date.parse(data.candles.at(-1).timestamp)+300001),cost=data.cost;
 const tr=metric(train,cost),re=metric(research,cost),annual=tr.n/((data.split-start)/31557600000),qualified=annual>=data.minAnnual&&tr.pf>=1.5&&tr.dd<=8;
 rows.push({cfg,train:tr,research:re,grossTrain:metric(train,0).pf,grossResearch:metric(research,0).pf,annual,qualified});
 for(const [period,ts] of [['TRAIN',train],['RESEARCH 2',research]])for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({cfg,period,year:y,...metric(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),cost)});
 }}
 return {v15:rows,years,diagnostics};
}


function v16(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3]){
 const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const signals=[],d={tf:'M'+n*5,bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme)s.extreme=side===1?q.l:q.h;
 if(touched.some(x=>x.side===-side&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.extreme-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const target=levels.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price))[0];if(!target){d.noTarget++;continue;}
 signals.push({t:q.t,i:q.i,side,entry:q.c,stop,target:target.price,risk,rr:side*(target.price-q.c)/risk,origin:s.origin,break:s.break});d.signals++;}
 }
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 function run(from,to){let busy=-1;const ts=[];for(const s of signals){if(s.t<from||s.t>=to||s.i<=busy)continue;let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(b.t!==raw[m-1].t+300000){exit=b.o;reason='gap';break;}if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,30).map(t=>({...t,tf:d.tf,period})));}
 diagnostics.push(d);
 }return {v16:rows,years,diagnostics,samples};
}

function v161(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3]){
 const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const signals=[],d={tf:'M'+n*5,bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme)s.extreme=side===1?q.l:q.h;
 if(touched.some(x=>x.side===-side&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.origin-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const targets=levels.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}
 signals.push({t:q.t,i:q.i,side,entry:q.c,stop,targets:targets.map(x=>x.price),risk,origin:s.origin,break:s.break});d.signals++;}
 }
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 function run(from,to,mult,mode){let busy=-1;const ts=[];for(const signal of signals){if(signal.t<from||signal.t>=to||signal.i<=busy)continue;const s={...signal};if(mode==='retest'){let filled=false;for(let j=s.i+1;j<=s.i+6*n&&j<raw.length;j++){const b=raw[j];if(b.t>=to||b.t!==raw[j-1].t+300000)break;if(s.side*(b.o-s.stop)<=0)break;if(s.side===1?b.l<=s.break:b.h>=s.break){s.entry=s.break;s.i=j;s.t=b.t+300000;s.risk=s.side*(s.entry-s.stop);if(s.risk>0){filled=true;s.fillStop=s.side===1?b.l<=s.stop:b.h>=s.stop;}break;}}if(!filled)continue;}s.target=s.targets.find(p=>s.side*(p-s.entry)>=mult*data.cost&&s.side*(p-s.entry)>0);if(s.target===undefined)continue;s.rr=s.side*(s.target-s.entry)/s.risk;if(s.fillStop){busy=s.i;ts.push({...s,exit:s.stop,reason:'stop',r:-1});continue;}let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const mult of [2,3,5])for(const mode of ['close','retest'])for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to,mult,mode);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,30).map(t=>({...t,tf:d.tf,period,mult,mode})));}
 diagnostics.push(d);
 }return {v16:rows,years,diagnostics,samples};
}

function v162(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3])for(const targetN of [...new Set([n,3,12])]){
 const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const targetBars=[];for(let j=0;j+targetN<=raw.length;){const b=raw.slice(j,j+targetN);if(b[0].t%(targetN*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){targetBars.push({h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),i:j+targetN-1,t:b[0].t});j+=targetN;}else j++;}let ti=0,major=[];const signals=[],d={tf:'M'+n*5+' → M'+targetN*5,bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];major=major.filter(x=>m-x.i<=500*targetN&&(x.side===1?b.h<x.price:b.l>x.price));while(ti<targetBars.length&&targetBars[ti].i<=m){const k=ti++;if(k<4)continue;const v=targetBars[k-2],ns=targetBars.slice(k-4,k+1);if(ns[4].t-ns[0].t!==4*targetN*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,j)=>j===2||(side===1?z.h<price:z.l>price)))major.push({side,price,i:m});}}levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme){s.extreme=side===1?q.l:q.h;s.middleTime=q.t;}
 if(side*(q.c-s.break)<=0&&touched.some(x=>x.side===-side&&x.i<s.pivot&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.origin-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const targets=major.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}
 signals.push({t:q.t,i:q.i,side,entry:q.c,stop,targets:targets.map(x=>x.price),risk,origin:s.origin,break:s.break,middle:s.extreme,originTime:s.originTime,pivotTime:s.pivotTime,middleTime:s.middleTime,chart:a.slice(Math.max(0,s.originIndex-3),i+1).map(b=>({o:b.o,h:b.h,l:b.l,c:b.c,t:b.t}))});d.signals++;}
 }
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,pivot:i-2,originIndex:prev.i,originTime:a[prev.i].t,pivotTime:b.t,middleTime:(side===1?a[i-1].l<q.l:a[i-1].h>q.h)?a[i-1].t:q.t,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 function run(from,to,mult,mode){let busy=-1;const ts=[];for(const signal of signals){if(signal.t<from||signal.t>=to||signal.i<=busy)continue;const s={...signal};if(mode==='retest'){let filled=false;for(let j=s.i+1;j<=s.i+6*n&&j<raw.length;j++){const b=raw[j];if(b.t>=to||b.t!==raw[j-1].t+300000)break;if(s.side*(b.o-s.stop)<=0)break;if(s.side===1?b.l<=s.break:b.h>=s.break){s.entry=s.break;s.i=j;s.t=b.t+300000;s.risk=s.side*(s.entry-s.stop);if(s.risk>0){filled=true;s.fillStop=s.side===1?b.l<=s.stop:b.h>=s.stop;}break;}}if(!filled)continue;}s.target=s.targets.find(p=>s.side*(p-s.entry)>=mult*data.cost&&s.side*(p-s.entry)>0);if(s.target===undefined)continue;s.rr=s.side*(s.target-s.entry)/s.risk;if(s.fillStop){busy=s.i;ts.push({...s,exit:s.stop,reason:'stop',r:-1});continue;}let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const mult of [2,5])for(const mode of ['close'])for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to,mult,mode);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,30).map(t=>({...t,tf:d.tf,period,mult,mode})));}
 diagnostics.push(d);
 }return {v16:rows,years,diagnostics,samples};
}

function v163(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[],research=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3])for(const targetN of [...new Set([n,3,12])]){
 const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const targetBars=[];for(let j=0;j+targetN<=raw.length;){const b=raw.slice(j,j+targetN);if(b[0].t%(targetN*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){targetBars.push({h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),i:j+targetN-1,t:b[0].t});j+=targetN;}else j++;}let ti=0,major=[];const signals=[],d={tf:'M'+n*5+' → M'+targetN*5,bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];major=major.filter(x=>m-x.i<=500*targetN&&(x.side===1?b.h<x.price:b.l>x.price));while(ti<targetBars.length&&targetBars[ti].i<=m){const k=ti++;if(k<4)continue;const v=targetBars[k-2],ns=targetBars.slice(k-4,k+1);if(ns[4].t-ns[0].t!==4*targetN*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,j)=>j===2||(side===1?z.h<price:z.l>price)))major.push({side,price,i:m});}}levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme){s.extreme=side===1?q.l:q.h;s.middleTime=q.t;}
 if(side*(q.c-s.break)<=0&&touched.some(x=>x.side===-side&&x.i<s.pivot&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.origin-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const targets=major.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}
 const hist=a.slice(Math.max(0,i-24),i);const span=hist.length?Math.max(...hist.map(b=>b.h))-Math.min(...hist.map(b=>b.l)):0;const travel=hist.reduce((sum,b,k)=>sum+(k?Math.abs(b.c-hist[k-1].c):0),0);const efficiency=hist.length===24&&travel>0?Math.abs(hist.at(-1).c-hist[0].c)/travel:0;const regime=efficiency>=.35?'Trend':efficiency<=.20?'Range':'Mixed';const edge=span>0&&(side===1?q.c>=Math.max(...hist.map(b=>b.h))-.15*span:q.c<=Math.min(...hist.map(b=>b.l))+.15*span);signals.push({regime,edge,t:q.t,i:q.i,side,entry:q.c,stop,targets:targets.map(x=>x.price),risk,origin:s.origin,break:s.break,middle:s.extreme,originTime:s.originTime,pivotTime:s.pivotTime,middleTime:s.middleTime,chart:a.slice(Math.max(0,s.originIndex-3),i+1).map(b=>({o:b.o,h:b.h,l:b.l,c:b.c,t:b.t}))});d.signals++;}
 }
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,pivot:i-2,originIndex:prev.i,originTime:a[prev.i].t,pivotTime:b.t,middleTime:(side===1?a[i-1].l<q.l:a[i-1].h>q.h)?a[i-1].t:q.t,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 function run(from,to,mult,mode){let busy=-1;const ts=[];for(const signal of signals){if(signal.t<from||signal.t>=to||signal.i<=busy)continue;const s={...signal};if(mode==='retest'){let filled=false;for(let j=s.i+1;j<=s.i+6*n&&j<raw.length;j++){const b=raw[j];if(b.t>=to||b.t!==raw[j-1].t+300000)break;if(s.side*(b.o-s.stop)<=0)break;if(s.side===1?b.l<=s.break:b.h>=s.break){s.entry=s.break;s.i=j;s.t=b.t+300000;s.risk=s.side*(s.entry-s.stop);if(s.risk>0){filled=true;s.fillStop=s.side===1?b.l<=s.stop:b.h>=s.stop;}break;}}if(!filled)continue;}s.target=s.targets.find(p=>s.side*(p-s.entry)>=mult*data.cost&&s.side*(p-s.entry)>0);if(s.target===undefined)continue;s.rr=s.side*(s.target-s.entry)/s.risk;if(s.fillStop){busy=s.i;ts.push({...s,exit:s.stop,reason:'stop',r:-1});continue;}let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const mult of [2,5])for(const mode of ['close'])for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to,mult,mode);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,30).map(t=>({...t,tf:d.tf,period,mult,mode})));}
 for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){
 const baseline=run(from,to,2,'close');const groups=new Map();
 for(const s of baseline){const keys=['ALL',s.regime,s.edge?'Near prior range edge':'Away from prior range edge'];let original=false,after=0,max=0,stopped=false,complete=false;const outcomes=[.25,.5,1,1.5,2,3].map(rr=>({rr,exit:null}));let last=s.entry;
 for(let j=s.i+1;j<raw.length&&j<=s.i+288;j++){const b=raw[j];if(b.t>=to)break;last=b.c;const stop=s.side*(b.o-s.stop)<=0||(s.side===1?b.l<=s.stop:b.h>=s.stop);if(stop){const exit=s.side*(b.o-s.stop)<=0?b.o:s.stop;for(const o of outcomes)if(o.exit===null)o.exit=exit;stopped=true;complete=true;break;}
 const fav=s.side===1?b.h:b.l;max=Math.max(max,s.side*(fav-s.entry)/s.risk);if(original)after=Math.max(after,s.side*(fav-s.target)/s.risk);if(s.side*(fav-s.target)>=0)original=true;
 for(const o of outcomes)if(o.exit===null&&max>=o.rr)o.exit=s.entry+s.side*o.rr*s.risk;if(j===s.i+288)complete=true;
 }
 if(!complete)continue;
 for(const key of keys){if(!groups.has(key))groups.set(key,[]);groups.get(key).push({s,original,after,max,stopped,outcomes,last});}
 }
 for(const [group,obs] of groups){const n=obs.length,orig=obs.filter(x=>x.original);for(const rr of [.25,.5,1,1.5,2,3]){const rs=obs.map(x=>{const o=x.outcomes.find(y=>y.rr===rr);return x.s.side*((o.exit??x.last)-x.s.entry)/x.s.risk-data.cost/x.s.risk;});const g=rs.reduce((a,b)=>a+Math.max(0,b),0),l=rs.reduce((a,b)=>a+Math.max(0,-b),0);research.push({tf:d.tf,period,group,n,rr,hit:obs.filter(x=>x.max>=rr).length/n,stop:obs.filter(x=>x.stopped).length/n,original:orig.length,after:orig.length?orig.reduce((a,x)=>a+x.after,0)/orig.length:0,pf:l?g/l:g?Infinity:0,mean:rs.reduce((a,b)=>a+b,0)/n});}}
 }diagnostics.push(d);
 }return {v16:rows,years,diagnostics,samples,research};
}

function v164(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[],research=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3])for(const targetN of [...new Set([n,3,12])]){
 const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const targetBars=[];for(let j=0;j+targetN<=raw.length;){const b=raw.slice(j,j+targetN);if(b[0].t%(targetN*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){targetBars.push({h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),i:j+targetN-1,t:b[0].t});j+=targetN;}else j++;}let ti=0,major=[];const signals=[],d={tf:'M'+n*5+' → M'+targetN*5,bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let rangeSignals=[];let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];major=major.filter(x=>m-x.i<=500*targetN&&(x.side===1?b.h<x.price:b.l>x.price));while(ti<targetBars.length&&targetBars[ti].i<=m){const k=ti++;if(k<4)continue;const v=targetBars[k-2],ns=targetBars.slice(k-4,k+1);if(ns[4].t-ns[0].t!==4*targetN*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,j)=>j===2||(side===1?z.h<price:z.l>price)))major.push({side,price,i:m});}}levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme){s.extreme=side===1?q.l:q.h;s.middleTime=q.t;}
 if(side*(q.c-s.break)<=0&&touched.some(x=>x.side===-side&&x.i<s.pivot&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.origin-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const targets=major.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}
 const hist=a.slice(Math.max(0,i-24),i);const span=hist.length?Math.max(...hist.map(b=>b.h))-Math.min(...hist.map(b=>b.l)):0;const travel=hist.reduce((sum,b,k)=>sum+(k?Math.abs(b.c-hist[k-1].c):0),0);const efficiency=hist.length===24&&travel>0?Math.abs(hist.at(-1).c-hist[0].c)/travel:0;const regime=efficiency>=.35?'Trend':efficiency<=.20?'Range':'Mixed';const edge=span>0&&(side===1?q.c>=Math.max(...hist.map(b=>b.h))-.15*span:q.c<=Math.min(...hist.map(b=>b.l))+.15*span);signals.push({sourceIndex:i,engine:'Trend',regime,edge,t:q.t,i:q.i,side,entry:q.c,stop,targets:targets.map(x=>x.price),risk,origin:s.origin,break:s.break,middle:s.extreme,originTime:s.originTime,pivotTime:s.pivotTime,middleTime:s.middleTime,chart:a.slice(Math.max(0,s.originIndex-3),i+1).map(b=>({o:b.o,h:b.h,l:b.l,c:b.c,t:b.t}))});d.signals++;}
 }
 // Range reversal: boundaries known before current candle, repeated touches and low directional efficiency.
 if(i>=24&&q.t>=start&&q.t<end&&q.t-a[i-24].t===24*n*300000){
 const h=a.slice(i-24,i),hi=Math.max(...h.map(b=>b.h)),lo=Math.min(...h.map(b=>b.l)),width=hi-lo,avg=h.reduce((s,b)=>s+b.h-b.l,0)/24,travel=h.reduce((s,b,k)=>s+(k?Math.abs(b.c-h[k-1].c):0),0),eff=travel?Math.abs(h.at(-1).c-h[0].c)/travel:0;
 const touches=(side)=>h.filter((b,k)=>k>0&&k<23&&(side===1?b.h>=hi-.15*width&&b.h>=h[k-1].h&&b.h>h[k+1].h:b.l<=lo+.15*width&&b.l<=h[k-1].l&&b.l<h[k+1].l)).length;
 if(eff<=.20&&width>=4*avg&&touches(1)>=2&&touches(-1)>=2){
 for(const side of [1,-1]){const edge=side===1?lo:hi,opp=side===1?hi:lo,wick=side===1?Math.min(q.o,q.c)-q.l:q.h-Math.max(q.o,q.c),body=Math.abs(q.c-q.o);
 const near=side===1?q.l<=lo+.15*width:q.h>=hi-.15*width,inside=q.c>lo&&q.c<hi,dir=side*(q.c-q.o)>0,sweep=side===1?q.l<lo:q.h>hi;
 if(!near||!inside||!dir||!(sweep||wick>=body)||side*(q.c-edge)>.30*width)continue;
 const stop=(side===1?Math.min(lo,q.l):Math.max(hi,q.h))-side*.1*avg,risk=side*(q.c-stop);if(risk<=0||side*(opp-q.c)<2*data.cost)continue;
 rangeSignals.push({engine:'Range',regime:'Range',edge:true,t:q.t,i:q.i,side,entry:q.c,stop,risk,targets:[opp],origin:edge,break:edge,middle:edge,originTime:q.t,pivotTime:q.t,middleTime:q.t,chart:[]});
 }}}
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,pivot:i-2,originIndex:prev.i,originTime:a[prev.i].t,pivotTime:b.t,middleTime:(side===1?a[i-1].l<q.l:a[i-1].h>q.h)?a[i-1].t:q.t,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 
 const trend=signals.filter(s=>s.regime==='Trend'&&(()=>{const i=s.sourceIndex;if(i<24)return false;const h=a.slice(i-24,i);return s.side*(h.at(-1).c-h[0].c)>0;})());
 function run(from,to,engine,exitMode){let busy=-1;const ts=[];const list=(engine==='Trend'?trend:engine==='Range'?rangeSignals:[...trend,...rangeSignals]).sort((a,b)=>a.i-b.i);for(const signal of list){if(signal.t<from||signal.t>=to||signal.i<=busy)continue;const s={...signal};s.target=s.engine==='Range'?s.targets[0]:exitMode==='1R'?s.entry+s.side*s.risk:s.targets.find(p=>s.side*(p-s.entry)>=2*data.cost&&s.side*(p-s.entry)>0);if(s.target===undefined||s.side*(s.target-s.entry)<2*data.cost)continue;s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const engine of ['Trend','Range','Combined']){if(engine==='Range'&&targetN!==n)continue;for(const mode of engine==='Range'?['Liquidity']:['Liquidity','1R'])for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to,engine,mode);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult:engine,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult:engine,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,tf:d.tf,period,mult:engine,mode})));}}
 diagnostics.push({...d,trend:trend.length,range:rangeSignals.length});
 }return {v16:rows,years,diagnostics,samples,research};
}

function v165(data){
 const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,start=data.start,end=data.end;
 for(let i=0;i<raw.length;i++){const q=raw[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
 const rows=[],years=[],diagnostics=[],samples=[],research=[];
 function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
 for(const n of [1,3])for(const lookback of [24,48,96]){
 const targetN=n;const a=[];for(let i=0;i+n<=raw.length;){const q=raw[i],b=raw.slice(i,i+n);if(q.t%(n*300000)===0&&b.every((x,j)=>x.t===q.t+j*300000)){a.push({t:q.t+n*300000,o:q.o,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c,i:i+n-1});i+=n;}else i++;}
 const targetBars=[];for(let j=0;j+targetN<=raw.length;){const b=raw.slice(j,j+targetN);if(b[0].t%(targetN*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){targetBars.push({h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),i:j+targetN-1,t:b[0].t});j+=targetN;}else j++;}let ti=0,major=[];const signals=[],d={tf:'M'+n*5+' / '+lookback+' bars',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0};let rangeSignals=[];let piv=[],levels=[],states={1:null,'-1':null},last=-1;
 for(let i=0;i<a.length;i++){const q=a[i],p=a[i-1];if(p&&q.t-p.t!==n*300000){states={1:null,'-1':null};piv=[];levels=[];d.gaps++;}
 // Track only levels already known at the start of each raw candle.
 const touched=[];for(let m=last+1;m<=q.i;m++){const b=raw[m];major=major.filter(x=>m-x.i<=500*targetN&&(x.side===1?b.h<x.price:b.l>x.price));while(ti<targetBars.length&&targetBars[ti].i<=m){const k=ti++;if(k<4)continue;const v=targetBars[k-2],ns=targetBars.slice(k-4,k+1);if(ns[4].t-ns[0].t!==4*targetN*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,j)=>j===2||(side===1?z.h<price:z.l>price)))major.push({side,price,i:m});}}levels=levels.filter(x=>{if(i-x.i>500)return false;if(x.side===1?b.h>=x.price:b.l<=x.price){touched.push(x);return false;}return true;});}last=q.i;
 for(const side of [1,-1]){let s=states[side];if(!s)continue;if(i-s.i>48||(side===1?q.l<=s.origin:q.h>=s.origin)){states[side]=null;continue;}
 if(side===1?q.l<s.extreme:q.h>s.extreme){s.extreme=side===1?q.l:q.h;s.middleTime=q.t;}
 if(side*(q.c-s.break)<=0&&touched.some(x=>x.side===-side&&x.i<s.pivot&&(side===1?x.price<s.break:x.price>s.break)))s.hit=true;
 if(side*(q.c-s.break)>0){states[side]=null;if(q.t<start||q.t>=end)continue;d.breaks++;if(!s.hit||i<=s.i)continue;d.liquidity++;
 const stop=s.origin-side*unit*.1,risk=side*(q.c-stop);if(!(risk>0))continue;
 const targets=major.filter(x=>x.side===side&&side*(x.price-q.c)>0).sort((x,y)=>side*(x.price-y.price));if(!targets.length){d.noTarget++;continue;}
 const hist=a.slice(Math.max(0,i-24),i);const span=hist.length?Math.max(...hist.map(b=>b.h))-Math.min(...hist.map(b=>b.l)):0;const travel=hist.reduce((sum,b,k)=>sum+(k?Math.abs(b.c-hist[k-1].c):0),0);const efficiency=hist.length===24&&travel>0?Math.abs(hist.at(-1).c-hist[0].c)/travel:0;const regime=efficiency>=.35?'Trend':efficiency<=.20?'Range':'Mixed';const edge=span>0&&(side===1?q.c>=Math.max(...hist.map(b=>b.h))-.15*span:q.c<=Math.min(...hist.map(b=>b.l))+.15*span);signals.push({sourceIndex:i,engine:'Trend',regime,edge,t:q.t,i:q.i,side,entry:q.c,stop,targets:targets.map(x=>x.price),risk,origin:s.origin,break:s.break,middle:s.extreme,originTime:s.originTime,pivotTime:s.pivotTime,middleTime:s.middleTime,chart:a.slice(Math.max(0,s.originIndex-3),i+1).map(b=>({o:b.o,h:b.h,l:b.l,c:b.c,t:b.t}))});d.signals++;}
 }
 // Range reversal: boundaries known before current candle, repeated touches and low directional efficiency.
 if(i>=lookback&&q.t>=start&&q.t<end&&q.t-a[i-lookback].t===lookback*n*300000){
 const h=a.slice(i-lookback,i),hi=Math.max(...h.map(b=>b.h)),lo=Math.min(...h.map(b=>b.l)),width=hi-lo,avg=h.reduce((s,b)=>s+b.h-b.l,0)/lookback,travel=h.reduce((s,b,k)=>s+(k?Math.abs(b.c-h[k-1].c):0),0),eff=travel?Math.abs(h.at(-1).c-h[0].c)/travel:0;
 const touches=(side)=>h.filter((b,k)=>k>0&&k<lookback-1&&(side===1?b.h>=hi-.15*width&&b.h>=h[k-1].h&&b.h>h[k+1].h:b.l<=lo+.15*width&&b.l<=h[k-1].l&&b.l<h[k+1].l)).length;
 if(eff<=.20&&width>=4*avg&&touches(1)>=2&&touches(-1)>=2){
 for(const side of [1,-1]){const edge=side===1?lo:hi,opp=side===1?hi:lo,wick=side===1?Math.min(q.o,q.c)-q.l:q.h-Math.max(q.o,q.c),body=Math.abs(q.c-q.o);
 const near=side===1?q.l<=lo+.15*width:q.h>=hi-.15*width,inside=q.c>lo&&q.c<hi,dir=side*(q.c-q.o)>0,sweep=side===1?q.l<lo:q.h>hi;
 if(!near||!inside||!dir||!(sweep||wick>=body)||side*(q.c-edge)>.30*width)continue;
 const stop=(side===1?Math.min(lo,q.l):Math.max(hi,q.h))-side*.1*avg,risk=side*(q.c-stop);if(risk<=0||side*(opp-q.c)<2*data.cost)continue;
 rangeSignals.push({engine:'Range',regime:'Range',edge:true,t:q.t,i:q.i,side,entry:q.c,stop,risk,targets:[opp],lo,hi,wickTarget:levels.filter(x=>x.side===side&&side*(x.price-q.c)>=2*data.cost&&side*(opp-x.price)>=0).sort((x,y)=>side*(x.price-y.price))[0]?.price,origin:edge,break:edge,middle:edge,originTime:q.t,pivotTime:q.t,middleTime:q.t,chart:[]});
 }}}
 // Confirm a two-left/two-right pivot only after the second right candle closes.
 if(i>=4&&q.t-a[i-4].t===4*n*300000){const b=a[i-2],neighbors=[a[i-4],a[i-3],a[i-1],q];for(const side of [1,-1]){const price=side===1?b.h:b.l;if(!neighbors.every(x=>side===1?x.h<price:x.l>price))continue;const prev=[...piv].reverse().find(x=>x.side===-side);if(prev&&prev.i<i-2&&side*(price-prev.price)>0){const extreme=side===1?Math.min(a[i-1].l,q.l):Math.max(a[i-1].h,q.h);states[side]={i,pivot:i-2,originIndex:prev.i,originTime:a[prev.i].t,pivotTime:b.t,middleTime:(side===1?a[i-1].l<q.l:a[i-1].h>q.h)?a[i-1].t:q.t,origin:prev.price,break:price,extreme,hit:false};}piv.push({side,price,i:i-2});if(piv.length>100)piv.shift();if(neighbors.slice(2).every(x=>side===1?x.h<price:x.l>price))levels.push({side,price,i});}}
 if(q.h-Math.max(q.o,q.c)>=unit)levels.push({side:1,price:q.h,i});if(Math.min(q.o,q.c)-q.l>=unit)levels.push({side:-1,price:q.l,i});
 }
 
 const trend=signals.filter(s=>s.regime==='Trend'&&(()=>{const i=s.sourceIndex;if(i<24)return false;const h=a.slice(i-24,i);return s.side*(h.at(-1).c-h[0].c)>0;})());
 function run(from,to,engine,exitMode){let busy=-1;const ts=[];const list=(engine==='Trend'?trend:engine==='Range'?rangeSignals:[...trend,...rangeSignals]).sort((a,b)=>a.i-b.i);for(const signal of list){if(signal.t<from||signal.t>=to||signal.i<=busy)continue;const s={...signal};s.target=exitMode==='Wick'?s.wickTarget:(s.side===1?s.lo+(s.hi-s.lo)*Number(exitMode)/100:s.hi-(s.hi-s.lo)*Number(exitMode)/100);if(s.target===undefined||s.side*(s.target-s.entry)<2*data.cost)continue;s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length;m++){const b=raw[m];if(b.t>=to)break;idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}return ts;}
 for(const engine of ['Range']){for(const mode of ['25','50','75','100','Wick'])for(const [period,from,to] of [['TRAIN',start,data.split],['RESEARCH 2',data.split,end]]){const ts=run(from,to,engine,mode);for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult:engine,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult:engine,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,tf:d.tf,period,mult:engine,mode})));}}
 diagnostics.push({...d,trend:trend.length,range:rangeSignals.length});
 }return {v16:rows,years,diagnostics,samples,research};
}

function v166(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [3,12]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const tolerance of [.10,.20])for(const confirmation of ['rejection','break']){
let j=0,piv=[],range=null,pending=null,serial=0;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){range=null;pending=null;d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<4)continue;const four=piv.slice(-4),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==2||ls.length!==2)continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(w<3*avg||Math.abs(hs[0].price-hs[1].price)>tolerance*w||Math.abs(ls[0].price-ls[1].price)>tolerance*w||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if(b.l<lo&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if(b.h>hi&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='break'&&(i===pending.i||s*(b.c-(s===1?p.h:p.l))<=0))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,target=s===1?hi:lo,risk=s*(entry-stop);pending=null;if(t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,chart:[]});d.signals++;}
diagnostics.push(d);
for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const s of signals){if(s.t<from||s.t>=to||s.i<=busy)continue;let exit=s.entry,idx=s.i,reason='boundary';for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,r:s.side*(exit-s.entry)/s.risk});}
const mult='Range '+Math.round(tolerance*100)+'%',mode=confirmation;for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost)});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,tf:d.tf,period,mult,mode})));}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v167(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [1,3,6,12]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const targetMode of ['Boundary','Wick'])for(const confirmation of ['rejection','engulfing','break']){
let wicks=[];let j=0,piv=[],range=null,pending=null,serial=0;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
wicks=wicks.filter(x=>i-x.i<=288&&(x.side===1?b.h<x.price:b.l>x.price));if(p){if(p.h-Math.max(p.o,p.c)>=unit&&b.h<p.h)wicks.push({side:1,price:p.h,i:i-1});if(Math.min(p.o,p.c)-p.l>=unit&&b.l>p.l)wicks.push({side:-1,price:p.l,i:i-1});}while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){range=null;pending=null;d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<2)continue;const four=piv.slice(-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==1||ls.length!==1)continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(w<3*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if(b.l<lo&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if(b.h>hi&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='break'&&(i===pending.i||s*(b.c-(s===1?p.h:p.l))<=0))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=targetMode==='Boundary'?boundary:wicks.filter(x=>x.side===s&&s*(x.price-entry)>=2*data.cost&&s*(boundary-x.price)>=0).sort((x,y)=>s*(x.price-y.price))[0]?.price,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[]});d.signals++;}
diagnostics.push(d);
for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const s of signals){if(s.t<from||s.t>=to||s.i<=busy)continue;let exit=s.entry,idx=s.i,reason='boundary',mfe=0;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;if(s.side*(b.o-s.stop)<=0){exit=b.o;reason='stop';break;}if(s.side*(b.o-s.target)>=0){exit=s.target;mfe=Math.max(mfe,s.rr);reason='target';break;}const sl=s.side===1?b.l<=s.stop:b.h>=s.stop,tp=s.side===1?b.h>=s.target:b.l<=s.target;if(sl||tp){if(!sl)mfe=Math.max(mfe,s.rr);exit=sl?s.stop:s.target;reason=sl?'stop':'target';break;}mfe=Math.max(mfe,s.side===1?(b.h-s.entry)/s.risk:(s.entry-b.l)/s.risk);exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:s.side*(exit-s.entry)/s.risk});}
const mult=targetMode,mode=confirmation;for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode})));}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v168(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [1,3,6,12]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Early','Strict'])for(const confirmation of ['rejection','engulfing','break']){
if(structure==='Strict'&&(n!==3&&n!==12||confirmation==='engulfing'))continue;let j=0,piv=[],range=null,pending=null,serial=0;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){range=null;pending=null;d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(n!==3&&n!==12||Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if(b.l<lo&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if(b.h>hi&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='break'&&(i===pending.i||s*(b.c-(s===1?p.h:p.l))<=0))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[]});d.signals++;}
diagnostics.push(d);
for(const management of ['Original','TP0.5','TP1','TP1.5','TP2','TP3','BE0.5','BE1','Partial50@1','Partial70@1','Wide TP1','Wide Original'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=management==='BE0.5'?.5:management==='BE1'||management.startsWith('Partial')?1:Infinity,partial=management==='Partial50@1'?.5:management==='Partial70@1'?.7:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);break;}if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
const mult=structure+' '+confirmation,mode=management;for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode})));}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v169(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
let riskFraction=data.risk;function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+riskFraction*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [12,48]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Early','Strict'])for(const location of ['Sweep','Edge retest'])for(const confirmation of ['rejection','engulfing','break']){
let j=0,piv=[],range=null,pending=null,serial=0;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){range=null;pending=null;piv=[];d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if((b.l<lo||location==='Edge retest'&&b.l<=lo+.1*w&&p.c>lo+.1*w)&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if((b.h>hi||location==='Edge retest'&&b.h>=hi-.1*w&&p.c<hi-.1*w)&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='break'&&(i===pending.i||s*(b.c-(s===1?p.h:p.l))<=0))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[]});d.signals++;}
diagnostics.push(d);
for(const management of ['Original','Wide Original'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=management==='BE0.5'?.5:management==='BE1'||management.startsWith('Partial')?1:Infinity,partial=management==='Partial50@1'?.5:management==='Partial70@1'?.7:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);else mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);break;}mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
for(const fraction of [.0025,.005,.01]){riskFraction=fraction;const mult=structure+' '+location+' '+confirmation,mode=management+' '+(fraction*100)+'%';for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe+1e-9>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode})));}}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v17(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
let riskFraction=data.risk;function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+riskFraction*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [12]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Early','Strict'])for(const location of ['Sweep','Edge retest'])for(const confirmation of ['rejection','engulfing','break']){
let j=0,piv=[],range=null,pending=null,serial=0,broken=null;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;broken=null;d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){broken={...range,side:q.c>range.hi?1:-1,i,phase:0,ext:q.c};range=null;pending=null;piv=[];d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
if(broken&&i>broken.i&&p){const z=broken,s=z.side,edge=s===1?z.hi:z.lo,w=z.hi-z.lo;if(i-z.i>288)broken=null;else if(s*(b.c-edge)<-.05*w){range={hi:z.hi,lo:z.lo,avg:z.avg,id:++serial,known:i};broken=null;}else {if(z.phase===0&&s*((s===1?b.l:b.h)-edge)<=.1*w){z.phase=1;z.ext=s===1?b.l:b.h;z.trigger=s===1?p.h:p.l;z.retest=i;}if(z.phase===1){z.ext=s===1?Math.min(z.ext,b.l):Math.max(z.ext,b.h);if(i>z.retest&&s*(b.c-z.trigger)>0&&s*(b.c-b.o)>0){const entry=b.c,stop=z.ext-s*.1*z.avg,risk=s*(entry-stop),target=edge+s*w;if(t>=data.start&&t<data.end&&risk>=Math.max(3*unit,3*data.cost)&&s*(target-entry)>=2*data.cost)signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,origin:z.lo,break:z.hi,rangeChart:true,engine:'Continuation'});broken=null;}}}} 
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if((b.l<lo||location==='Edge retest'&&b.l<=lo+.1*w&&p.c>lo+.1*w)&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if((b.h>hi||location==='Edge retest'&&b.h>=hi-.1*w&&p.c<hi-.1*w)&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='break'&&(i===pending.i||s*(b.c-(s===1?p.h:p.l))<=0))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[],engine:'Range'});d.signals++;}
diagnostics.push(d);
for(const engine of ['Range','Continuation','Combined'])for(const management of ['Original','Wide Original'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(engine!=='Combined'&&base.engine!==engine)continue;if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=management==='BE0.5'?.5:management==='BE1'||management.startsWith('Partial')?1:Infinity,partial=management==='Partial50@1'?.5:management==='Partial70@1'?.7:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);else mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);break;}mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
for(const fraction of [.0025,.005,.01]){riskFraction=fraction;const mult=engine+' '+structure+' '+location+' '+confirmation,mode=management+' '+(fraction*100)+'%';for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe+1e-9>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode})));}}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v171(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
let riskFraction=data.risk;function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+riskFraction*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
for(const n of [6,12]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Strict'])for(const location of ['Sweep','Edge retest'])for(const confirmation of ['rejection','engulfing','CHoCH']){
let micro=[],wicks=[],j=0,piv=[],range=null,pending=null,serial=0,broken=null;const signals=[],d={tf:'M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;broken=null;micro=[];wicks=[];d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){broken={...range,side:q.c>range.hi?1:-1,i,phase:0,ext:q.c};range=null;pending=null;piv=[];d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
wicks=wicks.filter(x=>i-x.i<=288&&(x.side===1?b.h<x.price:b.l>x.price));if(i>=4&&raw[i].t-raw[i-4].t===1200000){const v=raw[i-2],ns=raw.slice(i-4,i+1);for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,k)=>k===2||(side===1?x.h<price:x.l>price)))micro.push({side,price,i:i-2});}}micro=micro.filter(x=>i-x.i<=96);if(b.h-Math.max(b.o,b.c)>=unit)wicks.push({side:1,price:b.h,i});if(Math.min(b.o,b.c)-b.l>=unit)wicks.push({side:-1,price:b.l,i});
if(!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if((b.l<lo||location==='Edge retest'&&b.l<=lo+.1*w&&p.c>lo+.1*w)&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if((b.h>hi||location==='Edge retest'&&b.h>=hi-.1*w&&p.c<hi-.1*w)&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='CHoCH'&&(i===pending.i||!micro.some(x=>x.side===s&&x.i<pending.i&&x===micro.filter(y=>y.side===s&&y.i<pending.i).at(-1)&&s*(b.c-x.price)>0&&s*(p.c-x.price)<=0)))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,wick=wicks.filter(x=>x.i<i&&x.side===s&&s*(x.price-entry)>=2*data.cost&&s*(boundary-x.price)>=0).sort((a,b)=>s*(a.price-b.price))[0]?.price,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,wick,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[],engine:'Range'});d.signals++;}
diagnostics.push(d);
for(const engine of ['Boundary','Wick'])for(const management of ['Original','Wide Original'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(engine==='Wick'&&!Number.isFinite(base.wick))continue;if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(engine==='Wick')s.target=s.wick;if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=management==='BE0.5'?.5:management==='BE1'||management.startsWith('Partial')?1:Infinity,partial=management==='Partial50@1'?.5:management==='Partial70@1'?.7:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);else mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);break;}mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
for(const fraction of [.0025,.005,.01]){riskFraction=fraction;const mult=engine+' '+structure+' '+location+' '+confirmation,mode=management+' '+(fraction*100)+'%';for(const side of ['ALL','BUY','SELL']){const v=ts.filter(t=>side==='ALL'||t.side===(side==='BUY'?1:-1));rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe+1e-9>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode})));}}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v172(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
let riskFraction=data.risk;function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+riskFraction*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
// Causal H1 parent range snapshots, available only after hourly close.
const parents=[],hours=[];let hp=[],parent=null,epoch=0;
for(let i=0;i<raw.length;i++){const b=raw[i];if(i&&b.t-raw[i-1].t>72*3600000){parent=null;hp=[];epoch++;}if((b.t+300000)%3600000===0&&i>=11&&b.t-raw[i-11].t===3300000){const z=raw.slice(i-11,i+1),q={h:Math.max(...z.map(x=>x.h)),l:Math.min(...z.map(x=>x.l)),c:b.c,t:b.t};hours.push(q);if(parent&&(q.c>parent.hi||q.c<parent.lo)){parent=null;hp=[];epoch++;}const k=hours.length-1,ns=hours.slice(-5);if(ns.length===5&&ns[4].t-ns[0].t===14400000){const v=ns[2];for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,j)=>j===2||(side===1?x.h<price:x.l>price))){if(hp.at(-1)?.side===side){if(side*(price-hp.at(-1).price)>0)hp.pop();else continue;}hp.push({side,price,k:k-2});}}}hp=hp.filter(x=>k-x.k<=96);if(!parent&&hp.length>=4){const z=hp.slice(-4),hs=z.filter(x=>x.side===1),ls=z.filter(x=>x.side===-1);if(hs.length===2&&ls.length===2){const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=hours.slice(-20).reduce((s,x)=>s+x.h-x.l,0)/Math.min(20,hours.length);if(w>=3*avg&&Math.abs(hs[0].price-hs[1].price)<=.2*w&&Math.abs(ls[0].price-ls[1].price)<=.2*w&&q.c>lo&&q.c<hi)parent={hi,lo,id:++epoch};}}}parents.push(parent);}
for(const n of [1,3]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Early','Strict'])for(const location of ['Sweep','Edge retest'])for(const confirmation of ['rejection','engulfing','CHoCH']){
let parentId=null,micro=[],wicks=[],j=0,piv=[],range=null,pending=null,serial=0,broken=null;const signals=[],d={tf:'H1 / M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;broken=null;micro=[];wicks=[];d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
const outer=parents[i];if(parentId!==outer?.id){range=null;pending=null;piv=[];parentId=outer?.id;}while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){broken={...range,side:q.c>range.hi?1:-1,i,phase:0,ext:q.c};range=null;pending=null;piv=[];d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(!outer||range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(lo<outer.lo||hi>outer.hi||w>.85*(outer.hi-outer.lo))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
wicks=wicks.filter(x=>i-x.i<=288&&(x.side===1?b.h<x.price:b.l>x.price));if(i>=4&&raw[i].t-raw[i-4].t===1200000){const v=raw[i-2],ns=raw.slice(i-4,i+1);for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,k)=>k===2||(side===1?x.h<price:x.l>price)))micro.push({side,price,i:i-2});}}micro=micro.filter(x=>i-x.i<=96);if(b.h-Math.max(b.o,b.c)>=unit)wicks.push({side:1,price:b.h,i});if(Math.min(b.o,b.c)-b.l>=unit)wicks.push({side:-1,price:b.l,i});
if(!outer||!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if((b.l<lo||location==='Edge retest'&&b.l<=lo+.1*w&&p.c>lo+.1*w)&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if((b.h>hi||location==='Edge retest'&&b.h>=hi-.1*w&&p.c<hi-.1*w)&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='CHoCH'&&(i===pending.i||!micro.some(x=>x.side===s&&x.i<pending.i&&x===micro.filter(y=>y.side===s&&y.i<pending.i).at(-1)&&s*(b.c-x.price)>0&&s*(p.c-x.price)<=0)))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,wick=wicks.filter(x=>x.i<i&&x.side===s&&s*(x.price-entry)>=2*data.cost&&s*(boundary-x.price)>=0).sort((a,b)=>s*(a.price-b.price))[0]?.price,risk=s*(entry-stop);pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,target,wick,external:s===1?outer.hi:outer.lo,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[],engine:'Range'});d.signals++;}
diagnostics.push(d);
for(const engine of ['Internal','External'])for(const management of ['Original','Wide Original'])for(const direction of ['ALL','BUY','SELL'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(direction!=='ALL'&&base.side!==(direction==='BUY'?1:-1))continue;if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(engine==='External')s.target=s.external;if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=management==='BE0.5'?.5:management==='BE1'||management.startsWith('Partial')?1:Infinity,partial=management==='Partial50@1'?.5:management==='Partial70@1'?.7:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);else mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);break;}mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
for(const fraction of [.0025,.005,.01]){riskFraction=fraction;const mult=engine+' '+structure+' '+location+' '+confirmation,mode=management+' '+(fraction*100)+'%';for(const side of [direction]){const v=ts;rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe+1e-9>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,side:direction,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode,sideFilter:direction})));}}}}
return {v16:rows,years,diagnostics,samples,research:[]};}

function v173(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),unit=data.symbol==='XAUUSD'?.1:.0001,rows=[],years=[],diagnostics=[],samples=[];
for(let i=0;i<raw.length;i++){let b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
let riskFraction=data.risk;function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0,rr=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;rr+=t.rr;eq*=Math.max(0,1+riskFraction*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(eq-1)*100,dd:dd*100,win:ts.length?100*w/ts.length:0,rr:ts.length?rr/ts.length:0};}
// Causal H1 parent range snapshots, available only after hourly close.
for(const parentN of [3,6,12]){const parents=[],hours=[];let hp=[],parent=null,epoch=0;
for(let i=0;i<raw.length;i++){const b=raw[i];if(i&&b.t-raw[i-1].t>72*3600000){parent=null;hp=[];epoch++;}if((b.t+300000)%(parentN*300000)===0&&i>=parentN-1&&b.t-raw[i-parentN+1].t===(parentN-1)*300000){const z=raw.slice(i-parentN+1,i+1),q={h:Math.max(...z.map(x=>x.h)),l:Math.min(...z.map(x=>x.l)),c:b.c,t:b.t};hours.push(q);if(parent&&(q.c>parent.hi||q.c<parent.lo)){parent=null;hp=[];epoch++;}const k=hours.length-1,ns=hours.slice(-5);if(ns.length===5&&ns[4].t-ns[0].t===4*parentN*300000){const v=ns[2];for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,j)=>j===2||(side===1?x.h<price:x.l>price))){if(hp.at(-1)?.side===side){if(side*(price-hp.at(-1).price)>0)hp.pop();else continue;}hp.push({side,price,k:k-2});}}}hp=hp.filter(x=>k-x.k<=96);if(!parent&&hp.length>=4){const z=hp.slice(-4),hs=z.filter(x=>x.side===1),ls=z.filter(x=>x.side===-1);if(hs.length===2&&ls.length===2){const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=hours.slice(-20).reduce((s,x)=>s+x.h-x.l,0)/Math.min(20,hours.length);if(w>=3*avg&&Math.abs(hs[0].price-hs[1].price)<=.2*w&&Math.abs(ls[0].price-ls[1].price)<=.2*w&&q.c>lo&&q.c<hi)parent={hi,lo,id:++epoch};}}}parents.push(parent);}
for(const n of [1]){
const a=[];for(let i=0;i+n<=raw.length;){const b=raw.slice(i,i+n);if(b[0].t%(n*300000)===0&&b.every((x,k)=>x.t===b[0].t+k*300000)){a.push({t:b[0].t+n*300000,i:i+n-1,h:Math.max(...b.map(x=>x.h)),l:Math.min(...b.map(x=>x.l)),c:b.at(-1).c});i+=n;}else i++;}
for(const structure of ['Early','Strict'])for(const location of ['Sweep','Edge retest'])for(const confirmation of ['rejection','engulfing']){
let parentId=null,micro=[],wicks=[],j=0,piv=[],range=null,pending=null,serial=0,broken=null;const signals=[],d={tf:'M'+parentN*5+' / M'+n*5+' → M5',bars:a.length,breaks:0,liquidity:0,noTarget:0,signals:0,gaps:0,trend:0,range:0};
for(let i=0;i<raw.length;i++){const b=raw[i],p=raw[i-1],t=b.t+300000;if(p&&b.t-p.t!==300000){pending=null;broken=null;micro=[];wicks=[];d.gaps++;if(b.t-p.t>72*3600000){range=null;piv=[];}}
const outer=parents[i];if(parentId!==outer?.id){range=null;pending=null;piv=[];parentId=outer?.id;}while(j<a.length&&a[j].i<=i){const k=j++,q=a[k];if(range&&(q.c>range.hi||q.c<range.lo)){broken={...range,side:q.c>range.hi?1:-1,i,phase:0,ext:q.c};range=null;pending=null;piv=[];d.breaks++;}if(k<4)continue;const ns=a.slice(k-4,k+1),v=ns[2];if(ns[4].t-ns[0].t!==4*n*300000)continue;for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((z,m)=>m===2||(side===1?z.h<price:z.l>price))){if(piv.at(-1)?.side===side){if(side*(price-piv.at(-1).price)>0)piv.pop();else continue;}piv.push({side,price,k:k-2});}}
piv=piv.filter(x=>k-x.k<=96);if(!outer||range||piv.length<(structure==='Strict'?4:2))continue;const four=piv.slice(structure==='Strict'?-4:-2),hs=four.filter(x=>x.side===1),ls=four.filter(x=>x.side===-1);if(hs.length!==(structure==='Strict'?2:1)||ls.length!==(structure==='Strict'?2:1))continue;const hi=Math.max(...hs.map(x=>x.price)),lo=Math.min(...ls.map(x=>x.price)),w=hi-lo,avg=a.slice(Math.max(0,k-19),k+1).reduce((s,x)=>s+x.h-x.l,0)/Math.min(k+1,20);if(structure==='Strict'&&(Math.abs(hs[0].price-hs[1].price)>.2*w||Math.abs(ls[0].price-ls[1].price)>.2*w))continue;if(lo<outer.lo||hi>outer.hi||w>.85*(outer.hi-outer.lo))continue;if(w<(structure==='Strict'?3:3)*avg||q.c<=lo||q.c>=hi)continue;range={hi,lo,avg,id:++serial,known:i};d.range++;}
wicks=wicks.filter(x=>i-x.i<=288&&(x.side===1?b.h<x.price:b.l>x.price));if(i>=4&&raw[i].t-raw[i-4].t===1200000){const v=raw[i-2],ns=raw.slice(i-4,i+1);for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,k)=>k===2||(side===1?x.h<price:x.l>price)))micro.push({side,price,i:i-2});}}micro=micro.filter(x=>i-x.i<=96);if(b.h-Math.max(b.o,b.c)>=unit)wicks.push({side:1,price:b.h,i});if(Math.min(b.o,b.c)-b.l>=unit)wicks.push({side:-1,price:b.l,i});
if(!outer||!range||i<=range.known||!p||b.t-p.t!==300000)continue;const {hi,lo,avg}=range,w=hi-lo;if(pending&&(i-pending.i>6||pending.id!==range.id))pending=null;
if((b.l<lo||location==='Edge retest'&&b.l<=lo+.1*w&&p.c>lo+.1*w)&&b.c>lo&&b.c<hi)pending={side:1,ext:b.l,i,id:range.id};else if((b.h>hi||location==='Edge retest'&&b.h>=hi-.1*w&&p.c<hi-.1*w)&&b.c<hi&&b.c>lo)pending={side:-1,ext:b.h,i,id:range.id};
if(!pending)continue;const s=pending.side;pending.ext=s===1?Math.min(pending.ext,b.l):Math.max(pending.ext,b.h);if(b.c<=lo||b.c>=hi){pending=null;continue;}if(s*(b.c-b.o)<=0||confirmation==='engulfing'&&!(s*(p.c-p.o)<0&&s*(b.o-p.c)<=0&&s*(b.c-p.o)>=0)||confirmation==='CHoCH'&&(i===pending.i||!micro.some(x=>x.side===s&&x.i<pending.i&&x===micro.filter(y=>y.side===s&&y.i<pending.i).at(-1)&&s*(b.c-x.price)>0&&s*(p.c-x.price)<=0)))continue;
const entry=b.c,stop=pending.ext-s*.1*avg,boundary=s===1?hi:lo,target=boundary,wick=wicks.filter(x=>x.i<i&&x.side===s&&s*(x.price-entry)>=2*data.cost&&s*(boundary-x.price)>=0).sort((a,b)=>s*(a.price-b.price))[0]?.price,risk=s*(entry-stop);const pendingExtreme=pending.ext;pending=null;if(!Number.isFinite(target)||t<data.start||t>=data.end||risk<Math.max(3*unit,3*data.cost)||s*(target-entry)<2*data.cost||s*(entry-(s===1?lo:hi))>.35*w)continue;signals.push({t,i,side:s,entry,stop,swingStop:(s===1?Math.min(lo,pendingExtreme):Math.max(hi,pendingExtreme))-s*.1*avg,target,wick,external:s===1?outer.hi:outer.lo,risk,rr:s*(target-entry)/risk,origin:lo,break:hi,rangeChart:true,chart:[],engine:'Range'});d.signals++;}
diagnostics.push(d);
for(const engine of ['Internal','External','Partial50 Internal'])for(const management of ['Original','Wide Original','Swing'])for(const direction of ['ALL','BUY','SELL'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){let busy=-1;const ts=[];for(const base of signals){if(direction!=='ALL'&&base.side!==(direction==='BUY'?1:-1))continue;if(base.t<from||base.t>=to||base.i<=busy)continue;const s={...base};if(engine!=='Internal')s.target=s.external;if(management==='Swing'){s.stop=s.swingStop;s.risk=s.side*(s.entry-s.stop);}if(management.startsWith('Wide')){s.risk*=1.5;s.stop=s.entry-s.side*s.risk;}const fixed=management.match(/TP([0-9.]+)/);if(fixed)s.target=s.entry+s.side*s.risk*Number(fixed[1]);s.rr=s.side*(s.target-s.entry)/s.risk;let exit=s.entry,idx=s.i,reason='boundary',mfe=0,stop=s.stop,remaining=1,realized=0;const trigger=engine==='Partial50 Internal'?s.side*(base.target-s.entry)/s.risk:Infinity,partial=engine==='Partial50 Internal'?.5:0;let activated=false;for(let m=s.i+1;m<raw.length&&raw[m].t<to;m++){const b=raw[m];idx=m;const favorable=s.side===1?b.h:b.l,adverse=s.side===1?b.l:b.h;const openStop=s.side*(b.o-stop)<=0,openTarget=s.side*(b.o-s.target)>=0;if(!openStop&&!activated&&trigger<s.rr&&s.side*(b.o-s.entry)/s.risk>=trigger){activated=true;realized+=partial*trigger;remaining-=partial;stop=s.entry;}if(openStop||openTarget){exit=openStop?b.o:s.target;reason=openStop?'stop':'target';if(openTarget)mfe=Math.max(mfe,s.rr);else mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);break;}mfe=Math.max(mfe,s.side*(b.o-s.entry)/s.risk);if(s.side*(adverse-stop)<=0){exit=stop;reason='stop';break;}const hitTarget=s.side*(favorable-s.target)>=0;const reached=s.side*(favorable-s.entry)/s.risk;mfe=Math.max(mfe,hitTarget?s.rr:reached);if(!activated&&trigger<s.rr&&reached>=trigger){activated=true;if(partial){realized+=partial*trigger;remaining-=partial;}stop=s.entry;}if(hitTarget){exit=s.target;reason='target';break;}exit=b.c;}if(idx===s.i)continue;busy=idx;ts.push({...s,exit,reason,mfe,r:realized+remaining*s.side*(exit-s.entry)/s.risk});}
for(const fraction of [.0025,.005,.01]){riskFraction=fraction;const mult=engine+' '+structure+' '+location+' '+confirmation,mode=management+' '+(fraction*100)+'%';for(const side of [direction]){const v=ts;rows.push({tf:d.tf,period,mult,mode,side,annual:v.length/((to-from)/31557600000),gross:metrics(v,0).pf,...metrics(v,data.cost),mfe:v.length?v.reduce((sum,t)=>sum+t.mfe,0)/v.length:0,hitRates:[.5,1,1.5,2,3].map(r=>v.length?100*v.filter(t=>t.mfe+1e-9>=r).length/v.length:0),stopMfe:v.filter(t=>t.reason==='stop').length?v.filter(t=>t.reason==='stop').reduce((sum,t)=>sum+t.mfe,0)/v.filter(t=>t.reason==='stop').length:0});}for(const y of [...new Set(ts.map(t=>new Date(t.t).getUTCFullYear()))])years.push({tf:d.tf,period,mult,mode,year:y,side:direction,...metrics(ts.filter(t=>new Date(t.t).getUTCFullYear()===y),data.cost)});samples.push(...ts.slice(0,10).map(t=>({...t,chart:raw.slice(Math.max(0,t.i-48),t.i+1),tf:d.tf,period,mult,mode,sideFilter:direction})));}}}}
}return {v16:rows,years,diagnostics,samples,research:[]};}

function adaptiveN(data){
const b=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),step=300000,buffer=.0007,rows=[],states=[];
for(let i=0;i<b.length;i++){const q=b[i];if(!Object.values(q).every(Number.isFinite)||q.h<Math.max(q.o,q.c,q.l)||q.l>Math.min(q.o,q.c)||i&&q.t<=b[i-1].t)throw Error('Invalid candle '+i);}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,win=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);win+=r>0;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:100*(eq-1),dd:100*dd,win:ts.length?100*win/ts.length:0};}
for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){
let piv=[],used=new Set(),mode='Trend',failed=null,range=null,active=null,day=-1,dayEq=1,halted=false;const ts=[],d={period,fail:0,opposite:0,lock:0,breakout:0,halt:0};
function close(q,exit,reason){const a=active,r=a.side*(exit-a.entry)/a.risk;ts.push({...a,r,reason});dayEq*=Math.max(0,1+data.risk*(r-data.cost/a.risk));if(dayEq<=.98&&!halted){halted=true;d.halt++;}active=null;if(reason==='target'&&a.mode==='Reversal'){failed=null;mode='Trend';}if(reason==='stop'&&a.mode!=='Range'){d.fail++;if(failed&&failed.side!==a.side&&q.t-failed.t<=24*3600000){d.opposite++;const hi=Math.max(failed.hi,a.hi),lo=Math.min(failed.lo,a.lo);range={hi,lo,known:q.t,locked:false};mode='Range pending';}else{failed={side:a.side,t:q.t,hi:a.hi,lo:a.lo};mode='Reversal';}}}
for(let i=0;i<b.length;i++){const q=b[i],p=b[i-1],t=q.t+step;if(t>to)break;const live=q.t>=from;if(live&&Math.floor(q.t/86400000)!==day){day=Math.floor(q.t/86400000);dayEq=1;halted=false;}
if(p&&q.t-p.t!==step){if(active)close(q,q.o,'gap');piv=[];used.clear();failed=null;range=null;mode='Trend';}
if(active){const a=active,s=a.side;if(s*(q.o-a.stop)<=0)close(q,q.o,'stop');else if(s*(q.o-a.target)>=0)close(q,a.target,'target');else if(s===1?q.l<=a.stop:q.h>=a.stop)close(q,a.stop,'stop');else if(s===1?q.h>=a.target:q.l<=a.target)close(q,a.target,'target');}
if(i>=4&&q.t-b[i-4].t===4*step){const z=b[i-2],ns=b.slice(i-4,i+1);const found=[];for(const s of [1,-1]){const price=s===1?z.h:z.l;if(ns.every((x,k)=>k===2||(s===1?x.h<price:x.l>price)))found.push({side:s,price,i:i-2});}if(found.length===1){const v=found[0],last=piv.at(-1);if(last?.side===v.side){if(v.side*(v.price-last.price)>0)piv[piv.length-1]=v;}else piv.push(v);if(piv.length>12)piv.shift();}}
if(!live)continue;
if(range&&mode==='Range pending'){if(t-range.known>24*3600000){range=null;failed=null;mode='Trend';}else if(q.t>range.known&&q.c>range.lo&&q.c<range.hi&&range.hi-range.lo>=.0014){range.locked=true;range.known=t;mode='Range';d.lock++;}}
if(range?.locked&&(q.c>range.hi+buffer||q.c<range.lo-buffer)){d.breakout++;range=null;failed=null;mode='Trend';}
if(active||halted||!p||q.t-p.t!==step||t>=to)continue;
let side=0,stop,target,hi,lo;
if(mode==='Range'&&range&&t>range.known){hi=range.hi;lo=range.lo;const width=hi-lo;if(q.l<=lo+.1*width&&q.c>lo&&q.c<lo+.25*width&&q.c>q.o){side=1;stop=lo-buffer;target=hi;}else if(q.h>=hi-.1*width&&q.c<hi&&q.c>hi-.25*width&&q.c<q.o){side=-1;stop=hi+buffer;target=lo;}}
else if(mode!=='Range pending'&&piv.length>=3){const [a,c,e]=piv.slice(-3);if(a.side===e.side&&c.side===-a.side){const s=-a.side,key=e.i+':'+s;if(!used.has(key)&&s*(e.price-a.price)>0&&s*(q.c-c.price)>0&&s*(p.c-c.price)<=0){used.add(key);if(mode!=='Reversal'||failed&&s===-failed.side){side=s;stop=e.price-s*buffer;target=q.c+s*2*s*(q.c-stop);hi=Math.max(a.price,c.price,e.price,q.h);lo=Math.min(a.price,c.price,e.price,q.l);}}}}
if(side){const risk=side*(q.c-stop);if(risk>0&&side*(target-q.c)>data.cost){active={side,entry:q.c,stop,target,risk,mode,hi,lo,t};}}
}
if(active){const q=b.findLast(x=>x.t+step<=to);if(q)close(q,q.c,'boundary');}
states.push(d);for(const label of ['All','Trend','Reversal','Range']){const v=ts.filter(x=>label==='All'||x.mode===label);rows.push({period,mode:label,gross:metrics(v,0).pf,...metrics(v,data.cost)});}
}return {rows,states};}

function n19(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),step=300000,unit=.0001,rows=[],recovery=[],samples=[];
for(let i=0;i<raw.length;i++){const b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:100*(eq-1),dd:100*dd,win:ts.length?100*w/ts.length:0};}
for(const n of [1,3]){
const tf='M'+5*n,a=[],signals=[];let piv=[],used=new Set();
for(let i=n-1;i<raw.length;i++){const b=raw[i];if((b.t+step)%(n*step)||b.t-raw[i-n+1].t!==(n-1)*step)continue;const z=raw.slice(i-n+1,i+1),q={t:b.t+step,i,h:Math.max(...z.map(x=>x.h)),l:Math.min(...z.map(x=>x.l)),c:b.c};const p=a.at(-1);if(p&&q.t-p.t!==n*step){piv=[];used.clear();}a.push(q);if(a.length>=5){const ns=a.slice(-5),v=ns[2];if(ns[4].t-ns[0].t===4*n*step){const found=[];for(const side of [1,-1]){const price=side===1?v.h:v.l;if(ns.every((x,k)=>k===2||(side===1?x.h<price:x.l>price)))found.push({side,price,i:v.i});}if(found.length===1){const v=found[0],last=piv.at(-1);if(last?.side===v.side){if(v.side*(v.price-last.price)>0)piv[piv.length-1]=v;}else piv.push(v);if(piv.length>8)piv.shift();}}}
if(piv.length<3||!p||q.t-p.t!==n*step)continue;const [u,v,zp]=piv.slice(-3),side=-u.side,key=zp.i+':'+side;if(u.side!==zp.side||v.side!==side||used.has(key)||side*(zp.price-u.price)<=0||side*(q.c-v.price)<=0||side*(p.c-v.price)>0)continue;used.add(key);signals.push({i,t:q.t,side,protected:zp.price,level:v.price,entry:q.c});}
for(const buffer of [0,3,5,7,10])for(const entryMode of ['Breakout','Pullback 50%'])for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]]){
let busy=-1,count=0;const ts=[],rec={period,tf,buffer,entry:entryMode,stops:0,complete:0,original:0,opposite:0,neither:0};
for(const s of signals){if(s.t<from||s.t>=to)continue;count++;if(s.i<=busy)continue;const side=s.side,stop=s.protected-side*buffer*unit,baseRisk=side*(s.entry-stop);if(baseRisk<=0)continue;const target=s.entry+side*2*baseRisk;let entry=s.entry,idx=s.i;
if(entryMode!=='Breakout'){entry=s.entry-side*.5*side*(s.entry-s.protected);let filled=false;for(let k=s.i+1;k<=s.i+12&&k<raw.length&&raw[k].t<to;k++){const b=raw[k];if(b.t-raw[k-1].t!==step||side*(b.o-stop)<=0||side*(b.o-target)>=0)break;if(side===1?b.l<=entry:b.h>=entry){idx=k;filled=true;break;}if(side===1?b.h>=target:b.l<=target)break;}if(!filled)continue;}
const risk=side*(entry-stop);if(risk<unit||side*(target-entry)<=data.cost)continue;let exit=entry,end=idx,reason='boundary';
for(let k=idx+(entryMode==='Breakout'?1:0);k<raw.length&&raw[k].t<to;k++){const b=raw[k];end=k;const fill=k===idx;if(!fill&&side*(b.o-stop)<=0){exit=b.o;reason='stop';break;}if(!fill&&side*(b.o-target)>=0){exit=target;reason='target';break;}if(side===1?b.l<=stop:b.h>=stop){exit=stop;reason='stop';break;}if(!fill&&(side===1?b.h>=target:b.l<=target)){exit=target;reason='target';break;}exit=b.c;if(k-idx>=288){reason='timeout';break;}}
busy=end;const trade={...s,entry,stop,target,risk,r:side*(exit-entry)/risk,reason,buffer,tf,period,entryMode};ts.push(trade);
if(reason==='stop'){rec.stops++;if(end+24<raw.length&&raw[end+24].t<to&&raw[end+24].t-raw[end].t===24*step){rec.complete++;let outcome='neither';const opposite=exit-side*risk;for(let k=end+1;k<=end+24;k++){const b=raw[k];const o=side===1?b.l<=opposite:b.h>=opposite,h=side===1?b.h>=target:b.l<=target;if(o||h){outcome=o?'opposite':'original';break;}}rec[outcome]++;}}
if(buffer===7&&samples.filter(x=>x.tf===tf&&x.period===period&&x.entryMode===entryMode).length<2)samples.push({...trade,chart:raw.slice(Math.max(0,s.i-30),Math.min(raw.length,end+1,idx+60))});
}
rows.push({period,tf,buffer,entry:entryMode,signals:count,annual:ts.length/((to-from)/31557600000),gross:metrics(ts,0).pf,...metrics(ts,data.cost)});recovery.push(rec);
}}
return {rows,recovery,samples};}

function n20(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),step=300000,unit=.0001,rows=[],race=[],signals=[],piv=[],used=new Set();
for(let i=0;i<raw.length;i++){const b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);if(i&&b.t-raw[i-1].t!==step){piv.length=0;used.clear();}if(i<4||b.t-raw[i-4].t!==4*step)continue;const a=raw.slice(i-4,i+1),v=a[2],found=[];for(const side of [1,-1]){const price=side===1?v.h:v.l;if(a.every((x,k)=>k===2||(side===1?x.h<price:x.l>price)))found.push({side,price,i:i-2});}if(found.length===1){const z=found[0],last=piv.at(-1);if(last?.side===z.side){if(z.side*(z.price-last.price)>0)piv[piv.length-1]=z;}else piv.push(z);if(piv.length>8)piv.shift();}if(piv.length<3)continue;const [u,m,z]=piv.slice(-3),side=-u.side,key=z.i+':'+side;if(u.side!==z.side||m.side!==side||used.has(key)||side*(z.price-u.price)<=0||side*(b.c-m.price)<=0||side*(raw[i-1].c-m.price)>0)continue;used.add(key);signals.push({i,side,protected:z.price,entry:b.c});}
function metrics(ts,cost){let eq=1,peak=1,dd=0,g=0,l=0,w=0;for(const t of ts){const r=t.r-cost/t.risk;g+=Math.max(0,r);l+=Math.max(0,-r);w+=r>0;eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:100*(eq-1),dd:100*dd,win:ts.length?100*w/ts.length:0};}
function session(t){const h=new Date(t).getUTCHours();return h<7?'00–07':h<13?'07–13':h<21?'13–21':'21–24';}
for(const [period,from,to] of [['TRAIN',data.start,data.split],['RESEARCH 2',data.split,data.end]])for(const buffer of [7,10,15]){
const failures=[];let busy=-1;
for(const s of signals){if(raw[s.i].t<from||raw[s.i].t>=to||s.i<=busy)continue;const stop=s.protected-s.side*buffer*unit,risk=s.side*(s.entry-stop);if(risk<=0)continue;const target=s.entry+s.side*2*risk;for(let k=s.i+1;k<raw.length&&k<=s.i+288&&raw[k].t<to;k++){const b=raw[k];busy=k;if(b.t-raw[k-1].t!==step)break;const hit=s.side===1?b.l<=stop:b.h>=stop,win=s.side===1?b.h>=target:b.l<=target;if(s.side*(b.o-target)>=0)break;if(hit){if(!win||s.side*(b.o-stop)<=0)failures.push({i:k,side:-s.side,level:stop});break;}if(win)break;}}
for(const distance of [5,10,15,20]){const d=distance*unit,rec={period,buffer,distance,complete:0,opposite:0,original:0,both:0,neither:0,excluded:0};
for(const f of failures){const i=f.i+1;if(i+23>=raw.length||raw[i+23].t>=to||raw[i+23].t-raw[f.i].t!==24*step){rec.excluded++;continue;}rec.complete++;const entry=raw[i].o;let result='neither';for(let k=i;k<i+24;k++){const b=raw[k],up=f.side===1?b.h>=entry+d:b.l<=entry-d,down=f.side===1?b.l<=entry-d:b.h>=entry+d;if(up||down){result=up&&down?'both':up?'opposite':'original';break;}}rec[result]++;}race.push(rec);
for(const entryMode of ['Next open','Retest close'])for(const sess of ['All','00–07','07–13','13–21','21–24']){let occupied=-1;const ts=[];for(const f of failures){if(f.i<=occupied)continue;let i=f.i+1;if(entryMode==='Retest close'){let found=false;for(let k=i;k<=f.i+12&&k+1<raw.length&&raw[k+1].t<to;k++){const b=raw[k];if(b.t-raw[k-1].t!==step)break;if((f.side===1?b.l<=f.level:b.h>=f.level)&&f.side*(b.c-f.level)>0&&f.side*(b.c-b.o)>0){i=k+1;found=true;break;}}if(!found)continue;}if(i>=raw.length||raw[i].t>=to||raw[i].t-raw[i-1].t!==step||sess!=='All'&&session(raw[i].t)!==sess)continue;const entry=raw[i].o,stop=entry-f.side*d,target=entry+f.side*d;let exit=entry,end=i;for(let k=i;k<raw.length&&k<i+24&&raw[k].t<to;k++){const b=raw[k];end=k;if(k>i&&b.t-raw[k-1].t!==step){exit=b.o;break;}if(f.side*(b.o-stop)<=0){exit=b.o;break;}if(f.side*(b.o-target)>=0){exit=target;break;}if(f.side===1?b.l<=stop:b.h>=stop){exit=stop;break;}if(f.side===1?b.h>=target:b.l<=target){exit=target;break;}exit=b.c;}occupied=end;ts.push({risk:d,r:f.side*(exit-entry)/d});}rows.push({period,buffer,distance,entry:entryMode,session:sess,annual:ts.length/((to-from)/31557600000),gross:metrics(ts,0).pf,...metrics(ts,data.cost)});}
}}
return {rows,race};}

function n21(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),step=300000,unit=.0001,rows=[];
for(let i=0;i<raw.length;i++){const b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);}
const cost=data.cost/unit;
for(const n of [1,3,12]){
const tf=n===12?'H1':'M'+5*n,a=[],days=new Map(),stats=new Map();
for(let i=0;i<raw.length;i++){const b=raw[i],day=Math.floor(b.t/86400000);let d=days.get(day);if(!d){d={o:b.o,h:b.h,l:b.l,full:b.t%86400000===0};days.set(day,d);}d.h=Math.max(d.h,b.h);d.l=Math.min(d.l,b.l);if(i<n-1||(b.t+step)%(n*step)||b.t-raw[i-n+1].t!==(n-1)*step)continue;const z=raw.slice(i-n+1,i+1);a.push({t:b.t+step,o:z[0].o,h:Math.max(...z.map(x=>x.h)),l:Math.min(...z.map(x=>x.l)),c:b.c,day});}
function add(key,r,mfe,mae){let s=stats.get(key);if(!s){s={n:0,sum:0,w:0,mfe:0,mae:0};stats.set(key,s);}s.n++;s.sum+=r;s.w+=r>cost;s.mfe+=mfe;s.mae+=mae;}
let atr=0,ema=0,run=0;
for(let i=0;i<a.length;i++){const b=a[i],p=a[i-1],cont=p&&b.t-p.t===n*step;run=cont?run+1:1;const tr=cont?Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c)):b.h-b.l,prior=atr;atr=run===1?tr:atr+(tr-atr)/14;ema=run===1?b.c:ema+(b.c-ema)*2/21;if(run<50||prior<=0||b.t<data.start||b.t>=data.end)continue;
const period=b.t<data.split?'a':'b',limit=period==='a'?data.split:data.end,hr=new Date(b.t).getUTCHours(),session=hr<7?'00–07':hr<13?'07–13':hr<21?'13–21':'21–24',events=[],push=(name,side)=>events.push([name,side]),both=(name,side)=>{push(name+' continuation',side);push(name+' reversion',-side);};
const d=days.get(b.day),prev=days.get(b.day-1),delta=b.c-d.o;if(d.full&&Math.abs(delta)>=2*prior)both('Daily open displacement >=2 ATR',Math.sign(delta));if(Math.abs(b.c-ema)>=2*prior)both('EMA20 displacement >=2 ATR',Math.sign(b.c-ema));if(Math.abs(b.c-b.o)>=1.5*prior)both('Large candle >=1.5 ATR',Math.sign(b.c-b.o));if(prev?.full){if(b.h>prev.h&&b.c<prev.h)push('Previous day high rejection',-1);if(b.l<prev.l&&b.c>prev.l)push('Previous day low rejection',1);if(p.c<=prev.h&&b.c>prev.h)push('Previous day high breakout',1);if(p.c>=prev.l&&b.c<prev.l)push('Previous day low breakout',-1);}
const last=a.slice(i-12,i),hi=Math.max(...last.map(x=>x.h)),lo=Math.min(...last.map(x=>x.l));if(hi-lo<=3*prior){if(b.c>hi)both('Compression breakout',1);if(b.c<lo)both('Compression breakout',-1);}if(b.h-b.l>=2*prior&&b.c!==b.o)both('Range expansion >=2 ATR',Math.sign(b.c-b.o));
let max=-Infinity,min=Infinity;for(let k=1;k<=40&&i+k<a.length;k++){const q=a[i+k];if(q.t>=limit||q.t-b.t!==k*n*step)break;max=Math.max(max,q.h);min=Math.min(min,q.l);if(![5,10,20,40].includes(k))continue;for(const side of [1,-1]){const r=side*(q.c-b.c)/unit,mfe=Math.max(0,side===1?max-b.c:b.c-min)/unit,mae=Math.max(0,side===1?b.c-min:max-b.c)/unit;for(const sess of ['All',session]){const key=[period,side,sess,k].join('|');add('BASE|'+key,r,mfe,mae);for(const [name,s] of events)if(s===side)add(name+'|'+key,r,mfe,mae);}}}
}
const keys=new Set();for(const key of stats.keys()){const [event,period,side,session,h]=key.split('|');if(event!=='BASE')keys.add([event,side,session,h].join('|'));}
function summary(event,period,side,session,h){const suffix=[period,side,session,h].join('|'),s=stats.get(event+'|'+suffix),base=stats.get('BASE|'+suffix);if(!s?.n)return {n:0,net:NaN,excess:NaN,win:NaN,mfe:NaN,mae:NaN};return {n:s.n,net:s.sum/s.n-cost,excess:s.sum/s.n-base.sum/base.n,win:100*s.w/s.n,mfe:s.mfe/s.n,mae:s.mae/s.n};}
for(const key of keys){const [event,side,session,h]=key.split('|'),a=summary(event,'a',side,session,h),b=summary(event,'b',side,session,h),pass=[a,b].every(s=>s.n>=100&&s.net>0&&s.excess>0);rows.push({tf,event,side:side==='1'?'BUY':'SELL',session,h:+h,a,b,pass});}
}
rows.sort((a,b)=>Number(b.pass)-Number(a.pass)||(Math.min(b.a.excess,b.b.excess)||0)-(Math.min(a.a.excess,a.b.excess)||0));return {rows};}

function n22(data){
const raw=data.candles.map(x=>({t:Date.parse(x.timestamp),o:+x.open,h:+x.high,l:+x.low,c:+x.close})),step=300000,unit=.0001,rows=[],coverage=[],signals=[],days=new Map();
for(let i=0;i<raw.length;i++){const b=raw[i];if(!Object.values(b).every(Number.isFinite)||b.h<Math.max(b.o,b.c,b.l)||b.l>Math.min(b.o,b.c)||i&&b.t<=raw[i-1].t)throw Error('Invalid candle '+i);const day=Math.floor(b.t/86400000);let d=days.get(day);if(!d){d={h:b.h,l:b.l,count:0};days.set(day,d);}d.count++;d.h=Math.max(d.h,b.h);d.l=Math.min(d.l,b.l);}
for(const n of [1,3,12]){const a=[];for(let i=n-1;i<raw.length;i++){const b=raw[i];if((b.t+step)%(n*step)||b.t-raw[i-n+1].t!==(n-1)*step)continue;const z=raw.slice(i-n+1,i+1);a.push({i,t:b.t+step,o:z[0].o,h:Math.max(...z.map(x=>x.h)),l:Math.min(...z.map(x=>x.l)),c:b.c,day:Math.floor(b.t/86400000)});}
let run=0,longest=0,runs=0,atr=0,ema=0;for(let i=0;i<a.length;i++){const b=a[i],p=a[i-1],cont=p&&b.t-p.t===n*step;run=cont?run+1:1;longest=Math.max(longest,run);if(run===50)runs++;const tr=cont?Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c)):b.h-b.l,prior=atr;atr=run===1?tr:atr+(tr-atr)/14;ema=run===1?b.c:ema+(b.c-ema)*2/21;if(n===12||run<50||prior<=0)continue;const hour=new Date(b.t).getUTCHours(),session=hour<7?'00–07':hour<13?'07–13':hour<21?'13–21':'21–24';const add=(engine,side,struct,horizon)=>signals.push({engine,side,struct,horizon,session,i:b.i,t:b.t});
const prev=days.get(b.day-1);if(prev?.count===288&&b.l<prev.l&&b.c>prev.l&&(n===1||n===3&&session==='07–13'))add(n===1?'A M5 low rejection':'A M15 low rejection',1,b.l,n===1?40:30);
if(n===3){const delta=b.c-ema;if(Math.abs(delta)>=2*prior&&session==='07–13')add('B M15 EMA reversion',-Math.sign(delta),delta>0?b.h:b.l,120);const last=a.slice(i-12,i),hi=Math.max(...last.map(x=>x.h)),lo=Math.min(...last.map(x=>x.l));if(session==='07–13'&&hi-lo<=3*prior&&b.c>hi)add('C M15 compression fade',-1,b.h,60);}
}coverage.push({tf:n===12?'H1':'M'+5*n,count:a.length,longest,runs});}
signals.sort((a,b)=>a.i-b.i);
function simulate(engine,session,stopMode,exitMode,from,to){let busy=-1,eq=1,peak=1,dd=0,g=0,l=0,gg=0,gl=0,w=0,n=0;for(const s of signals){if(s.engine!==engine||session!=='All'&&s.session!==session||s.t<from||s.t>=to||s.i<=busy)continue;const i=s.i+1;if(i>=raw.length||raw[i].t!==s.t||raw[i].t>=to)continue;const entry=raw[i].o,stop=stopMode==='Structural +2p'?s.struct-s.side*2*unit:entry-s.side*Number(stopMode)*unit,risk=s.side*(entry-stop);if(risk<5*unit||risk>40*unit||risk<=data.cost)continue;const target=exitMode==='Time only'?Infinity:entry+s.side*risk*Number(exitMode);let exit=entry;for(let k=i;k<raw.length&&k<i+s.horizon&&raw[k].t<to;k++){const b=raw[k];busy=k;if(k>i&&b.t-raw[k-1].t!==step){exit=b.o;break;}if(s.side*(b.o-stop)<=0){exit=b.o;break;}if(exitMode!=='Time only'&&s.side*(b.o-target)>=0){exit=target;break;}if(s.side===1?b.l<=stop:b.h>=stop){exit=stop;break;}if(exitMode!=='Time only'&&(s.side===1?b.h>=target:b.l<=target)){exit=target;break;}exit=b.c;}const gross=s.side*(exit-entry)/risk,r=gross-data.cost/risk;n++;w+=r>0;g+=Math.max(0,r);l+=Math.max(0,-r);gg+=Math.max(0,gross);gl+=Math.max(0,-gross);eq*=Math.max(0,1+data.risk*r);peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);}return {n,annual:n/((to-from)/31557600000),gross:gl?gg/gl:gg?Infinity:0,pf:l?g/l:g?Infinity:0,ret:100*(eq-1),dd:100*dd,win:n?100*w/n:0};}
for(const engine of ['A M5 low rejection','A M15 low rejection','B M15 EMA reversion','C M15 compression fade'])for(const session of engine==='A M5 low rejection'?['All','00–07','07–13']:['07–13'])for(const stop of ['10','15','20','Structural +2p'])for(const exit of ['1','1.5','2','3','Time only']){const a=simulate(engine,session,stop,exit,data.start,data.split),b=simulate(engine,session,stop,exit,data.split,data.end);rows.push({engine,session,stop,exit,a,b,pass:[a,b].every(x=>x.annual>=240&&x.pf>=1.5&&x.dd<=8)});}
rows.sort((a,b)=>Number(b.pass)-Number(a.pass)||Math.min(b.a.pf,b.b.pf)-Math.min(a.a.pf,a.b.pf));return {rows,coverage};}
