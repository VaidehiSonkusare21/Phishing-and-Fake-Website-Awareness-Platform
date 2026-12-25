const app = document.getElementById('app');
const $ = s => app.querySelector(s);

let state = { flags: [], quiz: null, drill: false };
try { state = { ...state, ...JSON.parse(localStorage.getItem('phishguard')) }; } catch (e) {}
const save = () => { try { localStorage.setItem('phishguard', JSON.stringify(state)); } catch (e) {} };

const FLAGS = [
  ['http://samplebank-kyc.verify-user.example/login', 'The real site is samplebank.example. Here the actual domain is verify-user.example, and there is no HTTPS.'],
  ['URGENT: account blocked in 10 minutes!', 'Pressure and threats are meant to stop you from thinking.'],
  ['Dear Costumer, update your KYC', 'Spelling mistakes and generic greetings are warning signs, though good fakes may have none.'],
  ['Enter card number, CVV, PIN and OTP', 'A genuine login never asks for all of these. Never share an OTP or PIN.']
];

// [message, isPhishing, reason]
const QUIZ = [
  ['SMS: Your electricity will be cut tonight. Call 9XXXXXXXXX now.', true, 'Threat, urgency and a personal number.'],
  ['Bank SMS: Rs 500 debited. If not you, call the number on the back of your card.', false, 'It sends you to a number you can check yourself.'],
  ['Email from hr@c0mpany.example: Open salary_revision.pdf.exe', true, 'Lookalike domain and a program disguised as a PDF.'],
  ['UPI request: "Enter your PIN to RECEIVE Rs 2,000 cashback"', true, 'You never need a UPI PIN to receive money.'],
  ['You asked to reset your password a moment ago. An email arrives from the site’s usual address.', false, 'You started it. Still check the link’s domain.'],
  ['WhatsApp: "Hi Mum, new number. Send money urgently."', true, 'Call the old number to verify.'],
  ['QR code sticker pasted over a shop’s payment QR', true, 'Check the payee name before paying.'],
  ['A calendar reminder you created yourself for a bill', false, 'No unknown sender, link or request.']
];

function checkUrl(raw) {
  let u;
  try { u = new URL(raw.includes('://') ? raw : 'https://' + raw); } catch (e) { return null; }
  const h = u.hostname, parts = h.split('.'), found = [];
  const add = (cond, points, text) => cond && found.push([points, text]);
  add(raw.startsWith('http://'), 2, 'No HTTPS: data is not encrypted.');
  add(/^\d+(\.\d+){3}$/.test(h), 3, 'Uses a bare IP address instead of a name.');
  add(u.username, 3, 'Text before @ hides the real destination.');
  add(h.includes('xn--'), 3, 'Contains encoded characters that can imitate other letters.');
  add(parts.length > 4, 2, 'Unusually many subdomains.');
  add((h.match(/-/g) || []).length > 1, 1, 'Several hyphens in the domain.');
  add(/^(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd)$/.test(h), 2, 'Shortened link hides where it goes.');
  add(/login|verify|kyc|secure|update|reward|free/i.test(raw), 1, 'Uses bait words such as verify, KYC or reward.');
  add(/\.(zip|mov|xyz|top|click|tk)$/.test(h), 2, 'Domain ending often seen in abuse.');
  return { host: h, found, score: found.reduce((n, f) => n + f[0], 0) };
}

