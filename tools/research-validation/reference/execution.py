"""Independent Decimal event/account oracle, implemented from the Phase 7 contract.

No canonical imports, subprocesses, file reads, network, or broker calls. Prices
and money have a decimal representation; indicators may supply float prices.
"""
from decimal import Decimal, ROUND_FLOOR, localcontext
from datetime import datetime,timezone
import math,re,copy
STEP=300000
D=lambda x: Decimal(str(x))

def utc_ms(text):
 if not isinstance(text,str)or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.000)?Z',text):raise ValueError('UTC opening timestamp required')
 t=datetime.fromisoformat(text[:-1]+'+00:00');v=int(t.timestamp()*1000)
 if v%STEP:raise ValueError('M5 alignment required')
 return v

def number(x):
 return isinstance(x,(int,float,Decimal))and not isinstance(x,bool)and math.isfinite(float(x))

def clean(x):
 if isinstance(x,Decimal):return float(x)
 if isinstance(x,dict):return {k:clean(v)for k,v in x.items()}
 if isinstance(x,list):return [clean(v)for v in x]
 return x

def candles_valid(rows):
 result=[];prior=-1
 if not isinstance(rows,list):raise ValueError('Candle list required')
 for raw in rows:
  t=utc_ms(raw['timestamp'])
  if t<=prior:raise ValueError('Duplicate or unordered candle')
  vals=[raw.get(k)for k in ['open','high','low','close']]
  if not all(number(x)and x>0 for x in vals):raise ValueError('Invalid OHLC number')
  o,h,l,c=map(D,vals)
  if h<max(o,l,c)or l>min(o,h,c):raise ValueError('Invalid OHLC ordering')
  result.append({'t':t,'open':o,'high':h,'low':l,'close':c,'timestamp':raw['timestamp']});prior=t
 return result

