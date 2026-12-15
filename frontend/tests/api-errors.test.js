import test from 'node:test';
import assert from 'node:assert/strict';
import { apiErrorMessage } from '../src/api-errors.js';

test('preserves useful HTTP error messages', () => {
  assert.equal(apiErrorMessage(' Local API only '), 'Local API only');
});

test('combines validation messages without echoing input or metadata', () => {
  assert.equal(apiErrorMessage([
    { loc: ['body', 'url'], msg: 'URL is too short', input: 'private fixture', ctx: { error: 'internal fixture' } },
    { msg: ' Select a ZIP file ' },
  ]), 'URL is too short; Select a ZIP file');
});

test('ignores malformed validation entries while retaining valid messages', () => {
  assert.equal(apiErrorMessage([null, {}, 'raw text', { msg: 123 }, { msg: ' ' }, { msg: 'Try again' }]), 'Try again');
});

test('uses a readable fallback for unknown detail shapes', () => {
  for (const detail of [undefined, null, false, 422, '', ' ', {}, { input: 'private fixture' }, [], [null, { msg: {} }]]) {
    assert.equal(apiErrorMessage(detail), 'Request failed');
    assert.equal(apiErrorMessage(detail, 'Upload failed'), 'Upload failed');
  }
});
