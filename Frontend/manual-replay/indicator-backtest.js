(() => {
'use strict';
const $=id=>document.getElementById(id);
let ledger=[];
function summarize(trades,capital,risk,cost){let balance=capital,peak=capital,dd=0,net=0,win=0,loss=0,n=0;for(const t of trades){if(t.r===null)continue;const r=t.r-cost/t.risk;n++;net+=r;win+=Math.max(0,r);loss+=Math.max(0,-r);balance*=Math.max(0,1+risk*r);peak=Math.max(peak,balance);dd=Math.max(dd,(peak-balance)/peak*100);}return [n,net.toFixed(2),loss?(win/loss).toFixed(2):win?'∞':'—',((balance/capital-1)*100).toFixed(2)+'%',dd.toFixed(2)+'%'];}
function table(id,rows){const root=$(id);root.replaceChildren();const t=document.createElement('table');for(const [i,row] of rows.entries()){const tr=document.createElement('tr');for(const v of row){const td=document.createElement(i?'td':'th');td.textContent=v;tr.append(td);}t.append(tr);}root.append(t);}
$('symbol').addEventListener('change',()=>{$('gap').value=$('symbol').value==='XAUUSD'?'0.1':'0.0001';});
const defaults={symbol:'EURUSD',start:'2022-01-01',end:'2026-09-01',split:'2025-01-01',rr:'2',capital:'10000',risk:'1',cost:'0.0001',gap:'0.0001',minAnnual:'240',window:'4',confirmation:'engulfing',structure:false,major:false,minGap:false,retest:false,session:false,compare:false};
const key='nfx-lab-settings-v4';
function apply(values){for(const [id,v] of Object.entries(defaults)){const el=$(id),value=values[id]??v;if(el.type==='checkbox')el.checked=value===true;else el.value=String(value);}}
function save(){try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.keys(defaults).map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]))));}catch(e){}}
apply(defaults);try{apply({...defaults,...JSON.parse(localStorage.getItem(key)||'{}')});}catch(e){}
$('form').addEventListener('change',save);$('resetSettings').addEventListener('click',()=>{apply(defaults);save();});
$('symbol').addEventListener('change',()=>{$('cost').value=$('symbol').value==='XAUUSD'?'0.1':'0.0001';save();});
$('form').addEventListener('submit',async e=>{
 e.preventDefault(); const day=e.submitter?.id==='day'; const v6=e.submitter?.id==='v6';$('v6').disabled=true;const v5=e.submitter?.id==='v5';$('v5').disabled=true;$('v5diagnostics').replaceChildren();const v4=e.submitter?.id==='v4';save();$('v4').disabled=true; const optimize=v6||v5||v4||day||e.submitter?.id==='optimize'; $('day').disabled=true; $('optimize').disabled=true; $('optimizer').replaceChildren(); $('run').disabled=true; $('download').disabled=true; $('metrics').replaceChildren(); $('trades').replaceChildren(); ledger=[]; $('breakdown').replaceChildren();$('comparison').replaceChildren();
 let worker;
 try {
 const start=new Date($('start').value+'T00:00:00Z'),end=new Date($('end').value+'T00:00:00Z');
 if(!Number.isFinite(+start)||!Number.isFinite(+end)||start.toISOString().slice(0,10)!==$('start').value||end.toISOString().slice(0,10)!==$('end').value)throw Error('Enter valid dates in YYYY-MM-DD format.');
 if(!(end>start))throw Error('End must be after start.');
 const split=Date.parse($('split').value+'T00:00:00Z'); if(optimize&&(!Number.isFinite(split)||split<=+start||split>=+end))throw Error('Validation date must be inside test period.');
 const gap=Number($('gap').value),cost=Number($('cost').value),filters={structure:$('structure').checked,major:$('major').checked,minGap:$('minGap').checked?gap:0,retest:$('retest').checked,session:$('session').checked,setupWindow:Number($('window').value),confirmation:$('confirmation').value};
 const rr=Number($('rr').value),capital=Number($('capital').value),risk=Number($('risk').value)/100;
 $('status').textContent='Loading historical candles…';
 const history=await window.ManualReplayApi.loadHistory({symbol:$('symbol').value,timeframe:'5m',start:new Date(start.getTime()-30*86400000).toISOString(),end:end.toISOString()});
 const signalStartIndex=history.candles.findIndex(c=>Date.parse(c.timestamp)>=start.getTime());
 if(signalStartIndex<0)throw Error('No candles in test period.');
 $('status').textContent='Calculating '+(history.candles.length-signalStartIndex).toLocaleString()+' candles…';
 worker=new Worker('/manual-replay/indicator-backtest-worker.js?v=7');
 const result=await new Promise((resolve,reject)=>{worker.onmessage=e=>{if(e.data.progress){$('status').textContent='Optimizing '+e.data.progress+' / '+e.data.total;return;}e.data.error?reject(Error(e.data.error)):resolve(e.data);};worker.onerror=e=>reject(Error(e.message));worker.postMessage({candles:history.candles,signalStartIndex,rr,filters,gap,compare:$('compare').checked,optimize,day,v4,v5,v6,minAnnual:Number($('minAnnual').value),split,cost,risk,symbol:$('symbol').value});});
 if(v5||v6){table('v5diagnostics',[['Best training candidate: group','Trades','Gross PF','Net PF','Gross return %','Net return %','Mean SL price distance','Win rate %'],...(result.diagnostics||[]).map(d=>[d.k,d.net.n,d.gross.pf.toFixed(2),d.net.pf.toFixed(2),d.gross.ret.toFixed(2),d.net.ret.toFixed(2),d.avgRisk.toFixed(6),d.winRate.toFixed(1)])]);}if(optimize){const fmt=m=>m?[m.n,m.pf.toFixed(2),m.ret.toFixed(2)+'%',m.dd.toFixed(2)+'%']:['—','—','—','—'];table('optimizer',[['Filters','RR','Gap','Window','Confirmation','Train trades/year','Validation trades/year','Train N','Train PF','Train return','Train DD','Validation N','Validation PF','Validation return','Validation DD'],...result.rows.map(x=>[Object.keys(x.config).filter(k=>!['rr','minGap','setupWindow','confirmation'].includes(k)&&x.config[k]).join(', ')||'None',x.config.rr,x.gap,x.config.setupWindow??x.config.lookback,(v6?x.config.confirmation+' / '+x.config.target+' / flat '+x.config.flat+' / trend '+x.config.trend:x.config.confirmation)??(v5?'Wick '+x.config.wick+' / flat '+x.config.flat+' / cost ratio '+x.config.costRatio:x.config.engine),(x.train.n/result.years).toFixed(1),x.validation?(x.validation.n/result.validationYears).toFixed(1):'—',...fmt(x.train),...fmt(x.validation)])]);$('status').textContent=result.total+' tested; '+result.qualified+' qualified; '+result.finalists+' validated. Ranked by training only.';return;}
 ledger=result.trades;
 const header=['Group','Closed trades','Net R after costs','Net PF','Return','Closed DD'];
 const groups=new Map();for(const t of ledger){const hour=new Date((t.entryTime+300)*1000).getUTCHours();const keys=['All',t.side,'UTC hour '+hour,'M15 '+t.structure,'UTC session '+(hour<7?'00–07':hour<13?'07–13':hour<21?'13–21':'21–24'),'FVG '+(t.fvg.high-t.fvg.low>=gap?'≥ threshold':'below threshold'),'SL '+(t.risk>=gap*5?'≥ 5× threshold':'below 5× threshold')];for(const k of keys){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}}
 table('breakdown',[header,...Array.from(groups,([k,v])=>[k,...summarize(v,capital,risk,cost)])]);
 if(result.variants.length)table('comparison',[header,...result.variants.map(v=>[v.name,...summarize(v.trades,capital,risk,cost)]),['Selected combination',...summarize(ledger,capital,risk,cost)]]);
 let balance=capital,peak=capital,dd=0,conservative=capital;
 for(const t of ledger){if(t.result==='WIN'||t.result==='LOSS'){balance*=1+risk*t.r;peak=Math.max(peak,balance);dd=Math.max(dd,(peak-balance)/peak*100);}if(t.result==='AMBIGUOUS')conservative*=1-risk;else if(t.r!==null)conservative*=1+risk*t.r;}
 const s=result.stats;
 const metrics={'Signals':s.signals,'Wins':s.wins,'Losses':s.losses,'Ambiguous':s.ambiguous,'Open':s.signals-s.resolved-s.ambiguous,'Win rate':s.winRate===null?'—':s.winRate.toFixed(2)+'%','Profit factor':s.losses?s.profitFactor.toFixed(2):s.wins?'∞':'—','Net R':s.netR.toFixed(2),'Final balance':balance.toFixed(2),'Net profit':(balance-capital).toFixed(2),'Closed drawdown':dd.toFixed(2)+'%','Conservative balance':conservative.toFixed(2)};
 for(const [k,v] of Object.entries(metrics)){const el=document.createElement('div');const label=document.createElement('small');label.textContent=k;const val=document.createElement('p');val.textContent=v;el.append(label,val);$('metrics').append(el);}
 for(const t of ledger.slice(0,500)){const row=document.createElement('tr');for(const v of [new Date(t.entryTime*1000).toISOString(),t.side,t.entry,t.sl,t.tp,t.result||'OPEN',t.r??'—']){const td=document.createElement('td');td.textContent=v;row.append(td);}$('trades').append(row);}
 $('download').disabled=!ledger.length;$('status').textContent='Complete. Showing up to 500 trades; CSV contains all '+ledger.length+'.';
 }catch(err){$('status').textContent=err.message;}finally{worker?.terminate();$('run').disabled=false;$('optimize').disabled=false;$('day').disabled=false;$('v4').disabled=false;$('v5').disabled=false;$('v6').disabled=false;}
});
$('download').addEventListener('click',()=>{const csv=['entry_utc,side,entry,sl,tp,result,r',...ledger.map(t=>[new Date(t.entryTime*1000).toISOString(),t.side,t.entry,t.sl,t.tp,t.result||'OPEN',t.r??''].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='nfx-indicator-backtest.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();