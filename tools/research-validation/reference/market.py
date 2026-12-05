"""Separate execution-realism arithmetic. Fixture assumptions are not measured history."""
from decimal import Decimal,ROUND_FLOOR
D=lambda v:Decimal(str(v))
def partial_exit_ledger(entry,quantity,legs,side=1,per_unit_commission=0):
 entry,quantity,fee=D(entry),D(quantity),D(per_unit_commission);remaining=quantity;gross=D(0);commission=quantity*fee;events=[]
 if quantity<=0 or fee<0 or side not in[1,-1]:raise ValueError('Invalid partial contract')
 for size,price in legs:
  size,price=D(size),D(price)
  if size<=0 or size>remaining:raise ValueError('Invalid partial quantity')
  pnl=D(side)*(price-entry)*size;cost=size*fee;gross+=pnl;commission+=cost;remaining-=size;events.append({'quantity':size,'price':price,'grossPnl':pnl,'commission':cost,'remaining':remaining})
 return {'grossPnl':gross,'commission':commission,'netPnl':gross-commission if remaining==0 else None,'remaining':remaining,'legs':events,'fullyClosed':remaining==0}
def contract_size(equity,risk_fraction,stop_distance,units_per_lot,lot_step,conversion=1):
 e,r,d,c,step,fx=map(D,[equity,risk_fraction,stop_distance,units_per_lot,lot_step,conversion])
 if min(e,r,d,c,step,fx)<=0:raise ValueError('Positive contract quantities required')
 lots=(e*r/(d*c*fx)/step).to_integral_value(rounding=ROUND_FLOOR)*step;return {'lots':lots,'units':lots*c,'initialRiskCash':lots*c*d*fx,'budgetCash':e*r}
def quote_trade(side,entry_bid,entry_ask,exit_bid,exit_ask,quantity,slippage=0,commission_per_unit=0):
 eb,ea,xb,xa,q,s,f=map(D,[entry_bid,entry_ask,exit_bid,exit_ask,quantity,slippage,commission_per_unit])
 if side not in[1,-1]or ea<eb or xa<xb or q<=0 or s<0 or f<0:raise ValueError('Invalid observed quote contract')
 entry=(ea+s)if side==1 else(eb-s);exit_=(xb-s)if side==1 else(xa+s);gross=D(side)*(exit_-entry)*q;return {'entry':entry,'exit':exit_,'grossPnl':gross,'commission':2*q*f,'netPnl':gross-2*q*f}
