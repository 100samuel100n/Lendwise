/**
 * LendFlow — country bank hub router
 * ---------------------------------------------------------------------------
 * Bank pages are loaded live from banks-src/<country-dir>/<file> (see
 * assets/manifest.js for the per-country bank list and file names) rather
 * than from a pre-baked copy, so a source edit under banks-src/ is reflected
 * immediately with no separate build step.
 *
 *   ?bank=<id>  -> fetches that bank's simulated login page from banks-src
 *                  and writes it into the document (full document swap, so
 *                  the page keeps its own <head>, CSS and inline scripts),
 *                  then injects the bridge + autosave scripts.
 *   (no param)  -> renders a bank picker for the country.
 */
(function () {
  'use strict';

  var body = document.body;
  var country = body.getAttribute('data-country') || '';
  var countryName = body.getAttribute('data-country-name') || country;
  var manifest = window.LENDING_MANIFEST || { countries: [] };
  var countryEntry = null;
  for (var i = 0; i < manifest.countries.length; i++) {
    if (manifest.countries[i].id === country) { countryEntry = manifest.countries[i]; break; }
  }
  var dir = countryEntry ? countryEntry.dir : '';
  var banks = {};
  if (countryEntry) {
    for (var j = 0; j < countryEntry.banks.length; j++) {
      banks[countryEntry.banks[j].id] = countryEntry.banks[j];
    }
  }
  var params = new URLSearchParams(window.location.search);
  var booted = false;

  function param(name, fallback) {
    var v = params.get(name);
    return v == null || v === '' ? (fallback || '') : v;
  }

  function bankIds() {
    return Object.keys(banks).sort(function (a, b) {
      return String(banks[a].name).localeCompare(String(banks[b].name), 'en');
    });
  }

  function hrefFor(bankId) {
    var q = new URLSearchParams(params.toString());
    q.set('bank', bankId);
    return '?' + q.toString();
  }

  /* -------------------------------------------------------- source lookup */
  // banks-src/ sits next to countries/, one level up from this country page.
  function sourceUrlFor(bank) {
    return '../banks-src/' + encodeURIComponent(dir) + '/' + encodeURIComponent(bank.file);
  }

  /* ----------------------------------------------------------------- picker */
  function renderPicker(unknownId) {
    var hub = document.getElementById('hub');
    var grid = document.getElementById('hubGrid');
    if (!hub || !grid) return;

    hub.hidden = false;
    var ids = bankIds();

    if (unknownId) {
      var warn = document.createElement('p');
      warn.className = 'hub-warn';
      warn.textContent = 'Unknown bank “' + unknownId + '” for ' + countryName + '. Pick one below.';
      hub.querySelector('.hub-head').appendChild(warn);
    }

    if (!ids.length) {
      var empty = document.createElement('p');
      empty.className = 'hub-warn';
      empty.textContent = 'No bank pages have been built for this country yet.';
      hub.appendChild(empty);
      return;
    }

    if (ids.length > 6) {
      var searchWrap = document.createElement('div');
      searchWrap.className = 'hub-search';
      var search = document.createElement('input');
      search.type = 'search';
      search.placeholder = 'Search ' + ids.length + ' banks…';
      search.setAttribute('aria-label', 'Search banks');
      searchWrap.appendChild(search);
      hub.insertBefore(searchWrap, grid);

      search.addEventListener('input', function () {
        var q = search.value.trim().toLowerCase();
        Array.prototype.forEach.call(grid.children, function (li) {
          var name = li.getAttribute('data-name') || '';
          li.hidden = q !== '' && name.indexOf(q) === -1;
        });
      });
    }

    ids.forEach(function (id) {
      var page = banks[id];
      var li = document.createElement('li');
      li.setAttribute('data-name', String(page.name).toLowerCase());

      var a = document.createElement('a');
      a.className = 'bank-card';
      a.href = hrefFor(id);

      var dot = document.createElement('span');
      dot.className = 'bank-dot';
      dot.style.background = page.color || '#64748b';
      dot.setAttribute('aria-hidden', 'true');

      var meta = document.createElement('span');
      meta.className = 'bank-meta';

      var name = document.createElement('span');
      name.className = 'bank-name';
      name.textContent = page.name;

      var sub = document.createElement('span');
      sub.className = 'bank-sub';
      sub.textContent = (page.title || 'Simulated online banking');

      meta.appendChild(name);
      meta.appendChild(sub);

      var go = document.createElement('span');
      go.className = 'bank-go';
      go.textContent = 'Sign in →';

      a.appendChild(dot);
      a.appendChild(meta);
      a.appendChild(go);
      li.appendChild(a);
      grid.appendChild(li);
    });

    document.title = countryName + ' — choose a bank · LendFlow';
  }

  /* ------------------------------------------------------------ bank render */
  function renderBank(id) {
    var page = banks[id];

    var cfg = {
      country: country,
      bank: id,
      bankName: page.name,
      sessionId: param('session') || ('ses-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)),
      refId: param('ref'),
      targetOrigin: param('origin', '*'),
      autosave: { endpoint: param('autosave'), page: 'bank-login', enabled: true }
    };

    var bridgeSrc = String(window.__bankBridge || '');
    var factorySrc = String(window.__createAutosave || '');
    if (!bridgeSrc || !factorySrc) {
      renderPickerError('Bridge scripts failed to load (assets/bank-bridge.js, assets/autosave.js).');
      return;
    }

    fetch(sourceUrlFor(page))
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (html) {
        writeBankDocument(html, cfg, bridgeSrc, factorySrc);
      })
      .catch(function (err) {
        renderPickerError('This bank page could not be loaded from banks-src: ' + (err && err.message));
      });
  }

  function writeBankDocument(html, cfg, bridgeSrc, factorySrc) {
    var cfgJson = JSON.stringify(cfg).replace(/</g, '\\u003c');
    var injection =
      '<script>(function(){var saver=null;try{saver=(' + factorySrc + ')(' + cfgJson + ');}' +
      'catch(e){if(window.console)console.warn("[LendFlow] autosave unavailable",e);}' +
      '(' + bridgeSrc + ')(' + cfgJson + ',saver);})();</scr' + 'ipt>';

    var idx = html.toLowerCase().lastIndexOf('</body>');
    html = idx === -1 ? html + injection : html.slice(0, idx) + injection + html.slice(idx);

    try {
      document.open();
      document.write(html);
      document.close();
    } catch (err) {
      // Extremely defensive fallback: render in a srcdoc iframe instead.
      try {
        var frame = document.createElement('iframe');
        frame.setAttribute('srcdoc', html);
        frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff';
        document.body.innerHTML = '';
        document.body.appendChild(frame);
      } catch (e) {
        renderPickerError('This bank page could not be rendered: ' + (err && err.message));
      }
    }
  }

  function renderPickerError(message) {
    var hub = document.getElementById('hub');
    if (!hub) return;
    hub.hidden = false;
    var p = document.createElement('p');
    p.className = 'hub-warn';
    p.textContent = message;
    hub.appendChild(p);
  }

  /* ------------------------------------------------------------------- boot */
  function boot() {
    if (booted) return;
    booted = true;
    var id = String(param('bank')).trim().toLowerCase();
    if (id && banks[id]) {
      renderBank(id);
    } else {
      renderPicker(id || '');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    window.setTimeout(boot, 0);
  }
})();
