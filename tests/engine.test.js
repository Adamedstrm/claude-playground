// Run with: node tests/engine.test.js
const assert = require('assert');
const J = require('../js/json-engine.js');
global.JsonEngine = J;
const C = require('../js/curl.js');

let passed = 0;
function test(name, fn) { try { fn(); passed++; } catch (e) { console.error('FAIL', name, '\n ', e.message); process.exitCode = 1; } }
const err = (s) => { const r = J.parse(s); assert.ok(!r.ok, 'expected error for ' + s); return r.error; };

test('valid round trip', () => {
  const r = J.parse('{"a":[1,2,{"b":null}],"c":true}');
  assert.ok(r.ok);
  assert.strictEqual(J.stringify(r.ast, '  '), '{\n  "a": [\n    1,\n    2,\n    {\n      "b": null\n    }\n  ],\n  "c": true\n}');
  assert.strictEqual(J.stringify(r.ast, ''), '{"a":[1,2,{"b":null}],"c":true}');
});
test('big numbers preserved', () => {
  const r = J.parse('{"id": 12345678901234567890123, "f": 1.50e+10}');
  assert.strictEqual(J.stringify(r.ast, ''), '{"id":12345678901234567890123,"f":1.50e+10}');
});
test('sort keys', () => {
  const r = J.parse('{"b":1,"a":{"d":1,"c":2}}');
  assert.strictEqual(J.stringify(r.ast, '', true), '{"a":{"c":2,"d":1},"b":1}');
});
test('escapes kept', () => {
  const r = J.parse('["a\\"b\\u00e9\\n"]');
  assert.ok(r.ok); assert.strictEqual(J.stringify(r.ast, ''), '["a\\"b\\u00e9\\n"]');
});
test('empty', () => { const r = J.parse('  \n'); assert.ok(r.empty); });
test('trailing comma object', () => { const e = err('{\n  "a": 1,\n}'); assert.match(e.message, /Trailing comma/); assert.strictEqual(e.line, 2); assert.strictEqual(e.column, 9); });
test('trailing comma array', () => { assert.match(err('[1,2,]').message, /Trailing comma/); });
test('missing comma', () => { const e = err('{"a": 1\n "b": 2}'); assert.match(e.message, /comma/); assert.strictEqual(e.line, 2); });
test('single quotes', () => { assert.match(err("{'a': 1}").message, /double quotes/); });
test('unquoted key', () => { const e = err('{a: 1}'); assert.match(e.message, /double quotes/); assert.match(e.hint, /"a"/); });
test('comment', () => { assert.match(err('{"a":1 // x\n}').message, /comma|Comments/); assert.match(err('// x\n{}').message, /Comments/); });
test('True', () => { assert.match(err('{"a": True}').hint, /lowercase/); });
test('undefined', () => { assert.match(err('[undefined]').hint, /undefined/); });
test('unclosed obj', () => { assert.match(err('{"a": {"b": 1}').message, /never closed/); });
test('unclosed string', () => { assert.match(err('{"a": "abc').message, /never closed/); });
test('newline in string', () => { assert.match(err('{"a": "ab\nc"}').message, /Line break/); });
test('leading zero', () => { assert.match(err('[01]').message, /leading zeros/); });
test('bad escape', () => { assert.match(err('["\\x"]').message, /escape/); });
test('extra content', () => { assert.match(err('{} {}').message, /after the end/); });
test('decimal', () => { assert.match(err('[1.]').message, /decimal/); });
test('duplicate warning', () => { const r = J.parse('{"a":1,"a":2}'); assert.ok(r.ok); assert.strictEqual(r.warnings.length, 1); });
test('matches JSON.parse on valid docs', () => {
  const docs = ['0', '-0.5e-3', '"x"', '[]', '{}', '[[[]]]', '{"a":{"b":[true,false,null,"\\/"]}}'];
  docs.forEach(d => { const r = J.parse(d); assert.ok(r.ok, d); assert.deepStrictEqual(JSON.parse(J.stringify(r.ast, '  ')), JSON.parse(d)); });
});
test('highlight escapes html', () => { assert.ok(!J.highlight('["<b>"]').includes('<b>')); });

// cURL
const base = { method: 'GET', url: 'https://api.lumenfreight.example/v2/shipments', params: [], headers: [], bodyType: 'none' };
test('simple get', () => { assert.strictEqual(C.generate(base).command, 'curl https://api.lumenfreight.example/v2/shipments'); });
test('empty url blocked', () => { const r = C.generate({ ...base, url: '' }); assert.ok(r.blocked); assert.strictEqual(r.issues[0].level, 'info'); });
test('no scheme', () => { assert.match(C.generate({ ...base, url: 'api.x.example' }).issues[0].message, /http/); });
test('params', () => {
  const r = C.generate({ ...base, params: [{ key: 'status', value: 'in transit', enabled: true }, { key: 'x', value: '1', enabled: false }] });
  assert.strictEqual(r.command, "curl 'https://api.lumenfreight.example/v2/shipments?status=in+transit'");
});
test('post json multiline', () => {
  const r = C.generate({ ...base, method: 'POST', bodyType: 'json', bodyJson: '{ "a": "it\'s" }', headers: [{ key: 'Accept', value: 'application/json', enabled: true }] }, { multiline: true, compactJson: true });
  assert.strictEqual(r.command, "curl https://api.lumenfreight.example/v2/shipments \\\n  -H 'Accept: application/json' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{\"a\":\"it'\\''s\"}'");
});
test('put long flags', () => {
  const r = C.generate({ ...base, method: 'PUT', bodyType: 'text', bodyText: 'hi' }, { longFlags: true });
  assert.strictEqual(r.command, "curl --request PUT https://api.lumenfreight.example/v2/shipments --header 'Content-Type: text/plain' --data-raw hi");
});
test('delete no body', () => { assert.strictEqual(C.generate({ ...base, method: 'DELETE' }).command, 'curl -X DELETE https://api.lumenfreight.example/v2/shipments'); });
test('get with body warns and adds -X', () => {
  const r = C.generate({ ...base, bodyType: 'text', bodyText: 'x' });
  assert.match(r.command, /-X GET/); assert.ok(r.issues.some(i => i.level === 'warning'));
});
test('invalid header', () => {
  const r = C.generate({ ...base, headers: [{ key: 'Bad Name', value: 'v', enabled: true }] });
  assert.ok(r.issues.some(i => i.level === 'error')); assert.ok(!r.command.includes('Bad'));
});
test('invalid json body', () => { const r = C.generate({ ...base, method: 'POST', bodyType: 'json', bodyJson: '{a:1}' }); assert.ok(r.issues.some(i => /line 1, column 2/.test(i.message))); });
test('form', () => {
  const r = C.generate({ ...base, method: 'POST', bodyType: 'form', bodyForm: [{ key: 'a', value: 'b c', enabled: true }] });
  assert.strictEqual(r.command, "curl https://api.lumenfreight.example/v2/shipments -H 'Content-Type: application/x-www-form-urlencoded' --data-urlencode 'a=b c'");
});
test('extract query', () => {
  const r = C.extractQuery('https://x.example/a?b=1&c=hello%20world#frag');
  assert.strictEqual(r.base, 'https://x.example/a#frag');
  assert.deepStrictEqual(r.params.map(p => [p.key, p.value]), [['b', '1'], ['c', 'hello world']]);
});
test('shQuote', () => { assert.strictEqual(C.shQuote("a'b"), "'a'\\''b'"); assert.strictEqual(C.shQuote('$HOME'), "'$HOME'"); });

console.log(passed + ' tests passed');
