#!/usr/bin/env node
import { parseBridgeArgs, runBridge, BridgeError } from './bridge.js';

const HELP = `Usage: taskmarket wallet bridge --to tempo <amount>

Bridge a positive Base payment-token amount to Tempo through a configured provider.

Amount format: decimal token amount with up to 6 fractional digits; zero and negative amounts are rejected.
Supported destination: tempo
Required configuration:
  TASKMARKET_WALLET_ADDRESS       wallet address supplied to the existing wallet abstraction
  TASKMARKET_TEMPO_BRIDGE_PROVIDER absolute path to the configured bridge adapter module

The adapter is responsible for using the repository's wallet signing, network, RPC, and bridge protocol abstractions.
This command never prints private keys, credentials, or raw signed payloads.
`;

export async function main(argv = process.argv.slice(2), env = process.env, io = console) {
  try {
    const parsed = parseBridgeArgs(argv);
    if (parsed.help) {
      io.log(HELP);
      return 0;
    }
    const result = await runBridge({ amount: parsed.amount, destination: parsed.destination, env });
    io.log(JSON.stringify({ ok: true, status: 'completed', destination: result.destination, amount: result.amount, txId: result.txId }));
    return 0;
  } catch (error) {
    const message = error instanceof BridgeError ? error.message : `Unexpected bridge error: ${error.message}`;
    io.error(`Error: ${message}`);
    return 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const exitCode = await main();
  process.exitCode = exitCode;
}
