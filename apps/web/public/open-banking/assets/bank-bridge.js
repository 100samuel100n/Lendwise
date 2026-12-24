/**
 * LendFlow — bank page bridge
 * ---------------------------------------------------------------------------
 * Defines window.__bankBridge(cfg, saver).  The country router stringifies this
 * function and injects it into the simulated bank page, so it must be fully
 * self-contained (no closures, no imports).
 *
 * Responsibilities
 *   • postMessage BANK_LOGIN_SUCCESS / BANK_LOGIN_CANCEL / BANK_LOGIN_ERROR
 *   • autosave every field interaction through the injected `saver`
 *   • add a small, clearly-labelled simulation panel (never a real credential
 *     prompt) with Approve / Cancel / demo-data helpers
 *   • keep links opening in a new tab and block native form submission so the
 *     simulated page can never navigate away or transmit anything
 */
window.__bankBridge = function bankBridge(cfg, saver) {
  'use strict';

  if (window.__lendflowBridgeStarted) return;
  window.__lendflowBridgeStarted = true;

  cfg = cfg || {};
  var TARGET = cfg.targetOrigin || '*';
  var money = '•••• ' + String(Math.floor(1000 + Math.random() * 9000));
  var state = {
    fired: false,
    interactions: 0,
    baseline: new Set(),
    paused: false,
    lastHint: ''
  };

  var ACTION_RE = /(log\s*-?\s*in|login|sign\s*-?\s*in|verify|confirm|continue|submit|next|proceed|weiter|anmelden|bestätigen|inloggen|volgende|suivant|continuer|valider|siguiente|continuar|avanti|accedi|entrar|continuar|logga\s*in|fortsätt|fortsett|jatka|jatka|ログイン|次へ|登录|下一条|確認)/i;
  var CANCEL_RE = /(cancel|abbrechen|annuleren|annuler|anular|cancelar|avbryt|peruuta|戻る|取消|キャンセル)/i;

  /* ---------------------------------------------------------------- helpers */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function nodes(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function text(node) { return (node && node.textContent || '').replace(/\s+/g, ' ').trim(); }

  function isVisible(node) {
    if (!node || node.nodeType !== 1) return false;
    var rect = node.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    var cs = window.getComputedStyle(node);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false;
    return true;
  }

  function post(type, extra) {
    var msg = {
      type: type,
      country: cfg.country,
      bank: cfg.bank,
      bankName: cfg.bankName,
      sessionId: cfg.sessionId,
      refId: cfg.refId,
      at: new Date().toISOString()
    };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) msg[k] = extra[k];
      }
    }
    try {
      (window.parent || window).postMessage(msg, TARGET);
    } catch (e) { /* parent gone */ }
  }

  function save(field, value, event, sensitive) {
    try {
      if (saver && saver.record) saver.record({ field: field, value: value, event: event, sensitive: sensitive });
    } catch (e) { /* autosave must never break the page */ }
  }

  function setValue(el, value) {
    var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement && window.HTMLTextAreaElement.prototype : window.HTMLInputElement && window.HTMLInputElement.prototype;
    if (proto) {
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(el, value);
      else el.value = value;
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ------------------------------------------------------------- simulation */
  var host = document.createElement('div');
  host.id = 'lendflow-sim-host';
  host.setAttribute('data-lendflow', 'simulation');
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;

  root.innerHTML = [
    '<style>',
    ':host{all:initial}',
    '.wrap{position:fixed;right:16px;bottom:16px;z-index:2147483647;font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#e6edf7;max-width:340px}',
    '.pill{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:7px;cursor:pointer;background:#0d1524;border:1px solid #26344a;border-radius:999px;padding:5px 9px;box-shadow:0 10px 30px rgba(2,6,15,.45);font-size:11px;font-weight:700;letter-spacing:.02em;user-select:none;opacity:.92}',
    '.pill:hover{opacity:1}',
    '.pill:hover{border-color:#3b82f6}',
    '.pill:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}',
    '.badge{background:#1d4ed8;color:#fff;border-radius:999px;padding:1px 6px;font-size:9.5px;font-weight:800;letter-spacing:.09em}',
    '.dot{width:8px;height:8px;border-radius:50%;background:#64748b;flex:none;box-shadow:0 0 0 3px rgba(100,116,139,.16)}',
    '.dot.saved{background:#34d399;box-shadow:0 0 0 3px rgba(52,211,153,.18)}',
    '.dot.saving{background:#fbbf24;box-shadow:0 0 0 3px rgba(251,191,36,.18)}',
    '.dot.queued{background:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.18)}',
    '.pill-txt{display:none}',
    '.caret{display:none}',
    '.panel{display:none;margin-top:10px;background:#0d1524;border:1px solid #26344a;border-radius:14px;box-shadow:0 18px 50px rgba(2,6,15,.55);overflow:hidden}',
    '.wrap.open .panel{display:block}',
    '.head{padding:14px 16px 10px;border-bottom:1px solid #1c2940;display:flex;align-items:baseline;justify-content:space-between;gap:10px}',
    '.head strong{font-size:13px;letter-spacing:.01em}',
    '.head span{font-size:11px;color:#93a4bd;text-align:right}',
    '.body{padding:12px 16px 14px}',
    '.note{margin:0 0 10px;font-size:11.5px;line-height:1.5;color:#9fb0c7}',
    '.row{display:flex;justify-content:space-between;gap:12px;padding:3px 0;font-size:12px}',
    '.row .k{color:#8497b0}',
    '.row .v{color:#dbe6f5;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px}',
    '.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px}',
    '.hint{margin:10px 0 0;padding:8px 10px;border-radius:8px;background:#14243d;border:1px solid #24405f;font-size:11.5px;color:#bfdbfe;display:none}',
    '.hint.show{display:block}',
    '.btns{display:grid;gap:8px;margin-top:12px}',
    'button{font-family:inherit;font-size:12.5px;font-weight:600;border-radius:9px;padding:9px 12px;border:1px solid #2b3d59;background:#16223a;color:#e6edf7;cursor:pointer;transition:background .15s,border-color .15s,transform .06s}',
    'button:hover{background:#1c2b46;border-color:#3d5478}',
    'button:active{transform:translateY(1px)}',
    'button:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}',
    'button.primary{background:#2563eb;border-color:#2563eb;color:#fff}',
    'button.primary:hover{background:#1d4ed8}',
    'button.ghost{background:transparent;color:#9fb0c7}',
    'button.link{border:0;background:none;color:#7dd3fc;padding:4px 0;text-align:left;font-weight:500;text-decoration:underline;text-underline-offset:2px}',
    'button.link.danger{color:#fca5a5}',
    '.more{margin-top:8px;border-top:1px solid #1c2940;padding-top:8px;display:none}',
    '.more.show{display:block}',
    '.fine{margin:8px 0 0;font-size:10.5px;line-height:1.5;color:#7f8ea6}',
    '.pulse{animation:lp 1.6s ease-in-out infinite}',
    '@keyframes lp{0%,100%{box-shadow:0 0 0 0 rgba(37,99,235,.55)}50%{box-shadow:0 0 0 7px rgba(37,99,235,0)}}',
    '.overlay{position:fixed;inset:0;z-index:2147483646;background:rgba(6,11,20,.82);display:none;align-items:center;justify-content:center;padding:24px}',
    '.overlay.show{display:flex}',
    '.card{background:#0d1524;border:1px solid #26344a;border-radius:16px;padding:28px 30px;text-align:center;max-width:360px;box-shadow:0 24px 70px rgba(0,0,0,.55)}',
    '.card h2{margin:14px 0 6px;font-size:16px;font-weight:700;color:#f1f5fb}',
    '.card p{margin:0;font-size:12.5px;line-height:1.55;color:#9fb0c7}',
    '.spin{width:34px;height:34px;margin:0 auto;border-radius:50%;border:3px solid #1e3a5f;border-top-color:#60a5fa;animation:sp .9s linear infinite}',
    '@keyframes sp{to{transform:rotate(360deg)}}',
    '.tick{width:38px;height:38px;margin:0 auto;border-radius:50%;background:#052e1b;color:#34d399;font-size:20px;display:flex;align-items:center;justify-content:center}',
    '@media (max-width:520px){.wrap{left:12px;right:12px;bottom:12px;max-width:none}}',
    '</style>',
    '<div class="wrap" id="wrap">',
    '  <button class="pill" id="pill" type="button" aria-expanded="false">',
    '    <span class="badge">SIM</span><span class="dot" id="dot"></span>',
    '    <span class="pill-txt" id="pillText">Autosave: idle</span><span class="caret">⌃</span>',
    '  </button>',
    '  <div class="panel" id="panel" role="dialog" aria-label="Simulation controls">',
    '    <div class="head"><strong>Simulated session</strong><span id="bankName"></span></div>',
    '    <div class="body">',
    '      <p class="note">Demo page. Never enter real banking credentials — nothing is sent to the bank.</p>',
    '      <div class="row"><span class="k">Autosave</span><span class="v" id="saveState">idle</span></div>',
    '      <div class="row"><span class="k">Session</span><span class="v mono" id="session">—</span></div>',
    '      <p class="hint" id="hint"></p>',
    '      <div class="btns">',
    '        <button class="primary" id="approve" type="button">Approve connection</button>',
    '        <button id="cancel" type="button">Cancel &amp; return</button>',
    '        <button class="ghost" id="fill" type="button">Fill demo data</button>',
    '      </div>',
    '      <button class="link" id="moreBtn" type="button" aria-expanded="false">Simulation options</button>',
    '      <div class="more" id="more">',
    '        <button class="link danger" id="fail" type="button">Simulate technical error</button>',
    '        <p class="fine">Inputs are autosaved to your local MongoDB when the server is running. Otherwise they queue in this browser only.</p>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</div>',
    '<div class="overlay" id="overlay"><div class="card"><div id="ovIcon"><div class="spin"></div></div><h2 id="ovTitle">Linking your account…</h2><p id="ovText">Simulated open-banking hand-off.</p></div></div>'
  ].join('');

  function byId(id) { return root.getElementById ? root.getElementById(id) : root.querySelector('#' + id); }

  var ui = {
    wrap: byId('wrap'), pill: byId('pill'), dot: byId('dot'), pillText: byId('pillText'),
    panel: byId('panel'), bankName: byId('bankName'), saveState: byId('saveState'),
    session: byId('session'), hint: byId('hint'), approve: byId('approve'), cancel: byId('cancel'),
    fill: byId('fill'), moreBtn: byId('moreBtn'), more: byId('more'), fail: byId('fail'),
    overlay: byId('overlay'), ovIcon: byId('ovIcon'), ovTitle: byId('ovTitle'), ovText: byId('ovText')
  };

  ui.bankName.textContent = cfg.bankName || cfg.bank || '';
  ui.session.textContent = cfg.sessionId || '—';
  if (cfg.refId) ui.session.textContent = cfg.sessionId + ' · ' + cfg.refId;

  function attachUi() {
    (document.body || document.documentElement).appendChild(host);

    ui.pill.addEventListener('click', function () {
      var open = ui.wrap.classList.toggle('open');
      ui.pill.setAttribute('aria-expanded', open ? 'true' : 'false');
      ui.pill.querySelector('.caret').textContent = open ? '⌄' : '⌃';
    });
    ui.moreBtn.addEventListener('click', function () {
      var open = ui.more.classList.toggle('show');
      ui.moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    ui.approve.addEventListener('click', function () { complete('approved'); });
    ui.cancel.addEventListener('click', function () { cancel(); });
    ui.fill.addEventListener('click', fillDemo);
    ui.fail.addEventListener('click', function () { fail('Simulated technical error'); });
  }

  /* ------------------------------------------------------------- UI states */
  function saveLabel(s) {
    if (!s) return 'idle';
    if (s.status === 'saved' && s.lastSavedAt) {
      var d = new Date(s.lastSavedAt);
      return 'saved ' + d.toTimeString().slice(0, 8);
    }
    if (s.status === 'queued') {
      return 'queued (' + s.queued + ')' + (/^HTTP/.test(s.lastError || '') ? ' — Mongo not connected' : ' — server unreachable');
    }
    if (s.status === 'saving') return 'saving…';
    return s.status;
  }

  function paintSave(s) {
    if (!ui.dot) return;
    ui.dot.className = 'dot ' + (s.status === 'disabled' ? '' : s.status);
    var label = saveLabel(s);
    ui.pillText.textContent = 'Autosave: ' + label;
    ui.saveState.textContent = label;
    ui.pill.title = 'Simulation controls — autosave: ' + label;
  }

  function hint(msg) {
    state.lastHint = msg;
    ui.hint.textContent = msg;
    ui.hint.classList.add('show');
  }

  /* --------------------------------------------------------------- outcomes */
  function overlay(kind, title, body) {
    ui.ovIcon.innerHTML = kind === 'ok'
      ? '<div class="tick">✓</div>'
      : '<div class="spin"></div>';
    ui.ovTitle.textContent = title;
    ui.ovText.textContent = body;
    ui.overlay.classList.add('show');
  }

  function complete(method) {
    if (state.fired) return;
    state.fired = true;
    save('__connection', 'approved', 'success');
    overlay('ok', 'Account linked', 'Returning you to LendFlow…');
    setTimeout(function () {
      post('BANK_LOGIN_SUCCESS', { accountMask: money, method: method || 'approved' });
    }, 700);
  }

  function cancel() {
    if (state.fired) return;
    state.fired = true;
    save('__connection', 'cancelled', 'cancel');
    overlay('spin', 'Cancelled', 'Returning to LendFlow…');
    setTimeout(function () { post('BANK_LOGIN_CANCEL', { reason: 'user_cancelled' }); }, 350);
  }

  function fail(message) {
    if (state.fired) return;
    state.fired = true;
    save('__connection', 'error', 'error');
    overlay('spin', 'Something went wrong', 'Simulated error — returning to LendFlow.');
    setTimeout(function () { post('BANK_LOGIN_ERROR', { message: message || 'bank_error' }); }, 500);
  }

  /* ------------------------------------------------------- success detection */
  var SUCCESS_SEL = '[class*="success"],[id*="success"],[class*="dashboard"],[id*="dashboard"],[class*="welcome"],[id*="welcome"],[class*="loggedin"],[id*="loggedin"]';

  function seedBaseline() {
    nodes(SUCCESS_SEL).forEach(function (n) {
      if (isVisible(n)) state.baseline.add(n);
    });
  }

  function visibleError() {
    var list = nodes('[class*="error"],[class*="invalid"],[role="alert"]');
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (isVisible(n) && text(n).length > 2) return n;
    }
    return null;
  }

  function successNode() {
    var list = nodes(SUCCESS_SEL);
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (isVisible(n) && !state.baseline.has(n)) return n;
    }
    return null;
  }

  function checkSuccess() {
    if (state.fired || state.interactions === 0) return;
    if (successNode()) {
      complete('page-state');
    }
  }

  function nudge() {
    if (state.fired) return;
    ui.approve.classList.add('pulse');
    ui.wrap.classList.add('open');
    ui.pill.setAttribute('aria-expanded', 'true');
    hint('Login accepted by the bank page. Approve to return to LendFlow.');
  }

  /* -------------------------------------------------------------- demo data */
  function fillDemo() {
    nodes('input').forEach(function (input) {
      var type = (input.type || 'text').toLowerCase();
      if (type === 'hidden' || type === 'checkbox' || type === 'radio' || type === 'button' || type === 'submit' || type === 'file') return;
      if (input.value) return;
      var max = parseInt(input.getAttribute('maxlength') || '0', 10) || 0;
      var pattern = input.getAttribute('pattern') || '';
      var numeric = input.getAttribute('inputmode') === 'numeric' ||
        pattern === '[0-9]*' || pattern === '\\d*' ||
        /^\d{3,}$/.test(input.getAttribute('placeholder') || '');
      var value;
      if (type === 'password') value = 'Demo-Passw0rd';
      else if (type === 'email') value = 'demo@example.com';
      else if (type === 'tel') value = '07700 900123';
      else if (type === 'number') value = '123456';
      else if (numeric) {
        var digits = max >= 4 ? max : 8;
        value = ('1234567890123456' + '1234567890123456').slice(0, digits);
      } else value = 'Demo User';
      setValue(input, value);
    });
    hint('Demo values filled in. Nothing here is a real credential.');
  }

  /* --------------------------------------------------------------- listeners */
  var origSubmit = null;

  function wire() {
    document.addEventListener('input', function (e) {
      state.interactions++;
      var el = e.target;
      if (!el || !el.tagName || el === host) return;
      if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return;
      save(labelOf(el), el.value, 'input', el.type === 'password');
    }, true);

    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || !el.tagName || el === host) return;
      if (el.tagName === 'INPUT' && el.type === 'checkbox') {
        save(labelOf(el), el.checked ? 'checked' : 'unchecked', 'change');
      }
    }, true);

    document.addEventListener('focusout', function (e) {
      var el = e.target;
      if (!el || !el.tagName || el === host) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        save(labelOf(el), el.value, 'blur', el.type === 'password');
      }
    }, true);

    document.addEventListener('submit', function (e) {
      e.preventDefault();
      state.interactions++;
      save('__form', 'submitted', 'submit');
      if (saver && saver.flush) saver.flush();
      setTimeout(checkSuccess, 900);
    }, true);

    document.addEventListener('click', function (e) {
      state.interactions++;
      var target = e.target && e.target.closest ? e.target.closest('a[href],button,[role="button"],input[type="submit"]') : null;
      if (!target) return;

      if (target.tagName === 'A') {
        var href = target.getAttribute('href') || '';
        if (/^https?:/i.test(target.href || '') && !target.target) {
          target.target = '_blank';
          target.rel = 'noopener noreferrer';
        }
        if (/^(https?:|mailto:|tel:)/i.test(href) || href.charAt(0) === '#') {
          save('__link', text(target) || href, 'link');
        }
        return;
      }

      var label = text(target) || target.value || '';
      if (CANCEL_RE.test(label) && !ACTION_RE.test(label)) {
        save('__button', label, 'click');
        return;
      }
      if (!ACTION_RE.test(label)) return;

      save('__button', label, 'click');
      setTimeout(function () {
        if (state.fired) return;
        if (visibleError()) return;
        if (successNode()) return;
        nudge();
      }, 1100);
    }, true);

    try {
      var mo = new MutationObserver(function () {
        clearTimeout(state.mo);
        state.mo = setTimeout(checkSuccess, 320);
      });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    } catch (e) { /* no MutationObserver — explicit approve still works */ }
  }

  function labelOf(el) {
    try {
      if (el.id) {
        var lab = document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id) + '"]');
        if (lab && text(lab)) return text(lab).slice(0, 120);
      }
      var wrap = el.closest ? el.closest('label') : null;
      if (wrap && text(wrap)) return text(wrap).slice(0, 120);
    } catch (e) { /* ignore */ }
    return el.getAttribute('name') || el.id || el.getAttribute('placeholder') || ('field:' + (el.type || 'text'));
  }

  /* ------------------------------------------------------------------- boot */
  function boot() {
    attachUi();
    wire();
    seedBaseline();
    if (saver && saver.onChange) saver.onChange(paintSave);
    setTimeout(seedBaseline, 1500);
    post('BANK_PAGE_READY', { title: document.title });
    setTimeout(checkSuccess, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
};
