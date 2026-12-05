import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTokenAmount, parseBridgeArgs, runBridge, BridgeError } from '../src/bridge.js';
import { main } from '../src/cli.js';

const walletEnv = { TASKMARKET_WALLET_ADDRESS: '0x1111111111111111111111111111111111111111' };

test('parses a valid amount using six-decimal token precision', () => {
  const parsed = parseTokenAmount('12.345600');
  assert.equal(parsed.baseUnits, 12345600n);
});

test('runs the Tempo bridge with exact parsed amount and destination', async () => {
  let request;
  const result = await runBridge({
    amount: '1.25',
    env: walletEnv,
    provider: async (input) => { request = input; return { txId: '0xtx123' }; }
  });
  assert.equal(result.txId, '0xtx123');
  assert.equal(request.amountBaseUnits, 1250000n);
  assert.equal(request.destinationNetwork, 'tempo');
  assert.equal(request.walletAddress, walletEnv.TASKMARKET_WALLET_ADDRESS);
});

for (const value of ['', 'abc', '0', '0.000000', '-1', '1.0000001']) {
  test(`rejects malformed or non-positive amount ${JSON.stringify(value)}`, () => {
    assert.throws(() => parseTokenAmount(value), BridgeError);
  });
}

test('rejects unsupported destination before provider invocation', async () => {
  await assert.rejects(() => runBridge({ amount: '1', destination: 'base', env: walletEnv, provider: async () => ({ txId: 'bad' }) }), /Only "tempo" is supported/);
});

test('rejects missing wallet without invoking provider', async () => {
  let called = false;
  await assert.rejects(() => runBridge({ amount: '1', env: {}, provider: async () => { called = true; return { txId: 'bad' }; } }), /Wallet configuration is missing/);
  assert.equal(called, false);
});

test('rejects missing provider configuration safely', async () => {
  await assert.rejects(() => runBridge({ amount: '1', env: walletEnv }), /provider is not configured/);
});

test('preserves provider failure context and returns nonzero CLI status', async () => {
  const errors = [];
  const code = await main(['wallet', 'bridge', '--to', 'tempo', '1'], walletEnv, { log() {}, error(message) { errors.push(message); } });
  assert.equal(code, 1);
  assert.match(errors[0], /provider is not configured/);
  await assert.rejects(() => runBridge({ amount: '1', env: walletEnv, provider: async () => { throw new Error('RPC unavailable'); } }), /Tempo bridge failed: RPC unavailable/);
});

test('documents help and exact command shape', async () => {
  const lines = [];
  const code = await main(['wallet', 'bridge', '--help'], {}, { log(message) { lines.push(message); }, error() {} });
  assert.equal(code, 0);
  assert.match(lines.join('\n'), /taskmarket wallet bridge --to tempo <amount>/);
});

test('rejects malformed command shape', () => {
  assert.throws(() => parseBridgeArgs(['wallet', 'bridge', '--to', 'tempo']), /Usage/);
});
