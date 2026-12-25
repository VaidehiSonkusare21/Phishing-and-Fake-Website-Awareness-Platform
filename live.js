const post = (url, data) => fetch(url, { method: 'POST', body: JSON.stringify(data) });
window.sendScore = (score, first) => post('/api/score', { score, first }).catch(() => {});
let stream, timer;

const basicUrl = views.url;
views.url = () => {
  basicUrl();
  const input = $('#link'), button = $('#go'), showRules = button.onclick;
  const run = async () => {
    showRules();
    const url = input.value.trim(), out = $('#out');
    if (!checkUrl(url)) return;
    const p = document.createElement('p'); out.append(p);
    try {
      const { status } = await (await post('/api/check', { url })).json();
      p.textContent = { listed: 'Warning: suspected unsafe page. Advisory provided by Google.', unlisted: 'Not on Google’s list right now. New scam sites may be missing.', off: 'Online reputation check is not set up.' }[status] || 'Online check unavailable.';
      if (status === 'listed') p.className = 'bad';
    } catch { p.textContent = 'Online check unavailable.'; }
  };
  button.onclick = run;
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => input.value.trim() && run(), 700); };
};

views.report = () => {
  app.innerHTML = `<h1>Report a scam link</h1><p>Only the domain name is shared. Do not enter personal details.</p>
  <label>Scam link<input id="bad"></label><label>Received by <select id="type"><option>SMS</option><option>Email</option><option>WhatsApp</option><option>Call</option><option>Website</option></select></label>
  <button id="send">Send report</button><p id="msg" role="status"></p>`;
  $('#send').onclick = async () => {
    const r = checkUrl($('#bad').value.trim());
    try {
      const res = r && await post('/api/report', { host: r.host, type: $('#type').value });
      $('#msg').textContent = res?.ok ? 'Report sent.' : 'Enter a valid link.';
    } catch { $('#msg').textContent = 'Could not reach the server. Try again.'; }
  };
};

views.live = () => {
  app.innerHTML = `<h1>Live dashboard</h1><p id="stats">Connecting…</p><h2>Recent community reports (unverified)</h2><ul id="feed"></ul>`;
  stream = new EventSource('/api/live');
  stream.onmessage = e => {
    const d = JSON.parse(e.data), avg = g => g.n ? (g.sum / g.n).toFixed(1) + ' / 8' : 'no data';
    $('#stats').textContent = `Watching now: ${d.online}. First attempts: ${d.first.n}, average ${avg(d.first)}. Repeat attempts: ${d.later.n}, average ${avg(d.later)}.`;
    $('#feed').replaceChildren(...d.reports.map(r => {
      const li = document.createElement('li');
      li.textContent = `${r.host} (${r.type}, ${new Date(r.at).toLocaleString()})`;
      return li;
    }));
  };
};

addEventListener('hashchange', () => { clearTimeout(timer); if (location.hash !== '#live') stream?.close(); });
route();
