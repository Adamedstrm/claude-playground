/*
 * JSON engine for API Studio.
 *
 * A small, strict JSON parser that builds a syntax tree instead of a JS value.
 * Working from the tree lets us:
 *   - report errors with an exact line and column plus a plain-language hint,
 *   - keep numbers exactly as written (no precision loss on big integers),
 *   - keep key order and detect duplicate keys,
 *   - format, minify and sort keys without round-tripping through JSON.parse.
 */
(function (root) {
  'use strict';

  class JsonError extends Error {
    constructor(message, offset, hint) {
      super(message);
      this.offset = offset;
      this.hint = hint || '';
    }
  }

  function describeChar(ch) {
    if (ch === undefined) return 'end of input';
    if (ch === '\n') return 'a line break';
    if (ch === '\t') return 'a tab';
    if (ch === ' ') return 'a space';
    return '"' + ch + '"';
  }

  function parse(text) {
    let i = 0;
    const len = text.length;
    const warnings = [];

    // Skip a leading byte order mark, which some editors add.
    if (text.charCodeAt(0) === 0xfeff) i = 1;

    function ws() {
      while (i < len) {
        const c = text[i];
        if (c === ' ' || c === '\n' || c === '\r' || c === '\t') i++;
        else break;
      }
    }

    function fail(message, offset, hint) {
      throw new JsonError(message, offset === undefined ? i : offset, hint);
    }

    function readWord() {
      const m = /[A-Za-z_$][\w$]*/y;
      m.lastIndex = i;
      const r = m.exec(text);
      return r ? r[0] : '';
    }

    function value(depth) {
      ws();
      if (depth > 500) fail('The document is nested too deeply (more than 500 levels).');
      const c = text[i];
      if (c === '{') return object(depth);
      if (c === '[') return array(depth);
      if (c === '"') return string();
      if (c === '-' || (c >= '0' && c <= '9')) return number();
      if (c === undefined) fail('Unexpected end of input. A value was expected here.');
      if (c === "'") fail('Strings must use double quotes.', i, "Replace the single quotes with double quotes, for example \"name\".");
      if (c === '/') fail("Comments aren't allowed in JSON.", i, 'Remove the comment. JSON has no comment syntax.');
      if (c === '+') fail("Numbers can't start with a plus sign.", i, 'Remove the "+".');
      if (c === '.') fail('Numbers must start with a digit.', i, 'Write 0.5 instead of .5.');
      if (c === '}' || c === ']') fail('Expected a value but found ' + describeChar(c) + '.', i, 'There may be a trailing comma just before this point.');
      if (c === ',') fail('Expected a value but found a comma.', i, 'Remove the extra comma.');

      const word = readWord();
      if (word === 'true' || word === 'false' || word === 'null') {
        const start = i;
        i += word.length;
        return { type: word === 'null' ? 'null' : 'boolean', raw: word, start: start };
      }
      if (word) {
        const lower = word.toLowerCase();
        let hint = 'Wrap text values in double quotes.';
        if (lower === 'true' || lower === 'false' || lower === 'null') hint = 'Literals are lowercase in JSON: use ' + lower + '.';
        else if (word === 'undefined') hint = 'JSON has no undefined. Use null, or leave the property out.';
        else if (word === 'NaN' || word === 'Infinity') hint = 'JSON numbers must be finite. Use null or a string instead.';
        fail('"' + word + '" isn\'t a valid JSON value.', i, hint);
      }
      fail('Unexpected character ' + describeChar(c) + '.');
    }

    function object(depth) {
      const start = i;
      i++; // {
      const members = [];
      const seen = new Map();
      ws();
      if (text[i] === '}') { i++; return { type: 'object', members: members, start: start }; }
      let lastComma = -1;
      for (;;) {
        ws();
        const c = text[i];
        if (c === '}' && lastComma >= 0) fail('Trailing comma before the closing brace.', lastComma, 'Remove the comma after the last property.');
        if (c === undefined) fail('Unexpected end of input. The object that starts at line ' + lineCol(text, start).line + ' is never closed.', i, 'Add a closing "}".');
        if (c === "'") fail('Property names must use double quotes.', i, 'Replace the single quotes with double quotes.');
        if (c !== '"') {
          const word = readWord();
          if (word) fail('Property names must be wrapped in double quotes.', i, 'Write "' + word + '" instead of ' + word + '.');
          fail('Expected a property name in double quotes but found ' + describeChar(c) + '.');
        }
        const keyNode = string();
        const key = keyNode.decoded;
        if (seen.has(key)) warnings.push({ message: 'Duplicate key "' + key + '". Only the last value is kept by most parsers.', offset: keyNode.start });
        seen.set(key, true);
        ws();
        if (text[i] !== ':') fail('Expected a colon after the property name "' + key + '".', i, 'Add ":" between the name and its value.');
        i++;
        const val = value(depth + 1);
        members.push({ key: keyNode, value: val });
        ws();
        const n = text[i];
        if (n === ',') { lastComma = i; i++; continue; }
        if (n === '}') { i++; return { type: 'object', members: members, start: start }; }
        if (n === undefined) fail('Unexpected end of input. The object that starts at line ' + lineCol(text, start).line + ' is never closed.', i, 'Add a closing "}".');
        if (n === '"') fail('Expected a comma between properties.', i, 'Add a comma at the end of the previous line.');
        fail('Expected a comma or a closing brace after the property value, but found ' + describeChar(n) + '.');
      }
    }

    function array(depth) {
      const start = i;
      i++; // [
      const items = [];
      ws();
      if (text[i] === ']') { i++; return { type: 'array', items: items, start: start }; }
      let lastComma = -1;
      for (;;) {
        ws();
        if (text[i] === ']' && lastComma >= 0) fail('Trailing comma before the closing bracket.', lastComma, 'Remove the comma after the last item.');
        if (text[i] === undefined) fail('Unexpected end of input. The array that starts at line ' + lineCol(text, start).line + ' is never closed.', i, 'Add a closing "]".');
        items.push(value(depth + 1));
        ws();
        const n = text[i];
        if (n === ',') { lastComma = i; i++; continue; }
        if (n === ']') { i++; return { type: 'array', items: items, start: start }; }
        if (n === undefined) fail('Unexpected end of input. The array that starts at line ' + lineCol(text, start).line + ' is never closed.', i, 'Add a closing "]".');
        if (n === '}') fail('Found "}" where the array should close.', i, 'Close the array with "]" first.');
        fail('Expected a comma or a closing bracket after the array item, but found ' + describeChar(n) + '.', i, 'Add a comma between items.');
      }
    }

    function string() {
      const start = i;
      i++; // opening quote
      for (;;) {
        if (i >= len) fail('This string is never closed.', start, 'Add a closing double quote.');
        const c = text[i];
        const code = text.charCodeAt(i);
        if (c === '"') { i++; break; }
        if (c === '\\') {
          const e = text[i + 1];
          if (e === 'u') {
            if (!/^[0-9a-fA-F]{4}$/.test(text.substr(i + 2, 4))) fail('Invalid unicode escape. \\u must be followed by four hex digits.', i);
            i += 6;
            continue;
          }
          if ('"\\/bfnrt'.indexOf(e) === -1 || e === undefined) fail('Invalid escape sequence "\\' + (e || '') + '".', i, 'Valid escapes are \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\uXXXX.');
          i += 2;
          continue;
        }
        if (code < 0x20) {
          if (c === '\n' || c === '\r') fail('Line break inside a string.', i, 'Close the string before the line ends, or write the break as \\n.');
          fail('Unescaped control character inside a string.', i, c === '\t' ? 'Write the tab as \\t.' : 'Escape it with \\u' + code.toString(16).padStart(4, '0') + '.');
        }
        i++;
      }
      const raw = text.slice(start, i);
      return { type: 'string', raw: raw, decoded: JSON.parse(raw), start: start };
    }

    function number() {
      const start = i;
      const re = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
      re.lastIndex = i;
      const m = re.exec(text);
      if (!m) {
        if (text[i] === '-') fail('A minus sign must be followed by a digit.', i);
        fail('Invalid number.', i);
      }
      i += m[0].length;
      const next = text[i];
      if (m[0].replace('-', '') === '0' && next >= '0' && next <= '9') fail("Numbers can't have leading zeros.", start, 'Remove the leading 0, or wrap the value in quotes if it is an ID.');
      if (next === '.') fail('A decimal point must be followed by digits.', i, 'Write 1.0 instead of 1.');
      if (next === 'e' || next === 'E') fail('An exponent must be followed by digits.', i);
      if (next !== undefined && /[A-Za-z0-9_]/.test(next)) fail('Unexpected character ' + describeChar(next) + ' after a number.', i);
      return { type: 'number', raw: m[0], start: start };
    }

    try {
      ws();
      if (i >= len) {
        return { ok: false, empty: true, error: { message: 'Nothing to check yet. Paste or type some JSON.', hint: '', offset: 0, line: 1, column: 1 } };
      }
      const ast = value(0);
      ws();
      if (i < len) {
        fail('Unexpected content after the end of the JSON value.', i, 'A document holds exactly one value. Wrap multiple values in an array, or check for an extra closing bracket.');
      }
      return {
        ok: true,
        ast: ast,
        warnings: warnings.map(function (w) { return Object.assign({}, w, lineCol(text, w.offset)); }),
      };
    } catch (e) {
      if (!(e instanceof JsonError)) throw e;
      const pos = lineCol(text, e.offset);
      return { ok: false, error: { message: e.message, hint: e.hint, offset: e.offset, line: pos.line, column: pos.column } };
    }
  }

  function lineCol(text, offset) {
    let line = 1;
    let last = -1;
    for (let k = 0; k < offset && k < text.length; k++) {
      if (text[k] === '\n') { line++; last = k; }
    }
    return { line: line, column: offset - last };
  }

  function compareKeys(a, b) {
    const ka = a.key.decoded;
    const kb = b.key.decoded;
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  }

  /**
   * Serialise a syntax tree. indent '' minifies.
   */
  function stringify(node, indent, sortKeys) {
    const nl = indent ? '\n' : '';
    const colon = indent ? ': ' : ':';
    function out(n, pad) {
      switch (n.type) {
        case 'object': {
          if (!n.members.length) return '{}';
          const inner = pad + indent;
          const members = sortKeys ? n.members.slice().sort(compareKeys) : n.members;
          return '{' + nl + members.map(function (m) {
            return inner + m.key.raw + colon + out(m.value, inner);
          }).join(',' + nl) + nl + pad + '}';
        }
        case 'array': {
          if (!n.items.length) return '[]';
          const inner = pad + indent;
          return '[' + nl + n.items.map(function (it) { return inner + out(it, inner); }).join(',' + nl) + nl + pad + ']';
        }
        default:
          return n.raw;
      }
    }
    return out(node, '');
  }

  function stats(node) {
    let objects = 0, arrays = 0, keys = 0, maxDepth = 0;
    (function walk(n, d) {
      if (d > maxDepth) maxDepth = d;
      if (n.type === 'object') { objects++; keys += n.members.length; n.members.forEach(function (m) { walk(m.value, d + 1); }); }
      else if (n.type === 'array') { arrays++; n.items.forEach(function (it) { walk(it, d + 1); }); }
    })(node, 0);
    return { objects: objects, arrays: arrays, keys: keys, depth: maxDepth, rootType: node.type };
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /**
   * Syntax highlight text that is known to be valid JSON. Returns HTML.
   */
  function highlight(text) {
    const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}\[\]])|([,:])/g;
    let html = '';
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      html += escapeHtml(text.slice(last, m.index));
      if (m[1]) {
        html += m[2]
          ? '<span class="t-key">' + escapeHtml(m[1]) + '</span><span class="t-punc">' + m[2] + '</span>'
          : '<span class="t-str">' + escapeHtml(m[1]) + '</span>';
      } else if (m[3]) html += '<span class="t-num">' + m[3] + '</span>';
      else if (m[4]) html += '<span class="t-bool">' + m[4] + '</span>';
      else if (m[5]) html += '<span class="t-null">' + m[5] + '</span>';
      else if (m[6]) html += '<span class="t-brace">' + m[6] + '</span>';
      else html += '<span class="t-punc">' + m[7] + '</span>';
      last = re.lastIndex;
    }
    return html + escapeHtml(text.slice(last));
  }

  const api = { parse: parse, stringify: stringify, stats: stats, highlight: highlight, lineCol: lineCol, escapeHtml: escapeHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JsonEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
