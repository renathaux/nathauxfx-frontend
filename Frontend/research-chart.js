(function () {
  const status = document.getElementById('status');
  const button = document.getElementById('load');
  const root = document.getElementById('chart');
  let chart, series;
  async function load() {
    button.disabled = true;
    try {
      const healthResponse = await fetch('/api/proxy/health', {cache:'no-store'});
      const health = await healthResponse.json();
      if (!healthResponse.ok || health.operating_mode !== 'research-only' || health.order_execution_available !== false) throw Error('Research-only operating mode could not be verified.');
      const symbol = document.getElementById('symbol').value;
      const timeframe = document.getElementById('timeframe').value;
      const response = await fetch('/api/proxy/chart/candles-history?' + new URLSearchParams({symbol,timeframe,days:'62'}), {cache:'no-store'});
      const data = await response.json();
      if (!response.ok) throw Error(data.detail || 'Historical chart unavailable');
      if (data.operating_mode !== 'research-only' || data.source !== 'ctrader_original_archive' || data.live_data !== false || data.strategy_authority !== false) throw Error('Unexpected chart provenance or operating mode.');
      const candles = data.candles.map(c => ({time:Date.parse(c.timestamp)/1000,open:c.open,high:c.high,low:c.low,close:c.close}));
      if (!candles.length) throw Error('No observed complete candles in this archive window.');
      candles.forEach((c,i) => { if (![c.time,c.open,c.high,c.low,c.close].every(Number.isFinite) || (i && c.time <= candles[i-1].time)) throw Error('Invalid or duplicate archive candle.'); });
      if (!window.LightweightCharts) throw Error('Chart library unavailable.');
      if (!chart) {
        chart = LightweightCharts.createChart(root, {autoSize:true,height:520,layout:{background:{color:'#101827'},textColor:'#e5edf8'},grid:{vertLines:{color:'#243045'},horzLines:{color:'#243045'}},timeScale:{timeVisible:true}});
        series = chart.addCandlestickSeries();
      }
      series.applyOptions({priceFormat:{type:'price',precision:symbol==='EURUSD'?5:3,minMove:symbol==='EURUSD'?.00001:.001}});
      series.setData(candles); chart.timeScale().fitContent();
      status.textContent = `${symbol} ${timeframe} · ${candles.length.toLocaleString()} observed closed candles · ${data.requested_start_utc} to ${data.end_utc} · ${data.certification}. Historical display only; gaps remain visible as time discontinuities.`;
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  }
  button.addEventListener('click', load);
  load();
})();
