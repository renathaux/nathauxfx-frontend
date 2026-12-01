(() => {
'use strict';
const $=id=>document.getElementById(id);
let ledger=[];
$('end').value=new Date().toISOString().slice(0,10);
$('start').value=new Date(Date.now()-365*86400000).toISOString().slice(0,10);
$('form').addEventListener('submit',async e=>{
 e.preventDefault(); $('run').disabled=true; $('download').disabled=true; $('metrics').replaceChildren(); $('trades').replaceChildren(); ledger=[];
 let worker;
 try {
 const start=new Date($('start').value+'T00:00:00Z'),end=new Date($('end').value+'T00:00:00Z');
 if(!(end>start))throw Error('End must be after start.');
 const rr=Number($('rr').value),capital=Number($('capital').value),risk=Number($('risk').value)/100;
 $('status').textContent='Loading historical candles…';
 const history=await window.ManualReplayApi.loadHistory({symbol:$('symbol').value,timeframe:'5m',start:new Date(start.getTime()-30*86400000).toISOString(),end:end.toISOString()});
 const signalStartIndex=history.candles.findIndex(c=>Date.parse(c.timestamp)>=start.getTime());
 if(signalStartIndex<0)throw Error('No candles in test period.');
 $('status').textContent='Calculating '+(history.candles.length-signalStartIndex).toLocaleString()+' candles…';
 worker=new Worker('/manual-replay/indicator-backtest-worker.js?v=1');
 const result=await new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);worker.onerror=e=>reject(Error(e.message));worker.postMessage({candles:history.candles,signalStartIndex,rr});});
 ledger=result.trades;
 let balance=capital,peak=capital,dd=0,conservative=capital;
 for(const t of ledger){if(t.result==='WIN'||t.result==='LOSS'){balance*=1+risk*t.r;peak=Math.max(peak,balance);dd=Math.max(dd,(peak-balance)/peak*100);}if(t.result==='AMBIGUOUS')conservative*=1-risk;else if(t.r!==null)conservative*=1+risk*t.r;}
 const s=result.stats;
 const metrics={'Signals':s.signals,'Wins':s.wins,'Losses':s.losses,'Ambiguous':s.ambiguous,'Open':s.signals-s.resolved-s.ambiguous,'Win rate':s.winRate===null?'—':s.winRate.toFixed(2)+'%','Profit factor':s.losses?s.profitFactor.toFixed(2):s.wins?'∞':'—','Net R':s.netR.toFixed(2),'Final balance':balance.toFixed(2),'Net profit':(balance-capital).toFixed(2),'Closed drawdown':dd.toFixed(2)+'%','Conservative balance':conservative.toFixed(2)};
 for(const [k,v] of Object.entries(metrics)){const el=document.createElement('div');const label=document.createElement('small');label.textContent=k;const val=document.createElement('p');val.textContent=v;el.append(label,val);$('metrics').append(el);}
 for(const t of ledger.slice(0,500)){const row=document.createElement('tr');for(const v of [new Date(t.entryTime*1000).toISOString(),t.side,t.entry,t.sl,t.tp,t.result||'OPEN',t.r??'—']){const td=document.createElement('td');td.textContent=v;row.append(td);}$('trades').append(row);}
 $('download').disabled=!ledger.length;$('status').textContent='Complete. Showing up to 500 trades; CSV contains all '+ledger.length+'.';
 }catch(err){$('status').textContent=err.message;}finally{worker?.terminate();$('run').disabled=false;}
});
$('download').addEventListener('click',()=>{const csv=['entry_utc,side,entry,sl,tp,result,r',...ledger.map(t=>[new Date(t.entryTime*1000).toISOString(),t.side,t.entry,t.sl,t.tp,t.result||'OPEN',t.r??''].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='nfx-indicator-backtest.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();