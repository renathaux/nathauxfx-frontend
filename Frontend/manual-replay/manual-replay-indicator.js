(() => {
  'use strict';

  const DEFAULTS = Object.freeze({ rr: 2, pivotBars: 2, setupWindow: 4 });
  const toTime = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value > 1e10 ? value / 1000 : value);
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
  };
  const candleOf = (raw) => {
    const candle = {
      time: toTime(raw?.timestamp ?? raw?.time),
      open: Number(raw?.open), high: Number(raw?.high),
      low: Number(raw?.low), close: Number(raw?.close),
    };
    return Object.values(candle).every(Number.isFinite) && candle.high >= candle.low ? candle : null;
  };
  const bodyEngulfs = (previous, current, side) => {
    if (side === 'BUY') return previous.close < previous.open &&
      current.close > current.open && current.open <= previous.close &&
      current.close >= previous.open;
    return previous.close > previous.open &&
      current.close < current.open && current.open >= previous.close &&
      current.close <= previous.open;
  };

  function create(options = {}) {
    const config = { ...DEFAULTS, ...options };
    let m15=[], bucket=[], bias='NEUTRAL', high=null, low=null;
    function structure(c){
      const key=Math.floor(c.time/900)*900;
      if(bucket.length && Math.floor(bucket[0].time/900)*900!==key) bucket=[];
      bucket.push(c);
      if(c.time!==key+600)return;
      if(bucket.length!==3||bucket[0].time!==key||bucket[1].time!==key+300){bucket=[];return;}
      const b={high:Math.max(...bucket.map(x=>x.high)),low:Math.min(...bucket.map(x=>x.low)),close:c.close};bucket=[];
      if(high!==null&&b.close>high)bias='BUY';else if(low!==null&&b.close<low)bias='SELL';
      m15.push(b);if(m15.length>5)m15.shift();if(m15.length===5){const p=m15[2],others=m15.filter((_,i)=>i!==2);if(others.every(x=>p.high>x.high))high=p.high;if(others.every(x=>p.low<x.low))low=p.low;}
    }
    function session(c){const d=new Date((c.time+300)*1000);const hour=d.getUTCHours();return hour>=7&&hour<21;}
    function confirms(setup,previous,candle){
      if(config.confirmation==='retest')return setup.retested && (setup.side==='BUY'?candle.close>setup.fvg.high:candle.close<setup.fvg.low);
      if(config.confirmation==='directional')return setup.side==='BUY'?candle.close>candle.open&&candle.close>previous.high:candle.close<candle.open&&candle.close<previous.low;
      return bodyEngulfs(previous,candle,setup.side);
    }
    function permitted(setup,c){return (!config.structure||bias===setup.side)&&(!config.session||session(c))&&(!config.retest||setup.retested)&&(!config.minGap||setup.fvg.high-setup.fvg.low>=config.minGap);}
    const state = {
      candles: [], markers: [], trades: [], zones: [], setup: null,
      swingHigh: null, swingLow: null, lastSignal: null,
      equityR: 0, peakR: 0, maxDrawdownR: 0, signalStartIndex: 0,
    };

    function reset() {
      state.candles = []; state.markers = []; state.trades = []; state.zones = [];
      state.setup = null; state.swingHigh = null; state.swingLow = null;
      state.lastSignal = null; state.equityR = 0; state.peakR = 0; state.maxDrawdownR = 0;
      state.signalStartIndex = 0;
      m15=[];bucket=[];bias='NEUTRAL';high=null;low=null;
    }

    function marker(candle, position, color, shape, text) {
      state.markers.push({ time: candle.time, position, color, shape, text, size: 1 });
    }

    function updatePivots(index) {
      const right = config.major ? 5 : Math.max(1, Number(config.pivotBars) || 2);
      const pivotIndex = index - right;
      if (pivotIndex < right) return;
      const pivot = state.candles[pivotIndex];
      const left = state.candles.slice(pivotIndex - right, pivotIndex);
      const rightBars = state.candles.slice(pivotIndex + 1, pivotIndex + right + 1);
      if (left.every((bar) => pivot.high > bar.high) && rightBars.every((bar) => pivot.high > bar.high)) {
        state.swingHigh = { price: pivot.high, index: pivotIndex };
      }
      if (left.every((bar) => pivot.low < bar.low) && rightBars.every((bar) => pivot.low < bar.low)) {
        state.swingLow = { price: pivot.low, index: pivotIndex };
      }
    }

    function resolveTrades(candle, index) {
      for (const trade of state.trades.slice(-1)) {
        if (trade.result || index <= trade.entryIndex) continue;
        const stopHit = trade.side === 'BUY' ? candle.low <= trade.sl : candle.high >= trade.sl;
        const targetHit = trade.side === 'BUY' ? candle.high >= trade.tp : candle.low <= trade.tp;
        if (stopHit && targetHit) {
          trade.result = 'AMBIGUOUS';
          trade.exitIndex = index;
          continue;
        }
        if (stopHit || targetHit) {
          trade.result = targetHit ? 'WIN' : 'LOSS';
          trade.exitIndex = index;
          trade.r = targetHit ? trade.rr : -1;
          state.equityR += trade.r;
          state.peakR = Math.max(state.peakR, state.equityR);
          state.maxDrawdownR = Math.max(state.maxDrawdownR, state.peakR - state.equityR);
        }
      }
    }

    function process(raw, allowSignals = true) {
      const candle = candleOf(raw);
      if (!candle) return;
      const index = state.candles.length;
      const previous = state.candles[index - 1];
      state.candles.push(candle);
      structure(candle);
      for (const zone of state.zones) {
        if (zone.endIndex !== null) continue;
        if (zone.side === 'BUY' ? candle.low <= zone.low : candle.high >= zone.high) zone.endIndex = index;
      }
      resolveTrades(candle, index);
      updatePivots(index);
      // Pre-replay candles establish swing structure only; they cannot create test signals or positions.
      if (!allowSignals) return;

      if (state.setup) {
        const setup = state.setup;
        if(setup.fvg && index>setup.fvgIndex && candle.low<=setup.fvg.high && candle.high>=setup.fvg.low)setup.retested=true;
        setup.extreme = setup.side === 'BUY'
          ? Math.min(setup.extreme, candle.low)
          : Math.max(setup.extreme, candle.high);
        if (index - setup.sweepIndex > config.setupWindow) {
          state.setup = null;
        } else if (!setup.fvgIndex && index > setup.sweepIndex && index >= 2) {
          const twoBack = state.candles[index - 2];
          const gapFound = setup.side === 'BUY' ? candle.low > twoBack.high : candle.high < twoBack.low;
          if (gapFound) {
            setup.fvgIndex = index;
            setup.fvg = setup.side === 'BUY'
              ? { low: twoBack.high, high: candle.low }
              : { low: candle.high, high: twoBack.low };
            state.zones.push({ ...setup.fvg, side: setup.side, startIndex: index - 2, confirmedIndex: index, endIndex: null });
          }
        } else if (setup.fvgIndex != null && index > setup.fvgIndex && previous &&
          index - setup.fvgIndex <= config.setupWindow && confirms(setup,previous,candle)) {
          const entry = candle.close;
          const stop = setup.side === 'BUY' ? setup.extreme : setup.extreme;
          const risk = Math.abs(entry - stop);
          if (risk > 0 && permitted(setup,candle)) {
            const rr = Math.max(0.5, Number(config.rr) || DEFAULTS.rr);
            const target = setup.side === 'BUY' ? entry + risk * rr : entry - risk * rr;
            const trade = {
              id: state.trades.length + 1, side: setup.side, entry, sl: stop, tp: target,
              rr, risk, entryIndex: index, entryTime: candle.time, result: null, r: null,
              sweepPrice: setup.sweepPrice, fvg: setup.fvg, structure: bias,
            };
            state.trades.push(trade);
            marker(candle, setup.side === 'BUY' ? 'belowBar' : 'aboveBar',
              setup.side === 'BUY' ? '#18b994' : '#ef5350',
              setup.side === 'BUY' ? 'arrowUp' : 'arrowDown',
              setup.side === 'BUY' ? 'BUY' : 'SELL');
            state.lastSignal = trade;
          }
          state.setup = null;
        }
      }

      const hasOpenTrade = Boolean(state.trades.length && !state.trades[state.trades.length - 1].result);
      if (!state.setup && !hasOpenTrade && previous) {
        const low = state.swingLow;
        const high = state.swingHigh;
        if (low && index > low.index && candle.low < low.price && candle.close > low.price) {
          state.setup = { side: 'BUY', sweepIndex: index, sweepPrice: low.price, extreme: candle.low, fvgIndex: null };
          marker(candle, 'belowBar', '#d6a84b', 'circle', 'SWEEP');
        } else if (high && index > high.index && candle.high > high.price && candle.close < high.price) {
          state.setup = { side: 'SELL', sweepIndex: index, sweepPrice: high.price, extreme: candle.high, fvgIndex: null };
          marker(candle, 'aboveBar', '#d6a84b', 'circle', 'SWEEP');
        }
      }
    }

    function sync(rawCandles, { signalStartIndex = 0 } = {}) {
      const input = Array.isArray(rawCandles) ? rawCandles : [];
      const first = input.length ? candleOf(input[0]) : null;
      const previousFirst = state.candles[0];
      const replayChanged = Boolean(first && previousFirst && (
        first.time !== previousFirst.time || first.open !== previousFirst.open ||
        first.high !== previousFirst.high || first.low !== previousFirst.low ||
        first.close !== previousFirst.close
      ));
      const startIndex = Math.max(0, Math.floor(Number(signalStartIndex) || 0));
      const activationChanged = startIndex !== state.signalStartIndex;
      if (input.length < state.candles.length || replayChanged || activationChanged) {
        reset();
        state.signalStartIndex = startIndex;
      }
      // Manual Replay only appends revealed bars during forward playback.
      // Avoid rescanning the entire historical prefix on every animation tick.
      for (let i = state.candles.length; i < input.length; i += 1) {
        process(input[i], i >= state.signalStartIndex);
      }
      return snapshot();
    }

    function snapshot() {
      const resolved = state.trades.filter((trade) => trade.result === 'WIN' || trade.result === 'LOSS');
      const wins = resolved.filter((trade) => trade.result === 'WIN');
      const losses = resolved.filter((trade) => trade.result === 'LOSS');
      const grossWinR = wins.reduce((sum, trade) => sum + trade.rr, 0);
      const grossLossR = losses.length;
      const activeTrade = [...state.trades].reverse().find((trade) => !trade.result) || null;
      return {
        trades: state.trades.map(trade => ({ ...trade })),
        markers: state.markers.slice(),
        zones: state.zones.map(zone => ({ ...zone })),
        activeTrade: activeTrade ? { ...activeTrade } : null,
        setup: state.setup ? { ...state.setup } : null,
        lastSignal: state.lastSignal ? { ...state.lastSignal } : null,
        fvg: state.setup?.fvg || state.lastSignal?.fvg || null,
        stats: {
          signals: state.trades.length,
          resolved: resolved.length,
          wins: wins.length,
          losses: losses.length,
          ambiguous: state.trades.filter((trade) => trade.result === 'AMBIGUOUS').length,
          winRate: resolved.length ? wins.length / resolved.length * 100 : null,
          profitFactor: grossLossR ? grossWinR / grossLossR : null,
          netR: state.equityR,
          maxDrawdownR: state.maxDrawdownR,
        },
        processedCandles: state.candles.length,
      };
    }

    return { sync, reset, snapshot };
  }

  window.NathauxReplayIndicator = { create, defaults: DEFAULTS };
})();
