/**
 * LendFlow — autosave client
 * ---------------------------------------------------------------------------
 * Buffers field-level events (keystroke / blur / submit), posts them to the
 * local Mongo API and queues anything that could not be delivered.
 *
 *   window.__createAutosave(cfg) -> instance     (factory, also injected into
 *                                                 bank pages by the router)
 *   window.Autosave                              (page-level instance)
 *
 * The factory is fully self-contained: the country router serialises it with
 * Function.prototype.toString() and runs it inside the bank page document.
 * Nothing leaves the machine — the endpoint is the local Node server.
 */
(function (global) {
  'use strict';

  function createAutosave(cfg) {
    cfg = cfg || {};
    var autoCfg = cfg.autosave || {};

    var QUEUE_KEY = 'lendflow.autosave.queue.v1';
    var MAX_QUEUE = 300;
    var RETRY_MS = 15000;
    var win = (typeof window !== 'undefined') ? window : global;

    /* ------------------------------------------------------------ helpers */
    function makeId(prefix) {
      return (prefix || 'ses') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }

    function readQueue() {
      try {
        var raw = win.localStorage.getItem(QUEUE_KEY);
        var q = raw ? JSON.parse(raw) : [];
        return Array.isArray(q) ? q : [];
      } catch (e) {
        return [];
      }
    }

    function writeQueue(items) {
      try {
        win.localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-MAX_QUEUE)));
      } catch (e) { /* storage unavailable — best effort only */ }
    }

    function defaultEndpoint() {
      try {
        if (win.location && win.location.protocol === 'file:') return 'http://localhost:5050/api/autosave';
      } catch (e) { /* ignore */ }
      return '/api/autosave';
    }

    function redact(value) {
      var s = String(value == null ? '' : value);
      return s ? new Array(Math.min(s.length, 16) + 1).join('•') : '';
    }

    function fieldName(el) {
      if (!el || !el.tagName) return 'unknown';
      var tag = el.tagName.toLowerCase();
      try {
        if (el.id) {
          var sel = 'label[for="' + (win.CSS && win.CSS.escape ? win.CSS.escape(el.id) : el.id) + '"]';
          var lab = el.ownerDocument.querySelector(sel);
          if (lab && lab.textContent.trim()) return lab.textContent.trim().slice(0, 120);
        }
        var wrap = el.closest ? el.closest('label') : null;
        if (wrap && wrap.textContent.trim()) return wrap.textContent.trim().slice(0, 120);
      } catch (e) { /* ignore */ }
      return (el.getAttribute && (el.getAttribute('name') || el.getAttribute('aria-label') || el.getAttribute('placeholder'))) ||
        el.id || tag + ':' + (el.type || 'field');
    }

    /* -------------------------------------------------------------- state */
    var state = {
      status: 'idle', // idle | saving | saved | queued | disabled
      lastSavedAt: null,
      lastError: null,
      sent: 0,
      queued: readQueue().length,
      endpoint: autoCfg.endpoint || cfg.endpoint || defaultEndpoint(),
      enabled: autoCfg.enabled !== false
    };

    var context = {
      sessionId: cfg.sessionId || makeId('ses'),
      page: cfg.page || 'page',
      country: cfg.country || '',
      bank: cfg.bank || ''
    };

    var listeners = [];
    var pending = [];
    var timer = null;
    var retryTimer = null;
    var inflight = false;

    function snapshot() {
      return {
        status: state.status,
        enabled: state.enabled,
        lastSavedAt: state.lastSavedAt,
        lastError: state.lastError,
        sent: state.sent,
        queued: state.queued,
        endpoint: state.endpoint,
        sessionId: context.sessionId,
        page: context.page,
        country: context.country,
        bank: context.bank
      };
    }

    function emit() {
      var snap = snapshot();
      for (var i = 0; i < listeners.length; i++) {
        try { listeners[i](snap); } catch (e) { /* listener errors must not break autosave */ }
      }
    }

    function setStatus(next) {
      if (state.status !== next) {
        state.status = next;
        emit();
      }
    }

    /* ------------------------------------------------------------ network */
    function payload(items) {
      return {
        sessionId: context.sessionId,
        page: context.page,
        country: context.country,
        bank: context.bank,
        simulated: true,
        url: String(win.location && win.location.href || ''),
        events: items
      };
    }

    function post(body) {
      return win.fetch(state.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
        mode: 'cors'
      }).then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            var e = new Error('HTTP ' + res.status);
            e.status = res.status;
            e.body = data;
            throw e;
          });
        }
        return res.json().catch(function () { return { ok: true }; });
      });
    }

    function schedule(delay) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; flush(); }, delay || 0);
    }

    function retryLater(arm) {
      if (!arm) {
        if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
        return;
      }
      if (retryTimer) return;
      retryTimer = setTimeout(function () {
        retryTimer = null;
        flushQueue();
      }, RETRY_MS);
    }

    function flush() {
      if (!state.enabled || inflight || !pending.length) return;
      var batch = pending.splice(0, pending.length);
      inflight = true;
      setStatus('saving');

      post(payload(batch)).then(function () {
        inflight = false;
        state.sent += batch.length;
        state.lastSavedAt = new Date().toISOString();
        state.lastError = null;
        state.queued = readQueue().length;
        setStatus('saved');
        retryLater(false);
        if (pending.length) schedule(40);
      }).catch(function (err) {
        inflight = false;
        state.lastError = err && err.status ? ('HTTP ' + err.status) : 'offline';
        var q = readQueue();
        for (var i = 0; i < batch.length; i++) {
          var it = batch[i];
          q.push({
            sessionId: context.sessionId,
            page: it.page,
            country: context.country,
            bank: context.bank,
            field: it.field,
            value: it.value,
            event: it.event,
            at: it.at
          });
        }
        writeQueue(q);
        state.queued = q.length;
        setStatus('queued');
        retryLater(true);
      });
    }

    function flushQueue() {
      if (!state.enabled || inflight) return;
      var q = readQueue();
      if (!q.length) return;
      inflight = true;
      setStatus('saving');
      post({ sessionId: q[0].sessionId, page: 'queue', country: q[0].country, bank: q[0].bank, simulated: true, events: q }).then(function () {
        inflight = false;
        writeQueue([]);
        state.queued = 0;
        state.sent += q.length;
        state.lastSavedAt = new Date().toISOString();
        state.lastError = null;
        setStatus('saved');
      }).catch(function (err) {
        inflight = false;
        state.lastError = err && err.status ? ('HTTP ' + err.status) : 'offline';
        setStatus('queued');
        retryLater(true);
      });
    }

    /* -------------------------------------------------------------- record */
    function record(evt) {
      if (!state.enabled) return;
      evt = evt || {};
      var item = {
        field: String(evt.field || 'unknown').slice(0, 160),
        value: evt.sensitive ? redact(evt.value) : String(evt.value == null ? '' : evt.value).slice(0, 4000),
        event: evt.event || 'input',
        page: evt.page || context.page,
        at: new Date().toISOString()
      };
      pending.push(item);
      schedule(evt.event === 'input' ? 400 : 0);
    }

    function handleElement(el, event, immediate) {
      if (!el || !el.tagName) return;
      var tag = el.tagName.toLowerCase();
      if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') return;
      if (el.type === 'button' || el.type === 'submit' || el.type === 'file' || el.type === 'reset') return;

      var value = el.type === 'checkbox' ? (el.checked ? 'checked' : 'unchecked') : el.value;
      record({
        field: fieldName(el),
        value: value,
        event: event,
        sensitive: el.type === 'password'
      });
      if (immediate) flush();
    }

    function bind(root) {
      var scope = root || win.document || null;
      if (!scope || !scope.addEventListener) return api;
      scope.addEventListener('input', function (e) { handleElement(e.target, 'input', false); }, true);
      scope.addEventListener('change', function (e) { handleElement(e.target, 'change', false); }, true);
      scope.addEventListener('focusout', function (e) { handleElement(e.target, 'blur', true); }, true);
      scope.addEventListener('submit', function () {
        record({ field: '__form', value: 'submitted', event: 'submit' });
        flush();
      }, true);
      return api;
    }

    function setContext(patch) {
      if (!patch) return api;
      if (patch.sessionId) context.sessionId = patch.sessionId;
      if (patch.page) context.page = patch.page;
      if (patch.country !== undefined) context.country = patch.country;
      if (patch.bank !== undefined) context.bank = patch.bank;
      emit();
      return api;
    }

    function retry() {
      flushQueue();
      return api;
    }

    var api = {
      record: record,
      flush: flush,
      bind: bind,
      setContext: setContext,
      retry: retry,
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        listeners.push(fn);
        fn(snapshot());
        return function () {
          var i = listeners.indexOf(fn);
          if (i > -1) listeners.splice(i, 1);
        };
      },
      snapshot: snapshot,
      get sessionId() { return context.sessionId; },
      get endpoint() { return state.endpoint; }
    };

    if (typeof win.addEventListener === 'function') {
      win.addEventListener('online', function () { retryLater(false); flushQueue(); });
    }
    if (state.queued) setTimeout(flushQueue, 1200);

    return api;
  }

  global.__createAutosave = createAutosave;
  global.Autosave = createAutosave({ page: 'page' });
})(window);
