(() => {
  'use strict';

  const STATIC_ROOT = '/replay-data';
  const BASE_TIMEFRAME = '5m';
  const SUPPORTED_SYMBOLS = new Set(['EURUSD', 'XAUUSD']);
  const SUPPORTED_TIMEFRAMES = new Set(['5m', '15m', '1h']);
  const FIVE_MINUTES_MS = 5 * 60 * 1000;
  const manifestCache = { value: null };
  const monthCache = new Map();

  function normalizeSymbol(value) {
    return String(value || '').trim().toUpperCase().replace('/', '');
  }

  function normalizeTimeframe(value) {
    return String(value || '').trim().toLowerCase();
  }

  function utcMonthKey(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  function monthKeys(start, end) {
    const keys = [];
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cursor <= last) {
      keys.push(utcMonthKey(cursor));
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return keys;
  }

  async function fetchJson(path, options = {}) {
    const response = await fetch(path, {
      method: 'GET',
      credentials: 'same-origin',
      cache: options.cache || 'force-cache',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const error = new Error(`Replay history file unavailable (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  async function loadManifest() {
    if (manifestCache.value) return manifestCache.value;
    const value = await fetchJson(`${STATIC_ROOT}/manifest.json`, { cache: 'no-cache' });
    if (!value || value.version !== 1 || value.base_timeframe !== BASE_TIMEFRAME || value.source !== 'CTRADER_CLOSED_CANDLES_STATIC_EXPORT') {
      throw new Error('Replay history manifest is invalid.');
    }
    manifestCache.value = value;
    return value;
  }

  async function loadMonth(symbol, month, mutableMonth) {
    const key = `${symbol}:${month}`;
    if (!mutableMonth && monthCache.has(key)) return monthCache.get(key);

    let payload;
    try {
      payload = await fetchJson(
        `${STATIC_ROOT}/${encodeURIComponent(symbol)}/${month}.json`,
        { cache: mutableMonth ? 'no-cache' : 'force-cache' }
      );
    } catch (error) {
      if (error && error.status === 404) {
        throw new Error(`Replay candles for ${symbol} ${month} have not been downloaded yet.`);
      }
      throw error;
    }

    if (
      !payload ||
      normalizeSymbol(payload.symbol) !== symbol ||
      normalizeTimeframe(payload.timeframe) !== BASE_TIMEFRAME ||
      !Array.isArray(payload.candles)
    ) {
      throw new Error(`Replay candle file ${symbol} ${month} is invalid.`);
    }

    if (!mutableMonth) monthCache.set(key, payload);
    return payload;
  }

  // Strict UTC timestamps prevent Date.parse from normalizing invalid calendar dates.
  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return NaN;
    const ms = Date.parse(value);
    return Number.isFinite(ms) && new Date(ms).toISOString() === value.replace(/Z$/, value.includes('.') ? 'Z' : '.000Z') ? ms : NaN;
  }

  function validateMonth(item, symbol, month, manifest) {
    const fail = detail => { throw new Error(`Replay ${symbol} ${month}: ${detail}`); };
    if (item.version !== 1 || item.month !== month) fail('month identity/version mismatch.');
    if (item.source !== manifest.source) fail('source mismatch.');
    const seen = new Set();
    let previous = -Infinity;
    for (const [index, row] of item.candles.entries()) {
      const ms = timestamp(row && row.timestamp);
      if (!Number.isFinite(ms)) fail(`invalid timestamp at row ${index + 1}.`);
      if (seen.has(ms)) fail(`duplicate timestamp ${row.timestamp}.`);
      seen.add(ms);
      if (ms % FIVE_MINUTES_MS) fail(`timestamp off M5 grid at row ${index + 1}.`);
      if (utcMonthKey(new Date(ms)) !== month) fail(`timestamp outside month at row ${index + 1}.`);
      if (ms <= previous) fail(`timestamps out of order at row ${index + 1}.`);
      previous = ms;
      if (![row.open, row.high, row.low, row.close].every(v => typeof v === 'number' && Number.isFinite(v) && v > 0) ||
          row.low > Math.min(row.open, row.close) || row.high < Math.max(row.open, row.close) || row.low > row.high) fail(`invalid OHLC at row ${index + 1}.`);
      if (typeof row.volume !== 'number' || !Number.isFinite(row.volume) || row.volume < 0) fail(`invalid volume at row ${index + 1}.`);
    }
    const metadata = manifest.symbols[symbol][month];
    for (const meta of [item, metadata]) {
      if (!meta || !item.candles.length || meta.count !== item.candles.length ||
          timestamp(meta.first_timestamp) !== timestamp(item.candles[0].timestamp) ||
          timestamp(meta.last_timestamp) !== timestamp(item.candles[item.candles.length - 1].timestamp)) fail('metadata count or boundary mismatch.');
    }
  }

  function canonicalJson(value) {
    if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
    return JSON.stringify(value);
  }

  async function revisionFor(manifest, payloads) {
    const bytes = new TextEncoder().encode(canonicalJson([manifest, payloads]));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return 'sha256:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }

  function aggregateCandles(candles, timeframe, endMs) {
    if (timeframe === BASE_TIMEFRAME) return candles;
    const minutes = timeframe === '15m' ? 15 : timeframe === '1h' ? 60 : 0;
    if (!minutes) throw new Error('Manual replay timeframe is unsupported.');

    const durationMs = minutes * 60 * 1000;
    const required = durationMs / FIVE_MINUTES_MS;
    const source = new Map(candles.map((c) => [Date.parse(c.timestamp), c]));
    const bucketStarts = [...new Set(candles.map((c) => {
      const t = Date.parse(c.timestamp);
      return Math.floor(t / durationMs) * durationMs;
    }))].sort((a, b) => a - b);

    const output = [];
    for (const start of bucketStarts) {
      if (start + durationMs > endMs) continue;
      const rows = [];
      let complete = true;
      for (let index = 0; index < required; index += 1) {
        const row = source.get(start + index * FIVE_MINUTES_MS);
        if (!row) {
          complete = false;
          break;
        }
        rows.push(row);
      }
      if (!complete) continue;
      output.push({
        timestamp: new Date(start).toISOString(),
        open: rows[0].open,
        high: Math.max(...rows.map((row) => row.high)),
        low: Math.min(...rows.map((row) => row.low)),
        close: rows[rows.length - 1].close,
        volume: rows.reduce((sum, row) => sum + (Number(row.volume) || 0), 0),
      });
    }
    return output;
  }

  async function loadHistory(payload) {
    const symbol = normalizeSymbol(payload && payload.symbol);
    const timeframe = normalizeTimeframe(payload && payload.timeframe);
    let start = new Date(payload && (payload.warmupStart || payload.start));
    const requestedStart = new Date(start);
    const evaluationStart = new Date(payload && (payload.evaluationStart || payload.start));
    const end = new Date(payload && payload.end);

    if (!SUPPORTED_SYMBOLS.has(symbol)) throw new Error('Manual replay symbol is unsupported.');
    if (!SUPPORTED_TIMEFRAMES.has(timeframe)) throw new Error('Manual replay timeframe is unsupported.');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || Number.isNaN(evaluationStart.getTime()) || end <= start || evaluationStart < start || evaluationStart >= end) {
      throw new Error('Choose a valid replay start and end.');
    }

    const manifest = await loadManifest();
    const available = manifest.symbols && manifest.symbols[symbol];
    if (!available) throw new Error(`No static replay history is available for ${symbol}.`);

    if (!Array.isArray(available.months) || !available.months.length || new Set(available.months).size !== available.months.length || available.months.some(m => !/^\d{4}-(0[1-9]|1[0-2])$/.test(m))) throw new Error('Replay manifest month metadata is invalid.');
    const firstMonth = [...available.months].sort()[0];
    const inceptionMs = timestamp(available[firstMonth] && available[firstMonth].first_timestamp);
    if (!Number.isFinite(inceptionMs)) throw new Error('Replay archive inception metadata is invalid.');
    if (evaluationStart.getTime() < inceptionMs) throw new Error('Evaluation start precedes archive inception.');
    if (start.getTime() < inceptionMs && payload.clampWarmup === true) start = new Date(inceptionMs);
    const requestedMonths = monthKeys(start, new Date(end.getTime() - 1));
    const availableMonths = new Set((available.months || []).map(String));
    for (const month of requestedMonths) {
      if (!availableMonths.has(month)) {
        throw new Error(`Replay candles for ${symbol} ${month} have not been downloaded yet.`);
      }
    }

    const currentMonth = utcMonthKey(new Date());
    const payloads = await Promise.all(
      requestedMonths.map((month) => loadMonth(symbol, month, month === currentMonth))
    );
    const startMs = start.getTime();
    const endMs = end.getTime();
    payloads.forEach((item, index) => validateMonth(item, symbol, requestedMonths[index], manifest));
    const fiveMinute = payloads.flatMap(item => item.candles).filter(row => {
      const ms = timestamp(row.timestamp);
      return ms >= startMs && ms + FIVE_MINUTES_MS <= endMs;
    }).map(row => ({ ...row, timestamp: new Date(timestamp(row.timestamp)).toISOString() }));
    const candles = aggregateCandles(fiveMinute, timeframe, endMs);
    if (candles.length < 2) throw new Error('Not enough downloaded candles for this replay range.');

    return {
      ok: true,
      mode: 'MANUAL_REPLAY',
      strategy_id: null,
      strategy_required: false,
      live_trading_enabled: false,
      broker_orders_enabled: false,
      symbol,
      timeframe,
      account_scope: 'STATIC_REPLAY_HISTORY',
      source: 'STATIC_JSON',
      start: start.toISOString(),
      end: end.toISOString(),
      candles,
      dataset: {
        revision: await revisionFor(manifest, payloads),
        revisionMethod: 'SHA-256 canonical JSON [manifest, selected monthly payloads]; sorted object keys, array order retained',
        source: manifest.source,
        priceSide: 'unknown',
        months: requestedMonths,
      },
      warmup: {
        requestedStart: requestedStart.toISOString(),
        actualStart: start.toISOString(),
        evaluationStart: evaluationStart.toISOString(),
        archiveInception: new Date(inceptionMs).toISOString(),
        clamped: start.getTime() !== requestedStart.getTime(),
        availableBars: candles.filter(row => Date.parse(row.timestamp) + (timeframe === '1h' ? 3600000 : timeframe === '15m' ? 900000 : FIVE_MINUTES_MS) <= evaluationStart.getTime()).length,
      },
    };
  }

  window.ManualReplayApi = { loadHistory };
})();