/**
 * LendFlow — AggregatorAdapter
 * ---------------------------------------------------------------------------
 * One interface, two implementations:
 *
 *   AggregatorAdapter (abstract)
 *     init(config)  open(request)  onSuccess(fn)  onCancel(fn)  onError(fn)
 *
 *   LocalPopupAdapter  (default)  — hosted-popup iframe + postMessage
 *   AggregatorApiAdapter          — stub for a real provider (TrueLayer, Tink…)
 *
 * Switch implementation with the config flag:
 *
 *   window.LENDING_CONFIG = { adapter: 'local' };   // default
 *   window.LENDING_CONFIG = { adapter: 'aggregator-api', apiBase: '…' };
 */
(function (global) {
  'use strict';

  var DEFAULTS = {
    adapter: 'local',                 // 'local' | 'aggregator-api'
    countriesPath: 'countries/',
    successCloseDelayMs: 1500,        // "Account linked — closing…" dwell time
    sessionTimeoutMs: 6 * 60 * 1000,
    autosaveEndpoint: ''              // '' -> same-origin /api/autosave
  };

  var CONFIG = global.LENDING_CONFIG = Object.assign({}, DEFAULTS, global.LENDING_CONFIG || {});

  /* ------------------------------------------------------------- interface */
  function AggregatorAdapter(config) {
    this.config = Object.assign({}, CONFIG, config || {});
    this.handlers = { success: [], cancel: [], error: [], status: [] };
    this.current = null;
  }

  AggregatorAdapter.prototype.init = function (config) {
    Object.assign(this.config, config || {});
    this.bindUi();
    return this;
  };

  AggregatorAdapter.prototype.bindUi = function () { return this; };

  AggregatorAdapter.prototype.onSuccess = function (fn) { return this._on('success', fn); };
  AggregatorAdapter.prototype.onCancel = function (fn) { return this._on('cancel', fn); };
  AggregatorAdapter.prototype.onError = function (fn) { return this._on('error', fn); };
  AggregatorAdapter.prototype.onStatus = function (fn) { return this._on('status', fn); };

  AggregatorAdapter.prototype._on = function (type, fn) {
    if (typeof fn === 'function') this.handlers[type].push(fn);
    return this;
  };

  AggregatorAdapter.prototype.emit = function (type, payload) {
    var list = this.handlers[type] || [];
    for (var i = 0; i < list.length; i++) {
      try { list[i](payload); } catch (e) { console.error('[LendFlow] handler failed', e); }
    }
    return this;
  };

  AggregatorAdapter.prototype.setStatus = function (state, text) {
    this.emit('status', { state: state, text: text || '', bank: this.current ? this.current.bank : '' });
    return this;
  };

  AggregatorAdapter.prototype.open = function () {
    throw new Error('AggregatorAdapter.open() must be implemented by a concrete adapter');
  };

  AggregatorAdapter.prototype.close = function () {
    this.current = null;
    return this;
  };

  /* --------------------------------------------------------- local popup */
  function LocalPopupAdapter(config) {
    AggregatorAdapter.call(this, config);
    this._boundMessage = this._handleMessage.bind(this);
    this._boundKey = this._handleKey.bind(this);
    this._listening = false;
    this._timer = null;
    this._closing = false;
  }

  LocalPopupAdapter.prototype = Object.create(AggregatorAdapter.prototype);
  LocalPopupAdapter.prototype.constructor = LocalPopupAdapter;

  LocalPopupAdapter.prototype.bindUi = function () {
    var els = this.config.elements || {};
    var self = this;

    if (els.closeBtn && !els.closeBtn.dataset.lfBound) {
      els.closeBtn.dataset.lfBound = '1';
      els.closeBtn.addEventListener('click', function () { self.cancel('closed_by_user'); });
    }
    if (els.cancelBtn && !els.cancelBtn.dataset.lfBound) {
      els.cancelBtn.dataset.lfBound = '1';
      els.cancelBtn.addEventListener('click', function () { self.cancel('closed_by_user'); });
    }
    if (els.backdrop && !els.backdrop.dataset.lfBound) {
      els.backdrop.dataset.lfBound = '1';
      els.backdrop.addEventListener('click', function (e) {
        if (e.target === els.backdrop) self.cancel('closed_by_user');
      });
    }
    if (!this._listening) {
      global.addEventListener('message', this._boundMessage);
      document.addEventListener('keydown', this._boundKey);
      this._listening = true;
    }
    return this;
  };

  LocalPopupAdapter.prototype._handleKey = function (e) {
    if (e.key === 'Escape' && this.current) this.cancel('escape_key');
  };

  LocalPopupAdapter.prototype.open = function (req) {
    var els = this.config.elements || {};
    if (!els.modal || !els.frame) {
      throw new Error('LocalPopupAdapter: config.elements { modal, frame } are required');
    }
    if (this.current) this._teardown();

    req = req || {};
    this._closing = false;
    clearTimeout(this._hideTimer);
    clearTimeout(this._blankTimer);
    this.current = {
      country: req.country,
      bank: req.bank,
      bankName: req.bankName || req.bank,
      sessionId: req.sessionId || ('ses-' + Date.now().toString(36)),
      refId: req.refId || '',
      openedAt: Date.now()
    };

    var origin = '*';
    try {
      if (global.location && /^https?:$/.test(global.location.protocol)) origin = global.location.origin;
    } catch (e) { /* keep '*' */ }

    var q = new URLSearchParams();
    q.set('bank', this.current.bank);
    q.set('session', this.current.sessionId);
    q.set('ref', this.current.refId);
    q.set('origin', origin);
    if (this.config.autosaveEndpoint) q.set('autosave', this.config.autosaveEndpoint);

    var src = (this.config.countriesPath || 'countries/') + this.current.country + '.html?' + q.toString();

    if (els.title) els.title.textContent = this.current.bankName;
    if (els.subtitle) els.subtitle.textContent = 'Bank sign-in · ' + this.current.country;
    if (els.status) { els.status.textContent = 'Opening secure window…'; els.status.dataset.state = 'opening'; }

    els.modal.hidden = false;
    els.modal.removeAttribute('aria-hidden');
    document.body.classList.add('lf-modal-open');
    global.requestAnimationFrame(function () {
      els.modal.classList.add('is-open');
    });

    els.frame.src = src;

    var self = this;
    this._timer = setTimeout(function () {
      self._failWith('timeout', 'The bank session timed out. Please try again.');
    }, this.config.sessionTimeoutMs);

    this.setStatus('opening', 'Opening bank sign-in…');
    return this;
  };

  LocalPopupAdapter.prototype._handleMessage = function (event) {
    var els = this.config.elements || {};
    if (!this.current || !els.frame) return;

    // Only accept messages from the popup frame we opened.
    if (event.source !== els.frame.contentWindow) return;

    var msg = event.data;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
    if (msg.type.indexOf('BANK_') !== 0) return;

    var cur = this.current;
    if (msg.sessionId && cur.sessionId && msg.sessionId !== cur.sessionId) return;
    if (msg.country && cur.country && msg.country !== cur.country) return;
    if (msg.bank && cur.bank && msg.bank !== cur.bank) return;

    if (msg.type === 'BANK_PAGE_READY') {
      if (els.subtitle) els.subtitle.textContent = (msg.bankName || cur.bankName) + ' · bank sign-in';
      if (els.status) { els.status.textContent = 'Waiting for you to finish signing in…'; els.status.dataset.state = 'ready'; }
      this.setStatus('ready', 'Bank window ready');
      return;
    }

    if (msg.type === 'BANK_LOGIN_SUCCESS') {
      if (this._closing) return;
      this._closing = true;
      this.setStatus('linked', '✅ Account linked — Closing…');
      if (els.status) { els.status.textContent = '✅ Account linked — Closing…'; els.status.dataset.state = 'success'; }
      if (els.frame && els.modal) els.modal.classList.add('is-linked');

      var self = this;
      var payload = {
        country: cur.country,
        bank: cur.bank,
        bankName: cur.bankName,
        sessionId: cur.sessionId,
        refId: cur.refId,
        accountMask: msg.accountMask || '•••• ••••',
        method: msg.method || 'simulated',
        raw: msg
      };

      setTimeout(function () {
        self._teardown();
        self.emit('success', payload);
      }, this.config.successCloseDelayMs);
      return;
    }

    if (msg.type === 'BANK_LOGIN_CANCEL') {
      this.cancel(msg.reason || 'bank_cancelled');
      return;
    }

    if (msg.type === 'BANK_LOGIN_ERROR') {
      this._failWith(msg.message || 'bank_error', 'The bank window reported an error.');
    }
  };

  LocalPopupAdapter.prototype.cancel = function (reason) {
    if (!this.current) return this;
    var cur = this.current;
    this._teardown();
    this.emit('cancel', { country: cur.country, bank: cur.bank, bankName: cur.bankName, sessionId: cur.sessionId, refId: cur.refId, reason: reason || 'cancelled' });
    return this;
  };

  LocalPopupAdapter.prototype._failWith = function (code, message) {
    if (!this.current) return this;
    var cur = this.current;
    this._teardown();
    this.emit('error', { code: code, message: message, country: cur.country, bank: cur.bank, bankName: cur.bankName, sessionId: cur.sessionId, refId: cur.refId });
    return this;
  };

  LocalPopupAdapter.prototype._teardown = function () {
    var els = this.config.elements || {};
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }

    var self = this;
    clearTimeout(this._hideTimer);
    clearTimeout(this._blankTimer);

    if (els.modal) {
      els.modal.classList.remove('is-open', 'is-linked');
      var modal = els.modal;
      this._hideTimer = setTimeout(function () {
        if (self.current) return; // a new session reopened the modal meanwhile
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');
      }, 180);
    }
    if (els.frame) {
      var frame = els.frame;
      this._blankTimer = setTimeout(function () {
        if (self.current) return; // do not blank a freshly opened popup
        try { frame.src = 'about:blank'; } catch (e) { /* ignore */ }
      }, 250);
    }
    document.body.classList.remove('lf-modal-open');
    this.current = null;
    this._closing = false;
    this.setStatus('idle', '');
    return this;
  };

  LocalPopupAdapter.prototype.close = function () {
    this._teardown();
    return this;
  };

  /* ------------------------------------------------------ provider stub */
  function AggregatorApiAdapter(config) {
    AggregatorAdapter.call(this, config);
  }
  AggregatorApiAdapter.prototype = Object.create(AggregatorAdapter.prototype);
  AggregatorApiAdapter.prototype.constructor = AggregatorApiAdapter;
  AggregatorApiAdapter.prototype.open = function () {
    throw new Error(
      'The "aggregator-api" adapter is a stub. Set window.LENDING_CONFIG.adapter = "local" ' +
      'or implement AggregatorApiAdapter.open() with your provider (e.g. TrueLayer / Tink).'
    );
  };

  /* ------------------------------------------------------------- factory */
  var registry = { local: LocalPopupAdapter, 'aggregator-api': AggregatorApiAdapter };

  global.LendingAggregator = {
    config: CONFIG,
    Adapter: AggregatorAdapter,
    LocalPopupAdapter: LocalPopupAdapter,
    AggregatorApiAdapter: AggregatorApiAdapter,
    register: function (name, ctor) { registry[name] = ctor; },
    create: function (name) {
      var key = name || CONFIG.adapter || 'local';
      var Ctor = registry[key];
      if (!Ctor) throw new Error('Unknown aggregator adapter "' + key + '"');
      return new Ctor();
    }
  };
})(window);
