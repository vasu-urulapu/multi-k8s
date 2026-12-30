const assert = require('node:assert/strict');
const { test } = require('node:test');
const fib = require('../fib');

test('fib', () => assert.deepEqual([0, 1, 2, 3, 4, 10].map(fib), [1, 1, 2, 3, 5, 89]));
