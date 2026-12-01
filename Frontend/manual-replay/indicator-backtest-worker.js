self.window=self;
importScripts('/manual-replay/manual-replay-indicator.js?v=5');
self.onmessage=({data})=>{try{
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
 const bars=data.candles.map(c=>({t:Date.parse(c.timestamp),o:+c.open,h:+c.high,l:+c.low,c:+c.close})),start=data.signalStartIndex,split=bars.findIndex(c=>c.t>=data.split);
 if(split<=start||split>=bars.length)throw Error('Invalid split');
 const year=365.25*86400000,years=(bars[split].t-bars[start].t)/year,validationYears=(bars.at(-1).t-bars[split].t)/year,unit=data.symbol==='XAUUSD'?.1:.0001;
 function run(from,to,cfg){
 let active=null, trades=[], fast=0,slow=0,atr=0,sh=null,sl=null,bias=0,brokenHigh=null,brokenLow=null;
 for(let i=Math.max(0,from-300);i<to;i++){
 const b=bars[i],p=bars[i-1];fast=fast?fast+(b.c-fast)*2/21:b.c;slow=slow?slow+(b.c-slow)*2/81:b.c;const tr=Math.max(b.h-b.l,p?Math.abs(b.h-p.c):0,p?Math.abs(b.l-p.c):0);atr=atr?atr+(tr-atr)/14:tr;
 if(i>=4){const q=bars[i-2],neighbors=[bars[i-4],bars[i-3],bars[i-1],b];if(neighbors.every(x=>q.h>x.h))sh=q.h;if(neighbors.every(x=>q.l<x.l))sl=q.l;}
 if(sh!==null&&b.c>sh&&sh!==brokenHigh){bias=1;brokenHigh=sh;}else if(sl!==null&&b.c<sl&&sl!==brokenLow){bias=-1;brokenLow=sl;}
 if(active){const stop=active.side===1?b.l<=active.sl:b.h>=active.sl,target=active.side===1?b.h>=active.tp:b.l<=active.tp;if(stop||target){trades.push({...active,r:stop?-1:active.rr});active=null;}else continue;}
 if(i<from||i<100||!p||!(atr>0))continue;
 const hour=new Date(b.t+300000).getUTCHours();if(hour<7||hour>=21)continue;
 const n=Math.abs(fast-slow)>atr?24:48,hist=bars.slice(i-n,i-1),hi=Math.max(...hist.map(x=>x.h)),lo=Math.min(...hist.map(x=>x.l)),width=hi-lo;
 const regime=Math.abs(fast-slow)<=atr*cfg.flat?'range':'trend';
 if(width<atr*3||b.c>hi||b.c<lo)continue;
 const engulfBuy=p.c<p.o&&b.c>b.o&&b.o<=p.c&&b.c>=p.o,engulfSell=p.c>p.o&&b.c<b.o&&b.o>=p.c&&b.c<=p.o;
 const buy=cfg.confirmation==='engulfing'?engulfBuy:b.c>b.o&&b.c>p.h,sell=cfg.confirmation==='engulfing'?engulfSell:b.c<b.o&&b.c<p.l;
 let side=0;if(regime==='range'){if(buy&&Math.min(b.l,p.l)<=lo+width*.3&&bias!==-1)side=1;else if(sell&&Math.max(b.h,p.h)>=hi-width*.3&&bias!==1)side=-1;}else if(cfg.trend){if(bias===1&&buy&&p.l<=fast&&b.c>fast)side=1;else if(bias===-1&&sell&&p.h>=fast&&b.c<fast)side=-1;}
 if(!side)continue;
 const stop=side===1?Math.min(p.l,b.l)-atr*.15:Math.max(p.h,b.h)+atr*.15,risk=Math.abs(b.c-stop);
 if(risk<Math.max(atr*.5,unit*3)||risk>atr*5)continue;
 let tp=b.c+side*cfg.rr*risk;
 if(cfg.target==='liquidity'){const tips=[];for(let j=i-n;j<i-1;j++){const w=bars[j],tip=side===1?w.h:w.l,body=side===1?Math.max(w.o,w.c):Math.min(w.o,w.c);if(Math.abs(tip-body)<atr*.25||side*(tip-b.c)<cfg.rr*risk)continue;let filled=false;for(let k=j+1;k<=i;k++)if(side===1?bars[k].h>=tip:bars[k].l<=tip){filled=true;break;}if(!filled)tips.push(tip);}if(!tips.length)continue;tp=side===1?Math.min(...tips):Math.max(...tips);}
 if(regime==='range'&&(side===1?tp>hi:tp<lo))continue;
 active={side,sl:stop,tp,risk,rr:Math.abs(tp-b.c)/risk,t:b.t,regime};
 }
 return trades;
 }
 function metric(ts,cost){let e=1,p=1,dd=0,g=0,l=0;for(const t of ts){const r=t.r-cost/t.risk;e*=Math.max(0,1+data.risk*r);p=Math.max(p,e);dd=Math.max(dd,1-e/p);g+=Math.max(0,r);l+=Math.max(0,-r);}return {n:ts.length,pf:l?g/l:g?Infinity:0,ret:(e-1)*100,dd:dd*100};}
 const rows=[],total=48;
 for(const rr of [1.5,2,3])for(const confirmation of ['engulfing','directional'])for(const flat of [1,2])for(const trend of [false,true])for(const target of ['fixed','liquidity']){
 const config={engine:'adaptive',rr,confirmation,flat,trend,target},ts=run(start,split,config),train=metric(ts,data.cost),gross=metric(ts,0);rows.push({config,train,gross,gap:0,score:train.n>=data.minAnnual*years&&train.pf>=1.5&&train.dd<=8?train.pf:-Infinity});self.postMessage({progress:rows.length,total});}
 rows.sort((a,b)=>b.score-a.score||b.train.pf-a.train.pf);const finalists=rows.filter(x=>Number.isFinite(x.score));for(const x of finalists)x.validation=metric(run(split,bars.length,x.config),data.cost);
 const ts=run(start,split,rows[0].config),groups=[['All',ts],['BUY',ts.filter(t=>t.side===1)],['SELL',ts.filter(t=>t.side===-1)],['Range',ts.filter(t=>t.regime==='range')],['Trend',ts.filter(t=>t.regime==='trend')]];
 const diagnostics=[];for(const [name,v] of groups)for(const cost of [0,.5*unit,unit,1.5*unit])diagnostics.push({k:name+' / cost '+(cost/unit)+' units',gross:metric(v,0),net:metric(v,cost),avgRisk:v.length?v.reduce((s,t)=>s+t.risk,0)/v.length:0,winRate:v.length?v.filter(t=>t.r>0).length/v.length*100:0});
 return {rows,years,validationYears,total,qualified:finalists.length,finalists:finalists.length,diagnostics};
}
