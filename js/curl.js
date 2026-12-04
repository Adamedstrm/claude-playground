/*
 * cURL command builder for API Studio.
 * Pure functions: takes a request description, returns the command and any issues.
 * Nothing here performs a network request.
 */
(function (root) {
  'use strict';

  const Json = root.JsonEngine || (typeof require === 'function' ? require('./json-engine.js') : null);

  const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
  const CONTENT_TYPES = {
    json: 'application/json',
    text: 'text/plain',
    form: 'application/x-www-form-urlencoded',
  };

  /** Quote a value for a POSIX shell using single quotes. */
  function shQuote(s) {
    if (s === '') return "''";
    if (/^[A-Za-z0-9_\-.,:/@%+=]+$/.test(s)) return s;
    return "'" + s.replace(/'/g, "'\\''") + "'";
  }

  function activeRows(rows) {
    return (rows || []).filter(function (r) { return r.enabled !== false && (r.key || r.value); });
  }

  /** Validate the URL. Returns { url, error }. */
  function checkUrl(raw) {
    const value = (raw || '').trim();
    if (!value) return { error: null, empty: true };
    if (/\s/.test(value)) return { error: 'The URL contains spaces. Encode them as %20 or remove them.' };
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return { error: 'Add http:// or https:// to the start of the URL.' };
    let url;
    try { url = new URL(value); } catch (e) { return { error: "This URL isn't valid. Check the host name and port." }; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'Only http:// and https:// URLs are supported.' };
    if (!url.hostname) return { error: 'The URL is missing a host name.' };
    return { url: url, error: null };
  }

  function encodeParam(s) {
    return encodeURIComponent(s).replace(/%20/g, '+');
  }

  /**
   * Split a query string off the URL into param rows.
   * Returns { base, params } or null when there is no query.
   */
  function extractQuery(raw) {
    const q = raw.indexOf('?');
    if (q === -1) return null;
    const hashAt = raw.indexOf('#', q);
    const query = raw.slice(q + 1, hashAt === -1 ? undefined : hashAt);
    const base = raw.slice(0, q) + (hashAt === -1 ? '' : raw.slice(hashAt));
    const params = query.split('&').filter(Boolean).map(function (pair) {
      const eq = pair.indexOf('=');
      const dec = function (s) { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } };
      return eq === -1
        ? { key: dec(pair), value: '', enabled: true }
        : { key: dec(pair.slice(0, eq)), value: dec(pair.slice(eq + 1)), enabled: true };
    });
    return { base: base, params: params };
  }

  /** Build the full URL with query params. */
  function buildUrl(url, params) {
    const rows = activeRows(params).filter(function (p) { return p.key; });
    let href = url.origin + url.pathname + url.search;
    if (rows.length) {
      href += (url.search ? '&' : '?') + rows.map(function (p) { return encodeParam(p.key) + '=' + encodeParam(p.value || ''); }).join('&');
    }
    return href + url.hash;
  }

  /** Check a header row. Returns an error message or null. */
  function checkHeader(row) {
    if (!row.key && row.value) return 'Add a header name, or clear the value.';
    if (row.key && !HEADER_NAME.test(row.key)) {
      if (/:/.test(row.key)) return 'Put the value in the value field, without the colon.';
      if (/\s/.test(row.key)) return "Header names can't contain spaces.";
      return 'Header names can only use letters, digits and - _ . ! # $ % & \' * + ^ ` | ~';
    }
    if (/[\r\n]/.test(row.value || '')) return "Header values can't contain line breaks.";
    return null;
  }

  /**
   * Generate a cURL command.
   * req: { method, url, params[], headers[], bodyType, bodyJson, bodyText, bodyForm[] }
   * opts: { multiline, longFlags, compactJson }
   * Returns { command, issues[], blocked }
   *   issues: { level: 'error'|'warning'|'info', message, field }
   */
  function generate(req, opts) {
    opts = opts || {};
    const issues = [];
    const method = (req.method || 'GET').toUpperCase();
    const urlCheck = checkUrl(req.url);

    if (urlCheck.empty) {
      return { command: '', issues: [{ level: 'info', field: 'url', message: 'Enter a request URL to generate the command.' }], blocked: true };
    }
    if (urlCheck.error) {
      return { command: '', issues: [{ level: 'error', field: 'url', message: urlCheck.error }], blocked: true };
    }

    activeRows(req.params).forEach(function (p) {
      if (!p.key && p.value) issues.push({ level: 'warning', field: 'params', message: 'A query parameter has a value but no name, so it was left out.' });
    });

    const href = buildUrl(urlCheck.url, req.params);
    const headers = [];
    let hasContentType = false;
    let headerErrors = 0;
    activeRows(req.headers).forEach(function (h) {
      if (checkHeader(h)) { headerErrors++; return; }
      if (h.key.toLowerCase() === 'content-type') hasContentType = true;
      headers.push(h.key + ': ' + (h.value || ''));
    });
    if (headerErrors) {
      issues.push({ level: 'error', field: 'headers', message: headerErrors === 1 ? 'One header is invalid and was left out. Fix it in the Headers tab.' : headerErrors + ' headers are invalid and were left out. Fix them in the Headers tab.' });
    }

    let data = [];
    const type = req.bodyType || 'none';
    if (type === 'json') {
      const src = req.bodyJson || '';
      if (src.trim()) {
        const result = Json.parse(src);
        if (result.ok) {
          data.push(['--data-raw', opts.compactJson ? Json.stringify(result.ast, '') : src.trim()]);
        } else {
          issues.push({ level: 'error', field: 'body', message: 'The JSON body is invalid at line ' + result.error.line + ', column ' + result.error.column + ': ' + result.error.message + ' It was included as written.' });
          data.push(['--data-raw', src.trim()]);
        }
      }
    } else if (type === 'text') {
      if (req.bodyText) data.push(['--data-raw', req.bodyText]);
    } else if (type === 'form') {
      activeRows(req.bodyForm).forEach(function (f) {
        if (!f.key) return;
        data.push(['--data-urlencode', f.key + '=' + (f.value || '')]);
      });
    }

    if (data.length && !hasContentType && CONTENT_TYPES[type]) {
      headers.push('Content-Type: ' + CONTENT_TYPES[type]);
      issues.push({ level: 'info', field: 'headers', message: 'Added "Content-Type: ' + CONTENT_TYPES[type] + '" to match the ' + (type === 'json' ? 'JSON' : type === 'form' ? 'form' : 'text') + ' body.' });
    }
    if (data.length && (method === 'GET' || method === 'DELETE')) {
      issues.push({ level: 'warning', field: 'body', message: 'Many servers ignore a body on ' + method + ' requests.' });
    }

    const flag = function (short, long) { return opts.longFlags ? long : short; };
    // cURL defaults to GET, or POST when data is present. Only add the method when it differs.
    const implied = data.length ? 'POST' : 'GET';
    let lead = 'curl';
    if (method !== implied) lead += ' ' + flag('-X', '--request') + ' ' + method;
    lead += ' ' + shQuote(href);
    const parts = [];
    headers.forEach(function (h) { parts.push(flag('-H', '--header') + ' ' + shQuote(h)); });
    data.forEach(function (d) { parts.push(d[0] + ' ' + shQuote(d[1])); });

    const sep = opts.multiline ? ' \\\n  ' : ' ';
    const command = [lead].concat(parts).join(sep);

    return { command: command, issues: issues, blocked: false };
  }

  const api = { generate: generate, shQuote: shQuote, checkUrl: checkUrl, checkHeader: checkHeader, extractQuery: extractQuery, buildUrl: buildUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CurlBuilder = api;
})(typeof window !== 'undefined' ? window : globalThis);
