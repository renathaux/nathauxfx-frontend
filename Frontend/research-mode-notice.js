/* Display-only operating-mode notice. Never reads credentials or changes settings. */
(function () {
  async function showMode() {
    try {
      const read = window.FlowSignalApi?.nativeFetch || window.fetch.bind(window);
      const response = await read('/api/proxy/health', {cache:'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (data.operating_mode !== 'research-only') return;
      let notice = document.getElementById('researchOnlyNotice');
      if (notice) return;
      notice = document.createElement('aside');
      notice.id = 'researchOnlyNotice'; notice.setAttribute('role','status');
      notice.style.cssText = 'position:sticky;top:0;z-index:2147483000;background:#fff0cd;color:#302100;padding:12px 18px;font:600 14px/1.5 system-ui;border-bottom:2px solid #b97800';
      notice.textContent = 'Research-only: order execution is disabled. The trading dashboard is unavailable in this mode. ';
      const link = document.createElement('a'); link.href = '/research-chart.html';
      link.textContent = 'Open historical research charts'; link.style.color = '#153f8f';
      notice.appendChild(link); document.body.prepend(notice);
    } catch (_) { /* No inferred operating mode if its verification is unavailable. */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showMode, {once:true});
  else showMode();
})();
