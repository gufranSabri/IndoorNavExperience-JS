const STYLE = `
.wf-loading, .wf-loading * { box-sizing: border-box; }
.wf-loading {
  --text: var(--sat-text, #eef1f5); --muted: var(--sat-muted, #98a2b3);
  font-family: var(--sat-font, Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif);
  color: var(--text); position: fixed; inset: 0; z-index: 90; display: none; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; padding: 24px; text-align: center;
  background: radial-gradient(120% 90% at 50% 0%, #17191e 0%, #0e0f13 55%, #08090b 100%);
  opacity: 0; transition: opacity .3s ease; -webkit-user-select: none; user-select: none;
}
.wf-loading.is-open { display: flex; }
.wf-loading.is-visible { opacity: 1; }
.wf-loading-logo {
  width: 84px; height: 84px; border-radius: 22px; object-fit: cover; margin-bottom: 22px;
  box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 10px 30px rgba(0,0,0,.5); animation: wf-loading-breathe 2.2s ease-in-out infinite;
}
@keyframes wf-loading-breathe {
  0%, 100% { transform: scale(1); box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 10px 30px rgba(0,0,0,.5), 0 0 0 0 rgba(79,209,165,.0); }
  50% { transform: scale(1.05); box-shadow: 0 0 0 1px rgba(255,255,255,.2), 0 10px 30px rgba(0,0,0,.5), 0 0 34px 6px rgba(79,209,165,.35); }
}
/* A dotted path with a light travelling along it — "finding the way". */
.wf-loading-path { display: flex; gap: 9px; margin-bottom: 20px; }
.wf-loading-path span { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,.18); animation: wf-loading-dot 1.4s ease-in-out infinite; }
.wf-loading-path span:nth-child(2) { animation-delay: .15s; } .wf-loading-path span:nth-child(3) { animation-delay: .3s; }
.wf-loading-path span:nth-child(4) { animation-delay: .45s; } .wf-loading-path span:nth-child(5) { animation-delay: .6s; }
@keyframes wf-loading-dot { 0%, 60%, 100% { background: rgba(255,255,255,.18); transform: none; } 30% { background: #4fd1a5; transform: scale(1.5); } }
.wf-loading-title { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.01em; min-height: 1.3em; transition: opacity .25s ease; }
.wf-loading-title.is-swapping { opacity: 0; }
.wf-loading-sub { margin: 0; font-size: 14px; color: var(--muted); max-width: 320px; }
@media (prefers-reduced-motion: reduce) { .wf-loading-logo, .wf-loading-path span { animation: none; } }
`;

let styleInjected = false;
function ensureStyle() {
  if (styleInjected) return;
  const el = document.createElement('style');
  el.textContent = STYLE;
  document.head.appendChild(el);
  styleInjected = true;
}

const DEFAULT_MESSAGES = ['Preparing your route…', 'Mapping the way…', 'Almost there…'];
const MIN_VISIBLE_MS = 1500; // long enough to read a message, so a fast load doesn't flash

/**
 * Full-screen "getting things ready" screen shown while the map for a trip loads.
 * show({ subtitle, messages }) fades it in and cycles the messages; hide() waits out
 * the minimum display time, then fades it away.
 */
export class LoadingModal {
  constructor(container, { logoUrl = null } = {}) {
    ensureStyle();
    this.root = document.createElement('div');
    this.root.className = 'wf-loading';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.root.innerHTML = `
      ${logoUrl ? `<img class="wf-loading-logo" src="${logoUrl}" alt="" />` : ''}
      <div class="wf-loading-path"><span></span><span></span><span></span><span></span><span></span></div>
      <h2 class="wf-loading-title" data-role="title"></h2>
      <p class="wf-loading-sub" data-role="sub"></p>`;
    container.appendChild(this.root);
    this.titleEl = this.root.querySelector('[data-role="title"]');
    this.subEl = this.root.querySelector('[data-role="sub"]');
    this._timer = null;
    this._shownAt = 0;
  }

  show({ subtitle = '', messages = DEFAULT_MESSAGES } = {}) {
    clearInterval(this._timer);
    clearTimeout(this._hideTimer);
    this.subEl.textContent = subtitle;
    this.titleEl.textContent = messages[0];
    this.root.classList.add('is-open');
    requestAnimationFrame(() => this.root.classList.add('is-visible'));
    this._shownAt = performance.now();
    let i = 0;
    if (messages.length > 1) {
      this._timer = setInterval(() => {
        i = Math.min(i + 1, messages.length - 1); // stop on the last one rather than looping back
        this.titleEl.classList.add('is-swapping');
        setTimeout(() => { this.titleEl.textContent = messages[i]; this.titleEl.classList.remove('is-swapping'); }, 250);
        if (i === messages.length - 1) clearInterval(this._timer);
      }, 1800);
    }
  }

  async hide() {
    const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - this._shownAt));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    clearInterval(this._timer);
    this.root.classList.remove('is-visible');
    this._hideTimer = setTimeout(() => this.root.classList.remove('is-open'), 300);
  }

  dispose() {
    clearInterval(this._timer);
    clearTimeout(this._hideTimer);
    this.root.remove();
  }
}
