// Dependency-free tests for rules.js — run with `npm test`.
// Uses Node's built-in assert; no test framework required.

const assert = require('assert');
const rules = require('../rules.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`      ${error.message}`);
  }
}

// Deterministic config so tests don't depend on the machine's real clock.
// productivityHours {start:0,end:24} => never "outside hours" (time rule off).
rules.applyConfig({
  unproductiveSites: ['youtube.com', 'reddit.com', 'x.com', 'instagram.com'],
  timeSensitiveSites: ['hulu.com'],
  productivityHours: { start: 0, end: 24 }
});

console.log('isUnproductive — blocked domains');
test('flags a bare blocked domain', () => {
  assert.strictEqual(rules.isUnproductive('https://youtube.com/'), true);
});
test('flags subdomains of a blocked domain', () => {
  assert.strictEqual(rules.isUnproductive('https://www.youtube.com/feed'), true);
  assert.strictEqual(rules.isUnproductive('https://old.reddit.com/r/news'), true);
});
test('does NOT flag look-alike domains', () => {
  assert.strictEqual(rules.isUnproductive('https://notyoutube.com.evil.test/'), false);
});

console.log('isUnproductive — domain-scoped patterns');
test('flags YouTube watch URLs', () => {
  assert.strictEqual(rules.isUnproductive('https://m.youtube.com/watch?v=abc'), true);
});
test('flags X status URLs', () => {
  assert.strictEqual(rules.isUnproductive('https://x.com/u/status/1'), true);
});
test('does NOT false-positive on /p/ off-domain', () => {
  assert.strictEqual(rules.isUnproductive('https://github.com/user/repo/p/thing'), false);
});
test('does NOT false-positive on /r/ off-domain', () => {
  assert.strictEqual(rules.isUnproductive('https://docs.example.com/r/handbook'), false);
});

console.log('isUnproductive — productive sites');
test('allows a normal work site', () => {
  assert.strictEqual(rules.isUnproductive('https://docs.google.com/document/d/1'), false);
  assert.strictEqual(rules.isUnproductive('https://news.ycombinator.com/item?id=1'), false);
});
test('handles invalid URLs without throwing', () => {
  const originalError = console.error;
  console.error = () => {}; // silence the expected caught-error log
  try {
    assert.strictEqual(rules.isUnproductive('not a url'), false);
  } finally {
    console.error = originalError;
  }
});

console.log('time-sensitive rule');
test('inside productivity hours => not flagged', () => {
  rules.applyConfig({ productivityHours: { start: 0, end: 24 } });
  assert.strictEqual(rules.isUnproductive('https://hulu.com/watch'), false);
});
test('outside productivity hours => flagged', () => {
  rules.applyConfig({ productivityHours: { start: 0, end: 0 } });
  assert.strictEqual(rules.isUnproductive('https://hulu.com/watch'), true);
});

console.log('getUnproductiveReason');
test('reports the matched domain', () => {
  rules.applyConfig({ productivityHours: { start: 0, end: 24 } });
  assert.strictEqual(rules.getUnproductiveReason('https://youtube.com/'), 'Unproductive domain: youtube.com');
});
test('reports a pattern label when the host is not itself blocked', () => {
  // x.com not in the blocklist here, so the /status/ pattern is what matches.
  rules.applyConfig({ unproductiveSites: ['youtube.com'], productivityHours: { start: 0, end: 24 } });
  assert.strictEqual(rules.getUnproductiveReason('https://x.com/u/status/1'), 'Tweet');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
