const STAGE_W = 1800;
const STAGE_H = 1350;
const CHAR_STEP = 0.083;

// ---------------------------------------------------------------------------
// Stage scaling — keeps the exact 1800x1350 composition on any viewport
// ---------------------------------------------------------------------------
const stage = document.getElementById('stage');
function fitStage() {
  const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  stage.style.setProperty('--stage-scale', String(s));
}
fitStage();
window.addEventListener('resize', fitStage);

// ---------------------------------------------------------------------------
// Headline character split + staggered reveal
// ---------------------------------------------------------------------------
document.querySelectorAll('.headline-line').forEach((line) => {
  const text = line.dataset.text || '';
  const start = parseFloat(line.dataset.start || '0');
  line.textContent = '';
  [...text].forEach((ch, i) => {
    const span = document.createElement('span');
    span.className = 'char revealed';
    span.textContent = ch;
    span.style.animationDelay = `${(start + i * CHAR_STEP).toFixed(3)}s`;
    line.appendChild(span);
  });
});

// ---------------------------------------------------------------------------
// Ticker marquee (two identical halves for seamless -50% loop)
// ---------------------------------------------------------------------------
const tickerTrack = document.getElementById('ticker-track');
const items = [
  ['BUSINESSES', '18,732'],
  ['TICKETS RESOLVED', '$3,256,789'],
  ['BOTS RUNNING', '1,247'],
  ['ACTIVE USERS', '18,732'],
];
function buildTickerGroup() {
  const group = document.createElement('div');
  group.className = 'ticker-group';
  items.forEach(([label, value]) => {
    const span = document.createElement('span');
    span.className = 'ticker-item';
    span.innerHTML = `${label} <strong>${value}</strong>`;
    group.appendChild(span);
    const sep = document.createElement('span');
    sep.className = 'ticker-sep';
    sep.textContent = '//';
    group.appendChild(sep);
  });
  return group;
}
tickerTrack.appendChild(buildTickerGroup());
tickerTrack.appendChild(buildTickerGroup());

// ---------------------------------------------------------------------------
// Debug frame seeking (?t=2.5&pause)
// ---------------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const debugTime = params.has('t') ? parseFloat(params.get('t')) : null;
const debugPause = params.has('pause');

// Give the large embedded engine time to decode before headless screenshots
if (debugTime !== null) {
  const blocker = new Image();
  blocker.src = `./delay.png?ms=${params.get('wait') || 2500}`;
  document.body.appendChild(blocker);
}

function syncDebugAnimations() {
  if (debugTime === null || Number.isNaN(debugTime)) return;
  document.getAnimations().forEach((a) => {
    a.pause();
    a.currentTime = debugTime * 1000;
  });
}

requestAnimationFrame(() => {
  document.body.classList.add('play');
  if (debugPause) syncDebugAnimations();
});
