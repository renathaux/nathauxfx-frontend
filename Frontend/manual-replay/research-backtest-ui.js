/* Shared research presentation. All numerical calculations are supplied by the core. */
(()=>{
'use strict';const $=id=>document.getElementById(id),registry=window.NathauxResearchStrategies;
const output=document.createElement('section');output.className='panel';output.id='sharedResearchResults';output.hidden=true;$('status').after(output);
const settings=document.createElement('label');settings.id='sharedSettingsLabel';settings.textContent='Fixed strategy settings (JSON; no search or ranking)';const editor=document.createElement('textarea');editor.id='sharedConfiguration';editor.rows=5;editor.cols=65;editor.value='{}';settings.append(editor);$('version').closest('label').after(settings);
const details=document.createElement('p');details.textContent='Shared execution: next M5 open, conservative stop-first ties, explicit round-trip price cost, closed equity and M5-close marked equity drawdown. Source/calendar verification remains incomplete. Legacy modes are uncertified.';$('form').after(details);
for(const row of registry.registry){if(row.status==='SUPPORTED_FIXED'&&!Array.from($('version').options).some(x=>x.value==='shared:'+row.id)){const opt=document.createElement('option');opt.value='shared:'+row.id;opt.textContent=row.id+' — Shared integrity engine, fixed candidate';$('version').prepend(opt);}}
for(const opt of $('version').options)if(!opt.value.startsWith('shared:')&&!opt.textContent.startsWith('Uncertified'))opt.textContent='Uncertified legacy · '+opt.textContent;
function layout(){const shared=$('version').value.startsWith('shared:');settings.hidden=!shared;output.hidden=!shared;}
function defaultSettings(){const id=$('version').value.slice(7);editor.value=JSON.stringify(id==='V1'||id==='V2'?{pivotBars:2}:registry.defaultConfiguration(id),null,2);layout();}
$('version').addEventListener('change',defaultSettings);$('resetSettings').addEventListener('click',()=>queueMicrotask(defaultSettings));queueMicrotask(layout);
function text(tag,value){const e=document.createElement(tag);e.textContent=value;return e;}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('form').addEventListener('submit',async event=>{
 if(!$('version').value.startsWith('shared:'))return;event.preventDefault();event.stopImmediatePropagation();let worker;
 try{
  $('run').disabled=true;output.hidden=false;output.replaceChildren();$('status').textContent='Loading validated archives for shared execution…';
  const from=window.NathauxHistoricalIntegrity.parseUTCDate($('start').value),to=window.NathauxHistoricalIntegrity.parseUTCDate($('end').value),strategyId=$('version').value.slice(7);if(to<=from)throw Error('End must follow start');
  let configuration=JSON.parse(editor.value);if(!configuration||Array.isArray(configuration)||typeof configuration!=='object')throw Error('Fixed strategy settings must be an object');
  if(strategyId==='V1'||strategyId==='V2'){for(const key of Object.keys(configuration))if(key!=='pivotBars')throw Error('Use visible controls for '+key+'; JSON supports pivotBars only for V1/V2');configuration={rr:Number($('rr').value),setupWindow:Number($('window').value),confirmation:$('confirmation').value,structure:$('structure').checked,major:$('major').checked,retest:$('retest').checked,session:$('session').checked,minGap:$('minGap').checked?Number($('gap').value):0,...configuration};}
  const history=await window.ManualReplayApi.loadHistory({symbol:$('symbol').value,timeframe:'5m',start:new Date(from-30*86400000).toISOString(),end:new Date(to).toISOString(),evaluationStart:new Date(from).toISOString(),clampWarmup:true});
  const request={strategyId,symbol:$('symbol').value,candles:history.candles,dataset:history.dataset,config:{from,to,initialBalance:Number($('capital').value),riskFraction:Number($('risk').value)/100,cost:Number($('cost').value),configuration,signalStartIndex:Math.max(0,history.candles.findIndex(b=>Date.parse(b.timestamp)>=from))}};
  worker=new Worker('/manual-replay/indicator-backtest-worker.js?v=43');const result=await new Promise((resolve,reject)=>{worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);worker.onerror=e=>reject(Error(e.message));worker.postMessage({researchRequest:request});});
  window.NathauxLastResearchRun={request,result};output.append(text('h2',strategyId+' · '+result.engineRevision),text('p','Fixed configuration · '+JSON.stringify(result.configuration)));
  const m=result.metrics;for(const [name,value] of Object.entries({Signals:result.signals.length,'Closed trade ledger rows':result.trades.length,'Closed equity':m.closedEquity,'Marked equity':m.markedEquity,'Closed drawdown %':m.closedDrawdownPct,'Marked drawdown % (M5 closes)':m.markedDrawdownPct,'Execution path known':result.certified})){output.append(text('p',name+': '+(value===null?'UNKNOWN':value)));}
  output.append(text('p','Calendar UNVERIFIED unless evidence supplied; missing exposure halts the run with unknown final equity. No profitability certification. Dataset '+history.dataset.revision));
  const button=text('button','Download complete ledger and provenance');button.type='button';button.addEventListener('click',()=>download('nathauxfx-shared-research.json',result));output.append(button);
  const pre=text('pre',JSON.stringify(result.trades.slice(0,30),null,2));output.append(pre);$('status').textContent='Shared research complete · '+result.trades.length+' ledger rows · warm-up '+history.warmup.availableBars+' bars. '+(result.certified?'Known execution path; data certification remains incomplete.':'Final equity UNKNOWN after unverified exposure.');
 }catch(error){$('status').textContent=error.message;}finally{worker?.terminate();$('run').disabled=false;}
},true);
})();
