import { pathToFileURL } from 'node:url';

export class BridgeError extends Error {
  constructor(message, code = 'bridge_error', options = {}) {
    super(message, options);
    this.name = 'BridgeError';
    this.code = code;
  }
}

export function parseTokenAmount(value, decimals = 6) {
  if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value)) {
    throw new BridgeError('Amount must be a positive decimal number, for example 12.5.', 'invalid_amount');
  }
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > decimals) {
    throw new BridgeError(`Amount supports at most ${decimals} decimal places.`, 'invalid_amount');
  }
  const baseUnits = BigInt(whole) * 10n ** BigInt(decimals) + BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
  if (baseUnits <= 0n) {
    throw new BridgeError('Amount must be greater than zero.', 'invalid_amount');
  }
  return { display: value, baseUnits, decimals };
}

export function parseBridgeArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) return { help: true };
  if (argv.length !== 5 || argv[0] !== 'wallet' || argv[1] !== 'bridge' || argv[2] !== '--to') {
    throw new BridgeError('Usage: taskmarket wallet bridge --to tempo <amount>', 'usage');
  }
  if (argv[3] !== 'tempo') {
    throw new BridgeError(`Unsupported bridge destination "${argv[3]}". Only "tempo" is supported.`, 'unsupported_destination');
  }
  return { destination: 'tempo', amount: parseTokenAmount(argv[4]) };
}

export async function loadProvider(modulePath) {
  if (!modulePath) {
    throw new BridgeError('Tempo bridge provider is not configured. Set TASKMARKET_TEMPO_BRIDGE_PROVIDER to an adapter module.', 'missing_configuration');
  }
  try {
    const loaded = await import(pathToFileURL(modulePath).href);
    const provider = loaded.default ?? loaded.bridge;
    if (typeof provider !== 'function') throw new Error('module must export a default function or named bridge function');
    return provider;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    throw new BridgeError(`Unable to load Tempo bridge provider: ${error.message}`, 'provider_load_failed', { cause: error });
  }
}

export async function runBridge({ amount, destination = 'tempo', env = process.env, provider } = {}) {
  if (destination !== 'tempo') {
    throw new BridgeError(`Unsupported bridge destination "${destination}". Only "tempo" is supported.`, 'unsupported_destination');
  }
  const parsed = typeof amount === 'string' ? parseTokenAmount(amount) : amount;
  if (!parsed || typeof parsed.baseUnits !== 'bigint' || parsed.baseUnits <= 0n) {
    throw new BridgeError('A positive amount is required.', 'invalid_amount');
  }
  const walletAddress = env.TASKMARKET_WALLET_ADDRESS;
  if (!walletAddress) {
    throw new BridgeError('Wallet configuration is missing: set TASKMARKET_WALLET_ADDRESS or use the repository wallet abstraction.', 'missing_wallet');
  }
  if (!provider) provider = await loadProvider(env.TASKMARKET_TEMPO_BRIDGE_PROVIDER);
  try {
    const result = await provider({
      amount: parsed.display,
      amountBaseUnits: parsed.baseUnits,
      decimals: parsed.decimals,
      sourceNetwork: 'base',
      destinationNetwork: 'tempo',
      walletAddress,
      env
    });
    if (!result || typeof result.txId !== 'string' || result.txId.length === 0) {
      throw new Error('provider returned no transaction identifier');
    }
    return { txId: result.txId, destination: 'tempo', amount: parsed.display, amountBaseUnits: parsed.baseUnits };
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    throw new BridgeError(`Tempo bridge failed: ${error.message}`, 'provider_failed', { cause: error });
  }
}
