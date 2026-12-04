/*
 * API Studio: UI layer.
 * Depends on JsonEngine (json-engine.js) and CurlBuilder (curl.js).
 * All data below is fictional. The .example domain is reserved and never resolves.
 */
(function () {
  'use strict';

  const Json = window.JsonEngine;
  const Curl = window.CurlBuilder;
  const STORAGE_KEY = 'apiStudio.v1';

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  const esc = Json.escapeHtml;
  const clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  const ICON_DELETE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
  const ICON_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

  /* ------------------------------------------------------------------
     Fictional example data
     ------------------------------------------------------------------ */

  const TOKEN = 'Bearer lf_demo_7Hq2mXc9Rt4vK1pZ';
  const API = 'https://api.lumenfreight.example/v2';

  const EXAMPLES = [
    {
      name: 'List shipments in transit',
      method: 'GET',
      url: API + '/shipments',
      params: [
        { key: 'status', value: 'in_transit', enabled: true },
        { key: 'origin', value: 'RTM', enabled: true },
        { key: 'limit', value: '25', enabled: true },
        { key: 'cursor', value: 'c_01HZX4', enabled: false },
      ],
      headers: [
        { key: 'Accept', value: 'application/json', enabled: true },
        { key: 'Authorization', value: TOKEN, enabled: true },
      ],
      bodyType: 'none',
    },
    {
      name: 'Create a shipment',
      method: 'POST',
      url: API + '/shipments',
      params: [],
      headers: [
        { key: 'Accept', value: 'application/json', enabled: true },
        { key: 'Authorization', value: TOKEN, enabled: true },
        { key: 'Idempotency-Key', value: '4f1c2e9a-ship-0001', enabled: true },
      ],
      bodyType: 'json',
      bodyJson: JSON.stringify({
        reference: 'PO-48213',
        service: 'express',
        origin: { port: 'RTM', name: 'Harbourline Depot 4', country: 'NL' },
        destination: { port: 'GOT', name: 'Nordvik Cold Storage', country: 'SE' },
        parcels: [
          { sku: 'CRATE-L', quantity: 3, weight_kg: 42.5 },
          { sku: 'PALLET-EU', quantity: 1, weight_kg: 310 },
        ],
        temperature_controlled: true,
        notify: ['dispatch@nordvik-cold.example'],
      }, null, 2),
    },
    {
      name: 'Replace carrier profile',
      method: 'PUT',
      url: API + '/carriers/car_tidewater/profile',
      params: [],
      headers: [
        { key: 'Authorization', value: TOKEN, enabled: true },
        { key: 'If-Match', value: '"v14"', enabled: true },
      ],
      bodyType: 'json',
      bodyJson: JSON.stringify({
        display_name: 'Tidewater Coastal Haulage',
        contact: { name: 'Ines Valcourt', phone: '+31 10 555 0142' },
        fleet: { reefers: 12, flatbeds: 4 },
        regions: ['Benelux', 'Scandinavia'],
        active: true,
      }, null, 2),
    },
    {
      name: 'Update delivery window',
      method: 'PATCH',
      url: API + '/shipments/shp_8KD2QW/delivery',
      params: [{ key: 'notify', value: 'true', enabled: true }],
      headers: [{ key: 'Authorization', value: TOKEN, enabled: true }],
      bodyType: 'json',
      bodyJson: JSON.stringify({ window: { from: '2026-12-09T08:00:00+01:00', to: '2026-12-09T12:00:00+01:00' }, reason: 'Consignee request' }, null, 2),
    },
    {
      name: 'Cancel a shipment',
      method: 'DELETE',
      url: API + '/shipments/shp_3MN7TY',
      params: [{ key: 'reason', value: 'duplicate_booking', enabled: true }],
      headers: [{ key: 'Authorization', value: TOKEN, enabled: true }],
      bodyType: 'none',
    },
    {
      name: 'Submit customs form',
      method: 'POST',
      url: API + '/customs/declarations',
      params: [],
      headers: [{ key: 'Authorization', value: TOKEN, enabled: true }],
      bodyType: 'form',
      bodyForm: [
        { key: 'shipment_id', value: 'shp_8KD2QW', enabled: true },
        { key: 'hs_code', value: '0303.89', enabled: true },
        { key: 'declared_value', value: '18400.00 EUR', enabled: true },
      ],
    },
  ];

  const SAMPLES = [
    {
      name: 'Shipment record',
      valid: true,
      text: '{\n  "id": "shp_8KD2QW",\n  "status": "in_transit",\n  "carrier": { "id": "car_tidewater", "name": "Tidewater Coastal Haulage" },\n  "events": [\n    { "at": "2026-12-02T06:14:00Z", "code": "PICKED_UP", "location": "RTM" },\n    { "at": "2026-12-03T19:40:00Z", "code": "DEPARTED_HUB", "location": "HAM" }\n  ],\n  "weight_kg": 352.5,\n  "tracking_number": 90071992547409931234,\n  "insured": true,\n  "signed_by": null\n}',
    },
    {
      name: 'Webhook event (minified)',
      valid: true,
      text: '{"event":"shipment.delivered","delivery_id":"evt_5RW0B1","created":"2026-12-04T10:02:11Z","data":{"shipment":"shp_3MN7TY","proof":{"type":"signature","signed_by":"M. Okafor"},"tags":["priority","reefer"]},"attempt":1}',
    },
    {
      name: 'Trailing comma',
      valid: false,
      text: '{\n  "reference": "PO-48213",\n  "service": "express",\n  "parcels": [\n    { "sku": "CRATE-L", "quantity": 3 },\n    { "sku": "PALLET-EU", "quantity": 1 },\n  ]\n}',
    },
    {
      name: 'Unquoted keys',
      valid: false,
      text: '{\n  carrier: "Tidewater Coastal Haulage",\n  reefers: 12\n}',
    },
    {
      name: 'Missing comma',
      valid: false,
      text: '{\n  "port": "GOT",\n  "name": "Nordvik Cold Storage"\n  "country": "SE"\n}',
    },
  ];

  function blankRequest() {
    return { name: 'Untitled request', method: 'GET', url: '', params: [], headers: [], bodyType: 'none', bodyJson: '', bodyText: '', bodyForm: [] };
  }

  function normalise(req) {
    return Object.assign(blankRequest(), clone(req));
  }

  /* ------------------------------------------------------------------
     Persistence (localStorage only; fails quietly in private modes)
     ------------------------------------------------------------------ */

  const store = {
    load: function () {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null; } catch (e) { return null; }
    },
    save: function (data) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* storage unavailable */ }
    },
  };

  /* ------------------------------------------------------------------
     Clipboard and toasts
     ------------------------------------------------------------------ */

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      const active = document.activeElement;
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (active && active.focus) active.focus();
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }

  function toast(message, isError) {
    const region = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' is-error' : '');
    el.innerHTML = (isError ? ICON_X : ICON_CHECK) + '<span></span>';
    el.lastChild.textContent = message;
    region.appendChild(el);
    while (region.children.length > 3) region.removeChild(region.firstChild);
    setTimeout(function () {
      el.classList.add('leaving');
      setTimeout(function () { el.remove(); }, 220);
    }, 2400);
  }

  function flashCopied(button, label) {
    const original = button.dataset.label || button.innerHTML;
    button.dataset.label = original;
    button.classList.add('copied');
    button.innerHTML = ICON_CHECK + (label || 'Copied');
    clearTimeout(button._t);
    button._t = setTimeout(function () {
      button.classList.remove('copied');
      button.innerHTML = original;
    }, 1500);
  }

  function copyWithFeedback(text, button, successMessage) {
    return copyText(text).then(function () {
      if (button) flashCopied(button);
      toast(successMessage);
    }, function () {
      toast("Couldn't access the clipboard. Select the text and copy it manually.", true);
    });
  }

  function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  function byteLength(s) {
    return new Blob([s]).size;
  }

  /* ------------------------------------------------------------------
     Code editor: textarea + line gutter + error line marker
     ------------------------------------------------------------------ */

  function CodeEditor(root, onInput) {
    this.root = root;
    this.ta = $('textarea', root);
    this.gutter = $('.gutter', root);
    this.mark = $('.line-mark', root);
    this.errorLine = null;
    this.lineCount = 0;
    const self = this;
    let escaped = false;

    this.ta.addEventListener('input', function () { self.refresh(); onInput && onInput(self.ta.value); });
    this.ta.addEventListener('scroll', function () { self.syncScroll(); });
    this.ta.addEventListener('keydown', function (e) {
      // Tab indents. Press Esc first to move focus with Tab instead.
      if (e.key === 'Escape') { escaped = true; return; }
      if (e.key === 'Tab' && !escaped && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        self.indent(e.shiftKey);
        return;
      }
      escaped = false;
    });
    this.ta.addEventListener('blur', function () { escaped = false; });
    this.refresh();
  }

  CodeEditor.prototype.indent = function (outdent) {
    const ta = this.ta;
    const start = ta.selectionStart, end = ta.selectionEnd, v = ta.value;
    const unit = '  ';
    if (!outdent && start === end) {
      ta.setRangeText(unit, start, end, 'end');
    } else {
      const lineStart = v.lastIndexOf('\n', start - 1) + 1;
      const block = v.slice(lineStart, end);
      const changed = outdent
        ? block.replace(/^( {1,2}|\t)/gm, '')
        : block.replace(/^/gm, unit);
      ta.setRangeText(changed, lineStart, end, 'select');
    }
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  };

  CodeEditor.prototype.refresh = function () {
    if (!this.gutter) return;
    const count = this.ta.value.split('\n').length;
    if (count !== this.lineCount || this._renderedError !== this.errorLine) {
      let html = '';
      for (let n = 1; n <= count; n++) {
        html += n === this.errorLine ? '<span class="err">' + n + '</span>\n' : n + '\n';
      }
      this.gutter.innerHTML = html + '\n\n';
      this.lineCount = count;
      this._renderedError = this.errorLine;
    }
    this.syncScroll();
  };

  CodeEditor.prototype.syncScroll = function () {
    if (this.gutter) this.gutter.scrollTop = this.ta.scrollTop;
    if (this.mark && this.errorLine) {
      const lh = parseFloat(getComputedStyle(this.ta).lineHeight) || 20;
      this.mark.style.top = (10 + (this.errorLine - 1) * lh - this.ta.scrollTop) + 'px';
    }
  };

  CodeEditor.prototype.setError = function (line) {
    this.errorLine = line || null;
    this.root.classList.toggle('invalid', !!line);
    if (this.mark) this.mark.classList.toggle('show', !!line);
    this.refresh();
  };

  CodeEditor.prototype.setValue = function (v) {
    this.ta.value = v;
    this.ta.scrollTop = 0;
    this.ta.scrollLeft = 0;
    this.refresh();
  };

  CodeEditor.prototype.getValue = function () { return this.ta.value; };

  /** Put the caret at an offset and scroll it into view. */
  CodeEditor.prototype.focusAt = function (offset) {
    const ta = this.ta;
    ta.focus();
    const end = Math.min(offset + 1, ta.value.length);
    ta.setSelectionRange(offset, end);
    const line = ta.value.slice(0, offset).split('\n').length;
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    const target = (line - 1) * lh;
    if (target < ta.scrollTop || target > ta.scrollTop + ta.clientHeight - lh * 2) {
      ta.scrollTop = Math.max(0, target - ta.clientHeight / 3);
    }
    this.syncScroll();
  };

  /* ------------------------------------------------------------------
     Key/value table editor with a trailing draft row (as in Postman)
     ------------------------------------------------------------------ */

  function KvEditor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.rows = [];
    const self = this;

    root.addEventListener('input', function (e) {
      const rowEl = e.target.closest('.kv-row');
      if (!rowEl || e.target.type !== 'text') return;
      const idx = Number(rowEl.dataset.index);
      if (idx === self.rows.length) {
        // Typing in the draft row promotes it to a real row and adds a new draft below.
        self.rows.push({ key: '', value: '', enabled: true });
        rowEl.classList.remove('is-draft');
        rowEl.querySelector('.kv-check input').tabIndex = 0;
        rowEl.querySelector('.kv-del').tabIndex = 0;
        root.appendChild(self.rowEl(null, self.rows.length));
      }
      const row = self.rows[idx];
      row[e.target.classList.contains('k') ? 'key' : 'value'] = e.target.value;
      self.validateRow(rowEl, row);
      opts.onChange();
    });

    root.addEventListener('change', function (e) {
      if (e.target.type !== 'checkbox') return;
      const rowEl = e.target.closest('.kv-row');
      const row = self.rows[Number(rowEl.dataset.index)];
      if (!row) return;
      row.enabled = e.target.checked;
      rowEl.classList.toggle('is-disabled', !row.enabled);
      opts.onChange();
    });

    root.addEventListener('click', function (e) {
      const del = e.target.closest('.kv-del');
      if (!del) return;
      const idx = Number(del.closest('.kv-row').dataset.index);
      if (idx >= self.rows.length) return;
      self.rows.splice(idx, 1);
      self.render();
      const next = root.querySelector('.kv-row[data-index="' + Math.min(idx, self.rows.length) + '"] input.k');
      if (next) next.focus();
      opts.onChange();
    });
  }

  KvEditor.prototype.setRows = function (rows) {
    this.rows = clone(rows || []);
    this.render();
  };

  KvEditor.prototype.render = function () {
    const o = this.opts;
    this.root.innerHTML = '<div class="kv-head" aria-hidden="true"><span></span><span>' + esc(o.keyLabel) + '</span><span>Value</span><span></span></div>';
    for (let i = 0; i < this.rows.length; i++) this.root.appendChild(this.rowEl(this.rows[i], i));
    this.root.appendChild(this.rowEl(null, this.rows.length));
  };

  KvEditor.prototype.rowEl = function (row, index) {
    const o = this.opts;
    const draft = !row;
    const el = document.createElement('div');
    el.className = 'kv-row' + (draft ? ' is-draft' : '') + (row && row.enabled === false ? ' is-disabled' : '');
    el.dataset.index = index;
    el.innerHTML =
      '<label class="kv-check"><input type="checkbox"' + (draft || row.enabled !== false ? ' checked' : '') + (draft ? ' tabindex="-1"' : '') + ' aria-label="Include this ' + esc(o.noun) + '"></label>' +
      '<input type="text" class="k" spellcheck="false" autocomplete="off" placeholder="' + esc(draft ? o.keyPlaceholder : '') + '" aria-label="' + esc(o.keyLabel) + '"' + (o.list ? ' list="' + o.list + '"' : '') + '>' +
      '<input type="text" class="v" spellcheck="false" autocomplete="off" placeholder="' + esc(draft ? o.valuePlaceholder : '') + '" aria-label="Value">' +
      '<button type="button" class="kv-del" aria-label="Remove this ' + esc(o.noun) + '"' + (draft ? ' tabindex="-1"' : '') + '>' + ICON_DELETE + '</button>';
    if (row) {
      el.querySelector('.k').value = row.key || '';
      el.querySelector('.v').value = row.value || '';
      this.validateRow(el, row);
    }
    return el;
  };

  KvEditor.prototype.validateRow = function (el, row) {
    const message = this.opts.validate ? this.opts.validate(row) : null;
    el.classList.toggle('has-error', !!message);
    let box = el.querySelector('.kv-error');
    if (message) {
      if (!box) {
        box = document.createElement('div');
        box.className = 'kv-error';
        box.setAttribute('role', 'alert');
        el.appendChild(box);
      }
      box.textContent = message;
    } else if (box) {
      box.remove();
    }
  };

  KvEditor.prototype.activeCount = function () {
    return this.rows.filter(function (r) { return r.enabled !== false && r.key; }).length;
  };

  KvEditor.prototype.errorCount = function () {
    const v = this.opts.validate;
    return v ? this.rows.filter(function (r) { return r.enabled !== false && v(r); }).length : 0;
  };

  /* ------------------------------------------------------------------
     Tabs helper (roving tabindex + arrow keys)
     ------------------------------------------------------------------ */

  function setupTabs(tabs, onSelect) {
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { onSelect(tab); });
      tab.addEventListener('keydown', function (e) {
        let next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); next.focus(); onSelect(next); }
      });
    });
  }

  function selectTab(tabs, active) {
    tabs.forEach(function (t) {
      const on = t === active;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
  }

  /* ------------------------------------------------------------------
     Request builder
     ------------------------------------------------------------------ */

  const saved = store.load() || {};
  const ui = Object.assign({ multiline: true, longFlags: false, compactJson: true, view: 'builder', panel: 'body', example: 1 }, saved.ui || {});
  let req = saved.request ? normalise(saved.request) : normalise(EXAMPLES[1]);
  let urlTouched = false;
  let lastResult = null;

  const el = {
    line: $('#request-line'),
    method: $('#method'),
    url: $('#url'),
    urlMsg: $('#url-message'),
    name: $('#request-name'),
    issues: $('#curl-issues'),
    output: $('#curl-output'),
    copyMain: $('#copy-curl-main'),
    copy: $('#copy-curl'),
    bodyValidity: $('#body-validity'),
    bodyError: $('#body-error'),
    bodyText: $('#body-text'),
  };

  const paramsEditor = new KvEditor($('#params-editor'), {
    noun: 'parameter', keyLabel: 'Key', keyPlaceholder: 'Add a parameter', valuePlaceholder: 'Value',
    onChange: function () { req.params = paramsEditor.rows; update(); },
  });

  const headersEditor = new KvEditor($('#headers-editor'), {
    noun: 'header', keyLabel: 'Header', keyPlaceholder: 'Add a header', valuePlaceholder: 'Value', list: 'header-names',
    validate: Curl.checkHeader,
    onChange: function () { req.headers = headersEditor.rows; update(); },
  });

  const formEditor = new KvEditor($('#form-editor'), {
    noun: 'field', keyLabel: 'Field', keyPlaceholder: 'Add a field', valuePlaceholder: 'Value',
    onChange: function () { req.bodyForm = formEditor.rows; update(); },
  });

  const bodyEditor = new CodeEditor($('#body-json-editor'), function (v) { req.bodyJson = v; update(); });

  const ptabs = $$('.ptab');
  setupTabs(ptabs, function (tab) { selectTab(ptabs, tab); ui.panel = tab.dataset.panel; persist(); });

  function showPanel(name) {
    const tab = ptabs.find(function (t) { return t.dataset.panel === name; });
    if (tab) { selectTab(ptabs, tab); ui.panel = name; }
  }

  function loadRequest(r) {
    req = normalise(r);
    urlTouched = false;
    el.name.value = req.name;
    el.method.value = req.method;
    el.url.value = req.url;
    paramsEditor.setRows(req.params);
    headersEditor.setRows(req.headers);
    formEditor.setRows(req.bodyForm);
    bodyEditor.setValue(req.bodyJson);
    el.bodyText.value = req.bodyText;
    $$('input[name="body-type"]').forEach(function (r) { r.checked = r.value === req.bodyType; });
    showBodyType(req.bodyType);
    el.urlMsg.textContent = '';
    update();
  }

  function showBodyType(type) {
    $$('.body-pane').forEach(function (p) { p.hidden = p.dataset.body !== type; });
  }

  function setMethodColour() {
    el.line.dataset.method = req.method;
    document.body.style.setProperty('--method', 'var(--m-' + req.method.toLowerCase() + ')');
  }

  function highlightCurl(cmd) {
    const re = /(^curl)|('[^']*'(?:\\''[^']*')*)|((?<=\s)--?[A-Za-z][\w-]*)|( \\\n)|((?<=(?:-X|--request) )[A-Z]+)/g;
    let html = '', last = 0, m;
    while ((m = re.exec(cmd))) {
      html += esc(cmd.slice(last, m.index));
      if (m[1]) html += '<span class="c-cmd">curl</span>';
      else if (m[2]) html += '<span class="c-str">' + esc(m[2]) + '</span>';
      else if (m[3]) html += '<span class="c-flag">' + m[3] + '</span>';
      else if (m[4]) html += '<span class="c-cont">\u00a0\\</span>\n'; // keep "\\" on its line when wrapping
      else html += '<span class="c-method">' + m[5] + '</span>';
      last = re.lastIndex;
    }
    return html + esc(cmd.slice(last));
  }

  function validateBody() {
    const src = req.bodyJson;
    if (req.bodyType !== 'json' || !src.trim()) {
      el.bodyValidity.textContent = '';
      el.bodyValidity.className = 'validity';
      el.bodyError.hidden = true;
      bodyEditor.setError(null);
      return null;
    }
    const r = Json.parse(src);
    if (r.ok) {
      el.bodyValidity.textContent = 'Valid JSON';
      el.bodyValidity.className = 'validity ok';
      el.bodyError.hidden = true;
      bodyEditor.setError(null);
    } else {
      el.bodyValidity.textContent = 'Invalid JSON';
      el.bodyValidity.className = 'validity bad';
      el.bodyError.hidden = false;
      el.bodyError.innerHTML =
        '<span class="where">Line ' + r.error.line + ', column ' + r.error.column + '</span>' +
        '<p class="msg"></p>' + (r.error.hint ? '<p class="hint"></p>' : '') +
        '<button type="button" class="link-btn" data-offset="' + r.error.offset + '">Go to error</button>';
      el.bodyError.querySelector('.msg').textContent = r.error.message;
      if (r.error.hint) el.bodyError.querySelector('.hint').textContent = r.error.hint;
      bodyEditor.setError(r.error.line);
    }
    return r;
  }

  el.bodyError.addEventListener('click', function (e) {
    const b = e.target.closest('[data-offset]');
    if (b) bodyEditor.focusAt(Number(b.dataset.offset));
  });

  function bodyAction(indent) {
    const r = Json.parse(req.bodyJson);
    if (r.empty) { toast('The JSON body is empty.', true); return; }
    if (!r.ok) {
      toast('Fix the JSON error at line ' + r.error.line + ' first.', true);
      bodyEditor.focusAt(r.error.offset);
      return;
    }
    const out = Json.stringify(r.ast, indent);
    bodyEditor.setValue(out);
    req.bodyJson = out;
    update();
  }

  $('#body-format').addEventListener('click', function () { bodyAction('  '); });
  $('#body-minify').addEventListener('click', function () { bodyAction(''); });

  function update() {
    setMethodColour();
    validateBody();

    const result = Curl.generate(req, { multiline: ui.multiline, longFlags: ui.longFlags, compactJson: ui.compactJson });
    lastResult = result;

    // URL message: show errors once the field has been left, or right away if it was valid before.
    const urlIssue = result.issues.find(function (i) { return i.field === 'url'; });
    const urlError = urlIssue && urlIssue.level === 'error';
    const showUrlError = urlError && (urlTouched || document.activeElement !== el.url);
    el.line.classList.toggle('has-error', !!showUrlError);
    el.url.setAttribute('aria-invalid', showUrlError ? 'true' : 'false');
    if (showUrlError) {
      el.urlMsg.textContent = urlIssue.message;
      el.urlMsg.className = 'field-message is-error';
    } else if (el.urlMsg.classList.contains('is-error')) {
      el.urlMsg.textContent = '';
      el.urlMsg.className = 'field-message';
    }

    // Output
    const pre = el.output;
    if (result.blocked) {
      pre.classList.add('is-blocked');
      pre.innerHTML = '<code></code>';
      pre.firstChild.textContent = urlError ? 'Fix the URL to generate a command.' : 'Enter a request URL to generate the command.';
    } else {
      pre.classList.remove('is-blocked');
      pre.innerHTML = '<code>' + highlightCurl(result.command) + '</code>';
    }
    el.copy.disabled = result.blocked;

    // Issues (URL issues are shown under the URL field)
    const list = result.issues.filter(function (i) { return i.field !== 'url'; });
    el.issues.innerHTML = list.map(function (i) {
      const jump = i.level !== 'info' && i.field !== 'url'
        ? '<button type="button" class="link-btn" data-jump="' + i.field + '">Show</button>' : '';
      return '<li class="' + i.level + '"><span>' + esc(i.message) + '</span>' + jump + '</li>';
    }).join('');

    // Tab counts
    const pc = paramsEditor.activeCount();
    $('[data-count="params"]').textContent = pc || '';
    const hc = headersEditor.activeCount();
    const he = headersEditor.errorCount();
    const hCount = $('[data-count="headers"]');
    hCount.textContent = he ? he : (hc || '');
    hCount.classList.toggle('is-error', !!he);
    const bCount = $('[data-count="body"]');
    const bodyBad = result.issues.some(function (i) { return i.field === 'body' && i.level === 'error'; });
    bCount.textContent = req.bodyType === 'none' ? '' : (bodyBad ? '1' : { json: 'JSON', text: 'Text', form: 'Form' }[req.bodyType]);
    bCount.classList.toggle('is-error', bodyBad);

    persist();
  }

  el.issues.addEventListener('click', function (e) {
    const b = e.target.closest('[data-jump]');
    if (!b) return;
    showPanel(b.dataset.jump);
    if (b.dataset.jump === 'body' && req.bodyType === 'json') {
      const r = Json.parse(req.bodyJson);
      if (!r.ok && !r.empty) bodyEditor.focusAt(r.error.offset);
    } else if (b.dataset.jump === 'headers') {
      const bad = $('#headers-editor .kv-row.has-error input.k');
      if (bad) bad.focus();
    }
  });

  el.method.addEventListener('change', function () { req.method = el.method.value; update(); });
  el.name.addEventListener('input', function () { req.name = el.name.value; persist(); });
  el.name.addEventListener('blur', function () { if (!el.name.value.trim()) { el.name.value = req.name = 'Untitled request'; persist(); } });
  el.name.addEventListener('keydown', function (e) { if (e.key === 'Enter') el.url.focus(); });

  el.url.addEventListener('input', function () { req.url = el.url.value; update(); });

  function absorbQuery() {
    const extracted = Curl.extractQuery(el.url.value.trim());
    if (!extracted || !extracted.params.length) return;
    req.url = el.url.value = extracted.base;
    req.params = paramsEditor.rows.concat(extracted.params);
    paramsEditor.setRows(req.params);
    el.urlMsg.textContent = 'Moved ' + extracted.params.length + ' query parameter' + (extracted.params.length > 1 ? 's' : '') + ' to Params.';
    el.urlMsg.className = 'field-message is-note';
    showPanel('params');
    update();
  }

  el.url.addEventListener('paste', function () { setTimeout(absorbQuery, 0); });
  el.url.addEventListener('blur', function () { urlTouched = true; absorbQuery(); update(); });
  el.url.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { urlTouched = true; absorbQuery(); update(); }
  });

  $$('input[name="body-type"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      req.bodyType = radio.value;
      showBodyType(radio.value);
      update();
    });
  });

  el.bodyText.addEventListener('input', function () { req.bodyText = el.bodyText.value; update(); });

  [['#opt-multiline', 'multiline'], ['#opt-long', 'longFlags'], ['#opt-compact', 'compactJson']].forEach(function (pair) {
    const box = $(pair[0]);
    box.checked = !!ui[pair[1]];
    box.addEventListener('change', function () { ui[pair[1]] = box.checked; update(); });
  });

  function copyCurl(button) {
    urlTouched = true;
    update();
    if (lastResult.blocked) {
      const issue = lastResult.issues[0];
      toast(issue.level === 'error' ? issue.message : 'Enter a request URL first.', true);
      el.url.focus();
      return;
    }
    const hasErrors = lastResult.issues.some(function (i) { return i.level === 'error'; });
    copyWithFeedback(lastResult.command, button, hasErrors ? 'Copied cURL. Check the warnings before running it.' : 'Copied cURL command');
  }

  el.copyMain.addEventListener('click', function () { copyCurl(el.copyMain); });
  el.copy.addEventListener('click', function () { copyCurl(el.copy); });

  // Sidebar: examples
  const exampleList = $('#example-list');
  EXAMPLES.forEach(function (ex, i) {
    const li = document.createElement('li');
    li.innerHTML = '<button type="button" class="request-item" data-index="' + i + '" style="--item-color: var(--m-' + ex.method.toLowerCase() + ')">' +
      '<span class="badge" style="--badge-color: var(--m-' + ex.method.toLowerCase() + ')">' + (ex.method === 'DELETE' ? 'DEL' : ex.method) + '</span>' +
      '<span class="name">' + esc(ex.name) + '</span></button>';
    exampleList.appendChild(li);
  });

  function markExample(i) {
    ui.example = i;
    $$('.request-item', exampleList).forEach(function (b) {
      if (Number(b.dataset.index) === i) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }

  exampleList.addEventListener('click', function (e) {
    const b = e.target.closest('.request-item');
    if (!b) return;
    const i = Number(b.dataset.index);
    loadRequest(EXAMPLES[i]);
    markExample(i);
    showPanel(EXAMPLES[i].bodyType !== 'none' ? 'body' : 'params');
    persist();
  });

  $('#new-request').addEventListener('click', function () {
    loadRequest(blankRequest());
    markExample(-1);
    showPanel('params');
    persist();
    el.url.focus();
  });

  /* ------------------------------------------------------------------
     JSON tools
     ------------------------------------------------------------------ */

  const jsonState = Object.assign({ input: SAMPLES[1].text, indent: '2', sort: false }, saved.json || {});
  let lastAction = null; // 'format' | 'minify'
  let outputText = '';

  const jel = {
    status: $('#json-status'),
    inMeta: $('#json-input-meta'),
    outMeta: $('#json-output-meta'),
    output: $('#json-output'),
    copy: $('#json-copy'),
    use: $('#json-use-output'),
    indent: $('#json-indent'),
    sort: $('#json-sort'),
  };

  let validateTimer = null;
  const inputEditor = new CodeEditor($('#json-input-editor'), function (v) {
    jsonState.input = v;
    clearTimeout(validateTimer);
    validateTimer = setTimeout(function () { validateInput(); persist(); }, 120);
  });

  function indentString() {
    return jsonState.indent === 'tab' ? '\t' : jsonState.indent === '4' ? '    ' : '  ';
  }

  function validateInput() {
    const text = inputEditor.getValue();
    const lines = text ? text.split('\n').length : 0;
    jel.inMeta.textContent = text ? lines + (lines === 1 ? ' line, ' : ' lines, ') + formatBytes(byteLength(text)) : '';
    const r = Json.parse(text);
    const s = jel.status;

    if (r.empty) {
      s.className = 'status-bar';
      s.textContent = 'Paste or type JSON to validate it as you type.';
      inputEditor.setError(null);
      return r;
    }
    if (r.ok) {
      const st = Json.stats(r.ast);
      s.className = 'status-bar ok';
      const facts = [];
      if (st.rootType === 'object' || st.rootType === 'array') {
        facts.push(st.keys + (st.keys === 1 ? ' key' : ' keys'));
        facts.push(st.objects + (st.objects === 1 ? ' object' : ' objects'));
        facts.push(st.arrays + (st.arrays === 1 ? ' array' : ' arrays'));
        facts.push('depth ' + st.depth);
      } else {
        facts.push('a single ' + st.rootType);
      }
      s.innerHTML = '<span class="state">Valid JSON</span><span class="facts">' + facts.map(function (f) { return '<span>' + f + '</span>'; }).join('') + '</span>' +
        r.warnings.map(function (w) { return '<span class="warn">Line ' + w.line + ': ' + esc(w.message) + '</span>'; }).join('');
      inputEditor.setError(null);
    } else {
      s.className = 'status-bar bad';
      s.innerHTML =
        '<div class="row"><span class="state">Invalid JSON at line ' + r.error.line + ', column ' + r.error.column + '</span>' +
        '<button type="button" class="link-btn" data-offset="' + r.error.offset + '">Go to error</button></div>' +
        '<div class="msg"></div>' + (r.error.hint ? '<div class="hint"></div>' : '');
      s.querySelector('.msg').textContent = r.error.message;
      if (r.error.hint) s.querySelector('.hint').textContent = r.error.hint;
      inputEditor.setError(r.error.line);
    }
    return r;
  }

  jel.status.addEventListener('click', function (e) {
    const b = e.target.closest('[data-offset]');
    if (b) inputEditor.focusAt(Number(b.dataset.offset));
  });

  function setOutput(text, action) {
    outputText = text;
    lastAction = action;
    if (!text) {
      jel.output.innerHTML = '<div class="empty-state"><p>Formatted output appears here.</p><p class="muted">Paste JSON on the left, then choose Format or Minify.</p></div>';
      jel.outMeta.textContent = '';
    } else {
      const big = text.length > 400000;
      jel.output.innerHTML = '<pre><code>' + (big ? esc(text) : Json.highlight(text)) + '</code></pre>';
      const inBytes = byteLength(inputEditor.getValue());
      const outBytes = byteLength(text);
      const diff = inBytes ? Math.round((outBytes - inBytes) / inBytes * 100) : 0;
      jel.outMeta.textContent = (action === 'minify' ? 'Minified, ' : 'Formatted, ') + formatBytes(outBytes) +
        (diff ? ' (' + (diff > 0 ? '+' : '\u2212') + Math.abs(diff) + '%)' : '');
    }
    jel.copy.disabled = !text;
    jel.use.disabled = !text;
  }

  function runJson(action, quiet) {
    const r = validateInput();
    if (r.empty) {
      if (!quiet) toast('Paste some JSON into the input first.', true);
      inputEditor.ta.focus();
      return;
    }
    if (!r.ok) {
      if (!quiet) {
        toast('Fix the error at line ' + r.error.line + ' to ' + action + '.', true);
        inputEditor.focusAt(r.error.offset);
      }
      return;
    }
    setOutput(Json.stringify(r.ast, action === 'minify' ? '' : indentString(), jsonState.sort), action);
  }

  $('#json-format').addEventListener('click', function () { runJson('format'); });
  $('#json-minify').addEventListener('click', function () { runJson('minify'); });
  $('#json-validate').addEventListener('click', function () {
    const r = validateInput();
    if (r.empty) { toast('Paste some JSON into the input first.', true); inputEditor.ta.focus(); }
    else if (r.ok) toast(r.warnings.length ? 'Valid JSON, with ' + r.warnings.length + ' warning' + (r.warnings.length > 1 ? 's' : '') : 'Valid JSON');
    else { toast('Invalid JSON at line ' + r.error.line + ', column ' + r.error.column, true); inputEditor.focusAt(r.error.offset); }
  });
  $('#json-clear').addEventListener('click', function () {
    inputEditor.setValue('');
    jsonState.input = '';
    setOutput('', null);
    validateInput();
    markSample(-1);
    persist();
    inputEditor.ta.focus();
  });
  jel.copy.addEventListener('click', function () { copyWithFeedback(outputText, jel.copy, 'Copied ' + (lastAction === 'minify' ? 'minified' : 'formatted') + ' JSON'); });
  jel.use.addEventListener('click', function () {
    inputEditor.setValue(outputText);
    jsonState.input = outputText;
    validateInput();
    persist();
    toast('Output moved to the input');
  });

  jel.indent.value = jsonState.indent;
  jel.indent.addEventListener('change', function () {
    jsonState.indent = jel.indent.value;
    if (lastAction === 'format') runJson('format', true);
    persist();
  });
  jel.sort.checked = !!jsonState.sort;
  jel.sort.addEventListener('change', function () {
    jsonState.sort = jel.sort.checked;
    if (lastAction) runJson(lastAction, true);
    persist();
  });

  const sampleList = $('#sample-list');
  SAMPLES.forEach(function (s, i) {
    const li = document.createElement('li');
    li.innerHTML = '<button type="button" class="request-item" data-index="' + i + '" style="--item-color: var(' + (s.valid ? '--ok' : '--error') + ')">' +
      '<span class="badge ' + (s.valid ? 'sample-ok' : 'sample-bad') + '">' + (s.valid ? 'VALID' : 'ERROR') + '</span>' +
      '<span class="name">' + esc(s.name) + '</span></button>';
    sampleList.appendChild(li);
  });

  function markSample(i) {
    $$('.request-item', sampleList).forEach(function (b) {
      if (Number(b.dataset.index) === i) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }

  sampleList.addEventListener('click', function (e) {
    const b = e.target.closest('.request-item');
    if (!b) return;
    const i = Number(b.dataset.index);
    inputEditor.setValue(SAMPLES[i].text);
    jsonState.input = SAMPLES[i].text;
    setOutput('', null);
    validateInput();
    markSample(i);
    persist();
  });

  /* ------------------------------------------------------------------
     Workspace switching, shortcuts, persistence
     ------------------------------------------------------------------ */

  const modeTabs = $$('.mode');
  setupTabs(modeTabs, function (tab) { showView(tab.dataset.view, true); });

  function showView(view, updateHash) {
    if (view !== 'json') view = 'builder';
    ui.view = view;
    selectTab(modeTabs, modeTabs.find(function (t) { return t.dataset.view === view; }));
    $$('.sidebar-section').forEach(function (s) { s.hidden = s.dataset.for !== view; });
    document.body.classList.toggle('view-json', view === 'json');
    if (updateHash && history.replaceState) history.replaceState(null, '', '#' + view);
    persist();
  }

  window.addEventListener('hashchange', function () { showView(location.hash.slice(1)); });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (ui.view === 'json') runJson('format');
      else copyCurl(el.copyMain);
    }
  });

  let persistTimer = null;
  function saveNow() {
    clearTimeout(persistTimer);
    store.save({ ui: ui, request: req, json: { input: inputEditor.getValue(), indent: jsonState.indent, sort: jsonState.sort } });
  }
  function persist() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(saveNow, 150);
  }
  // Flush pending changes when the tab is closed or reloaded.
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') saveNow(); });

  /* ------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------ */

  loadRequest(req);
  markExample(typeof ui.example === 'number' ? ui.example : -1);
  showPanel(ui.panel || 'params');
  inputEditor.setValue(jsonState.input);
  validateInput();
  const hashView = location.hash.slice(1);
  showView(hashView === 'json' || hashView === 'builder' ? hashView : ui.view);
})();