const views = {
  compare() {
    app.innerHTML = `<h1>Can you spot the fake?</h1>
    <p>Tap every suspicious item on the right. <b id="count"></b></p>
    <div class="grid">
      <div class="browser"><div class="bar good">🔒 https://samplebank.example/login</div>
        <div class="body"><h2>SampleBank</h2><p>Welcome back</p><p>Customer ID and password only</p><p>Help: visit any branch</p></div></div>
      <div class="browser"><div class="bar" id="fakebar"></div><div class="body" id="fake"><h2>SampleBank</h2></div></div>
    </div><p id="why" role="status"></p>`;
    const count = () => $('#count').textContent = `${state.flags.length} of ${FLAGS.length} found`;
    FLAGS.forEach(([text, why], i) => {
      const b = document.createElement('button');
      b.className = 'flag' + (state.flags.includes(i) ? ' found' : '');
      b.textContent = text;
      b.onclick = () => {
        if (!state.flags.includes(i)) state.flags.push(i);
        b.classList.add('found'); $('#why').textContent = why; save(); count();
      };
      $(i ? '#fake' : '#fakebar').append(b);
    });
    count();
  },

  url() {
    app.innerHTML = `<h1>Check a link before you click</h1>
    <label>Paste a link<input id="link" placeholder="http://bank-kyc.verify.example"></label>
    <button id="go">Check link</button><div id="out" role="status"></div>`;
    $('#go').onclick = () => {
      const r = checkUrl($('#link').value.trim()), out = $('#out');
      out.textContent = '';
      const line = (tag, text, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; out.append(e); };
      if (!r || !$('#link').value.trim()) return line('p', 'That is not a valid link. Paste the full address.', 'bad');
      line('h2', r.score >= 4 ? 'High risk' : r.score ? 'Be careful' : 'No warning signs found', r.score ? 'bad' : '');
      line('p', 'Destination: ' + r.host);
      r.found.forEach(f => line('p', '• ' + f[1]));
      line('p', 'This is a rule-based check. It cannot prove that a link is safe.');
    };
  },

  quiz() {
    let i = 0, score = 0;
    const show = () => {
      if (i === QUIZ.length) {
        window.sendScore?.(score, state.quiz === null); state.quiz = Math.max(score, state.quiz || 0); save();
        app.innerHTML = `<h1>You scored ${score} of ${QUIZ.length}</h1><button id="again">Try again</button> <a href="#progress">See progress</a>`;
        $('#again').onclick = views.quiz; return;
      }
      const [msg, bad, why] = QUIZ[i];
      app.innerHTML = `<h1>Phishing or genuine?</h1><p>Question ${i + 1} of ${QUIZ.length}</p>
      <div class="browser"><div class="body">${msg}</div></div>
      <button data-a="1">Phishing</button><button data-a="0">Genuine</button><p id="why" role="status"></p>`;
      app.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const ok = (b.dataset.a === '1') === bad;
        if (ok) score++;
        app.querySelectorAll('[data-a]').forEach(x => x.disabled = true);
        $('#why').textContent = (ok ? 'Correct. ' : 'Not quite. ') + why;
        const n = document.createElement('button');
        n.textContent = 'Next'; n.onclick = () => { i++; show(); };
        app.append(n);
      });
    };
    show();
  },

  drill() {
    app.innerHTML = `<h1>Login drill</h1><p>A message sent you here. What do you do? Do not type real details.</p>
    <div class="browser"><div class="bar">http://samplebank.account-check.example</div>
    <div class="body"><input placeholder="Customer ID (pretend)" autocomplete="off"><input placeholder="OTP (pretend)" autocomplete="off">
    <button id="fall">Log in</button><button id="leave">Close the page</button></div></div><p id="res" role="status"></p>`;
    const end = safe => {
      app.querySelectorAll('input').forEach(x => x.value = '');
      if (safe) { state.drill = true; save(); }
      $('#res').className = safe ? 'good' : 'bad';
      $('#res').textContent = safe ? 'Well done. Open your bank’s app or type its address yourself.' : 'On a real fake page, your details would now be stolen. The domain was account-check.example.';
    };
    $('#fall').onclick = () => end(false);
    $('#leave').onclick = () => end(true);
  },

  help() {
    app.innerHTML = `<h1>Scammed? Act now</h1><ol>
    <li>In India, call <a href="tel:1930">1930</a> for financial cyber fraud.</li>
    <li>Call your bank and block the card, account or UPI.</li>
    <li>Report at <a href="https://cybercrime.gov.in" target="_blank" rel="noopener">cybercrime.gov.in</a>.</li>
    <li>Change your passwords from a clean device and turn on two-step verification.</li>
    <li>Keep screenshots, numbers and transaction IDs.</li></ol>`;
  },

  progress() {
    const done = [state.flags.length === FLAGS.length, state.quiz >= 6, state.drill];
    const names = ['Find all red flags', 'Score 6 or more in the quiz', 'Pass the login drill'];
    app.innerHTML = `<h1>My progress</h1>${names.map((n, i) => `<p>${done[i] ? '✅' : '⬜'} ${n}</p>`).join('')}
    <div id="cert"></div><button id="reset">Reset progress</button>`;
    if (done.every(Boolean)) {
      $('#cert').innerHTML = `<label>Your name<input id="name"></label><h2>Certificate of completion</h2>
      <p><b id="who">________</b> completed PhishGuard awareness training.</p><button id="print">Print certificate</button>`;
      $('#name').oninput = e => $('#who').textContent = e.target.value || '________';
      $('#print').onclick = () => print();
    }
    $('#reset').onclick = () => { state = { flags: [], quiz: null, drill: false }; save(); views.progress(); };
  }
};

const route = () => (views[location.hash.slice(1)] || views.compare)();
addEventListener('hashchange', route);
route();