class Account:
 def __init__(self,request):
  self.c={'initialBalance':10000,'riskFraction':.005,'cost':0,'terminalPolicy':'MARK_OPEN',**request}
  c=self.c
  if not all(number(c.get(k))for k in ['from','to','initialBalance','riskFraction','cost'])or c['to']<=c['from']or c['initialBalance']<=0 or not 0<c['riskFraction']<=.05 or c['cost']<0 or c['terminalPolicy']not in ['MARK_OPEN','LIQUIDATE']:raise ValueError('Invalid account contract')
  for k in ['quantityStep','minQuantity']:
   if k in c and(not number(c[k])or c[k]<=0):raise ValueError('Invalid quantity contract')
  if 'maxDailyLossFraction'in c and not 0<c['maxDailyLossFraction']<=1:raise ValueError('Invalid daily guard')
  self.cash=D(c['initialBalance']);self.marked=self.cash;self.closed_peak=self.cash;self.marked_peak=self.cash;self.closed_dd=D(0);self.marked_dd=D(0);self.closed_dd_pct=D(0);self.marked_dd_pct=D(0)
  self.position=None;self.pending=None;self.last=None;self.last_trade=None;self.day=None;self.day_cash=self.cash;self.day_halted=False;self.halted=False;self.unknown=False;self.finished=False;self.ids=set();self.trades=[];self.equity=[];self.rejected=[];self.events=[]
 def cash_sample(self):
  limit=self.c.get('maxDailyLossFraction')
  if limit and(self.day_cash-self.cash)/self.day_cash>=D(limit)-D('1e-12'):self.day_halted=True
  self.closed_peak=max(self.closed_peak,self.cash);self.closed_dd=max(self.closed_dd,self.closed_peak-self.cash);self.closed_dd_pct=max(self.closed_dd_pct,100*(self.closed_peak-self.cash)/self.closed_peak)
 def equity_sample(self,price,time):
  if self.unknown:return
  p=self.position;self.marked=self.cash+(D(p['side'])*(price-p['entry'])*p['quantity']-p['exitFee']if p else 0);self.marked_peak=max(self.marked_peak,self.marked);self.marked_dd=max(self.marked_dd,self.marked_peak-self.marked);self.marked_dd_pct=max(self.marked_dd_pct,100*(self.marked_peak-self.marked)/self.marked_peak);self.equity.append({'time':time,'closed':self.cash,'marked':self.marked})
 def view(self):return clean(copy.deepcopy({'position':self.position,'pending':self.pending,'halted':self.halted,'entryHalted':self.day_halted,'lastTrade':self.last_trade,'certified':not self.unknown}))
 def gap_kind(self,previous,next_):
  missing=range(previous+STEP,next_,STEP);closures=self.c.get('verifiedClosures',[]);opens=self.c.get('verifiedOpenIntervals',[])
  if all(any(s.get('evidence')and s['from']<=t and t+STEP<=s['to']for s in closures)for t in missing):return 'SCHEDULED_CLOSURE'
  if any(any(s.get('evidence')and s['from']<=t<s['to']for s in opens)for t in missing):return 'UNEXPECTED_MISSING'
  return 'UNVERIFIED_GAP'
 def quarantine(self,time,reason,precision='FIRST_OBSERVED_GAP'):
  if self.position:
   self.last_trade={**self.position,'exitPrice':None,'exitTime':time,'reason':reason,'timePrecision':precision,'grossPnl':None,'netPnl':None,'grossR':None,'netR':None,'r':None};self.trades.append(self.last_trade);self.position=None;self.unknown=True;self.halted=True
  if self.pending:self.rejected.append({'id':self.pending['id'],'time':time,'reason':reason});self.pending=None
 def exit(self,price,time,reason,precision):
  p=self.position;gross=D(p['side'])*(price-p['entry'])*p['quantity'];net=gross-p['entryFee']-p['exitFee'];self.cash+=gross-p['exitFee'];self.cash_sample();self.last_trade={**p,'exitPrice':price,'exitTime':time,'reason':reason,'timePrecision':precision,'grossPnl':gross,'netPnl':net,'grossR':gross/p['initialRiskCash'],'netR':net/p['initialRiskCash'],'r':net/p['initialRiskCash']};self.trades.append(self.last_trade);self.events.append({'type':'EXIT','time':time,'id':p['id'],'reason':reason});self.position=None
  if self.cash<=0:self.halted=True
 def hit(self,b,opening=False):
  p=self.position;s=D(p['side'])
  if s*(b['open']-p['stop'])<=0:return b['open'],b['t'],'OPENING_STOP','EXACT_OPEN'
  if p['target']is not None and s*(b['open']-p['target'])>=0:return p['target'],b['t'],'OPENING_TARGET','EXACT_OPEN'
  if opening:return None
  sl=b['low']<=p['stop']if s==1 else b['high']>=p['stop'];tp=p['target']is not None and(b['high']>=p['target']if s==1 else b['low']<=p['target'])
  if sl or tp:return (p['stop']if sl else p['target']),b['t']+STEP,('AMBIGUOUS_STOP_FIRST'if sl and tp else 'STOP'if sl else 'TARGET'),'M5_CLOSE_OBSERVATION_BOUND'
 def fill(self,b):
  if not self.pending or b['t']<self.pending['availableAt']or b['t']>=self.c['to']:return
  a=self.pending;is_limit=a.get('entryType')=='LIMIT';price=b['open'];uncertain_limit=False
  if is_limit:
   if b['t']>=a['expiresAt']:self.rejected.append({'id':a['id'],'time':b['t'],'reason':'EXPIRED'});self.pending=None;return
  window=a.get('entryUtcWindow')
  if window:
   hour=(b['t']%86400000)/3600000
   if not window['startHour']<=hour<window['endHour']:self.rejected.append({'id':a['id'],'time':b['t'],'reason':'ENTRY_SESSION'});self.pending=None;return
  s=D(a['side'])
  if is_limit and not(s*(price-D(a['limitPrice']))<=0):
   touched=b['low']<=D(a['limitPrice'])if s==1 else b['high']>=D(a['limitPrice'])
   if not touched:return
   price=D(a['limitPrice']);uncertain_limit=True
  stop=price-s*D(a['stopDistance'])if'stopDistance'in a else D(a['stop']);distance=s*(price-stop);target=None if a.get('target','ABSENT')is None else price+s*distance*D(a['rr'])if'rr'in a else D(a['target'])
  if distance<=0 or stop<=0 or target is not None and(s*(target-price)<=0 or target<=0):self.rejected.append({'id':a['id'],'time':b['t'],'reason':'INVALID_FILL_LEVELS'});self.pending=None;return
  if ('minRiskDistance'in a and distance<D(a['minRiskDistance'])-D('1e-12'))or('maxRiskDistance'in a and distance>D(a['maxRiskDistance'])+D('1e-12'))or('minRiskToCost'in a and distance<=D(self.c['cost'])*D(a['minRiskToCost'])):self.rejected.append({'id':a['id'],'time':b['t'],'reason':'RISK_CONSTRAINT'});self.pending=None;return
  quantity=self.cash*D(self.c['riskFraction'])/distance
  if self.c.get('quantityStep'):quantity=(quantity/D(self.c['quantityStep'])).to_integral_value(rounding=ROUND_FLOOR)*D(self.c['quantityStep'])
  if quantity<=0 or quantity<D(self.c.get('minQuantity',0)):self.rejected.append({'id':a['id'],'time':b['t'],'reason':'MIN_QUANTITY'});self.pending=None;return
  fee=quantity*D(self.c['cost'])/2;self.cash-=fee;self.cash_sample();self.position={**a,'entry':price,'entryTime':b['t'],'stop':stop,'target':target,'quantity':quantity,'initialRiskCash':quantity*distance,'risk':distance,'entryFee':fee,'exitFee':fee,'barsHeld':0,'engineRevision':'independent-decimal-reference/1'};self.pending=None;self.events.append({'type':'ENTRY','id':a['id'],'time':b['t'],'price':price})
  if uncertain_limit:self.quarantine(b['t']+STEP,'LIMIT_FILL_SEQUENCE_UNKNOWN')
 def enqueue(self,intents,at):
  seen=set()
  for a in intents:
   if not isinstance(a.get('id'),str)or not a['id']or a['id']in self.ids or a['id']in seen:raise ValueError('Duplicate intent identity')
   if not isinstance(a.get('strategyId'),str)or not a['strategyId']or a.get('availableAt')!=at or a.get('signalTime',at)!=at or a.get('side')not in [1,-1]:raise ValueError('Invalid closed-candle signal')
   distance='stopDistance'in a
   if distance and('stop'in a or not number(a['stopDistance'])or a['stopDistance']<=0)or not distance and(not number(a.get('stop'))or a['stop']<=0):raise ValueError('Invalid stop contract')
   if 'management'in a or 'partialExits'in a:raise ValueError('Unsupported partial management')
   if a.get('target','ABSENT')is None:
    if'rr'in a:raise ValueError('Conflicting time-only target')
   elif'rr'in a:
    if'target'in a or not number(a['rr'])or a['rr']<=0:raise ValueError('Invalid reward contract')
   elif not number(a.get('target'))or a['target']<=0:raise ValueError('Target required')
   if a.get('entryType','MARKET')not in ['MARKET','LIMIT']:raise ValueError('Entry type unsupported')
   if a.get('entryType')=='LIMIT'and(not number(a.get('limitPrice'))or a['limitPrice']<=0 or not number(a.get('expiresAt'))or a['expiresAt']<=at):raise ValueError('Invalid limit contract')
   if'horizonBars'in a and(not isinstance(a['horizonBars'],int)or a['horizonBars']<1):raise ValueError('Invalid timeout')
   seen.add(a['id'])
  for a in intents:
   self.ids.add(a['id']);reason='HALTED'if self.halted else 'DAILY_LOSS_LIMIT'if self.day_halted else 'POSITION_BUSY'if self.position or self.pending else 'OUTSIDE_PERIOD'if not self.c['from']<=at<self.c['to']else None
   if reason:self.rejected.append({'id':a['id'],'time':at,'reason':reason})
   else:self.pending=copy.deepcopy(a);self.events.append({'type':'SIGNAL','id':a['id'],'time':at})
 def advance(self,b,callback):
  if self.finished:raise ValueError('Account already finalized')
  if self.last and b['t']<=self.last['t']:raise ValueError('Nonchronological replay')
  if b['t']+STEP>self.c['to']:return
  if self.last and b['t']-self.last['t']!=STEP:
   kind=self.gap_kind(self.last['t'],b['t']);self.events.append({'type':'GAP','time':b['t'],'classification':kind})
   if kind!='SCHEDULED_CLOSURE':self.quarantine(b['t'],kind)
  self.last=b;day=b['t']//86400000
  if day!=self.day:self.day=day;self.day_cash=self.cash;self.day_halted=False
  if self.position:
   hit=self.hit(b,True)
   if hit:self.exit(*hit)
  if not self.halted and not self.day_halted and not self.position:self.fill(b)
  if self.position:
   self.position['barsHeld']+=1;hit=self.hit(b)
   if hit:self.exit(*hit)
   elif self.position.get('horizonBars')and self.position['barsHeld']>=self.position['horizonBars']:self.exit(b['close'],b['t']+STEP,'TIMEOUT','EXACT_CLOSED_BAR')
  self.equity_sample(b['close'],b['t']+STEP);self.enqueue(callback(clean(b),self.view())or[],b['t']+STEP)
 def coverage_complete(self):
  return bool(self.last and(self.last['t']+STEP>=self.c['to']or self.gap_kind(self.last['t'],self.c['to'])=='SCHEDULED_CLOSURE'))
 def result(self):
  return clean({'certified':not self.unknown and self.coverage_complete(),'coverageComplete':self.coverage_complete(),'halted':self.halted,'entryHalted':self.day_halted,'position':self.position,'pending':self.pending,'trades':self.trades,'rejected':self.rejected,'events':self.events,'equity':self.equity,'metrics':{'closedEquity':None if self.unknown else self.cash,'markedEquity':None if self.unknown else self.marked,'knownPrefixCash':self.cash,'netProfit':None if self.unknown else self.cash-D(self.c['initialBalance']),'closedDrawdown':None if self.unknown else self.closed_dd,'closedDrawdownPct':None if self.unknown else self.closed_dd_pct,'markedDrawdown':None if self.unknown else self.marked_dd,'markedDrawdownPct':None if self.unknown else self.marked_dd_pct}})
 def finish(self):
  if not self.finished and self.position and self.c['terminalPolicy']=='LIQUIDATE':
   if self.coverage_complete():self.exit(self.last['close'],self.last['t']+STEP,'TERMINAL_LIQUIDATION','EXACT_CLOSED_BAR');self.equity_sample(self.last['close'],self.last['t']+STEP)
   else:self.quarantine(self.last['t']+STEP,'UNVERIFIED_ENDING_EXPOSURE','FIRST_UNOBSERVED_ENDING_SLOT')
  self.finished=True;return self.result()

def replay(request,signal_callback=None):
 bars=candles_valid(request['candles']);by={};prior=-1
 for a in request.get('intents',[]):
  if a['availableAt']<prior:raise ValueError('Unordered intents')
  by.setdefault(a['availableAt'],[]).append(a);prior=a['availableAt']
 account=Account(request)
 for b in bars:
  if b['t']+STEP>account.c['to']:break
  at=b['t']+STEP
  account.advance(b,signal_callback if signal_callback else lambda bar,view:by.pop(bar['t']+STEP,[]))
 if signal_callback is None and by:raise ValueError('Intent has no observed closed signal candle')
 return account.finish()
