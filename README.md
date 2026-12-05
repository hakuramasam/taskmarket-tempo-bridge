# Taskmarket Tempo Bridge CLI

This repository contains a minimal, testable implementation of the exact command requested by Taskmarket task `TSK-5DZR4P7A`:

```bash
taskmarket wallet bridge --to tempo <amount>
```

## Safety boundary

The supplied repository was empty and did not include a wallet, provider, bridge protocol, endpoint, contract address, or token configuration. This implementation therefore provides a thin adapter boundary instead of inventing protocol details. The CLI validates inputs and refuses to sign or submit unless an explicit provider module is configured.

The provider must export a default function or named `bridge` function. It receives:

```js
{
  amount, amountBaseUnits, decimals,
  sourceNetwork: 'base', destinationNetwork: 'tempo',
  walletAddress, env
}
```

It must return `{ txId: '<transaction identifier>' }`. The provider is the place to connect the real repository wallet, signer, RPC, and bridge protocol once those project-specific abstractions are supplied. The CLI never logs private keys, credentials, or raw signed payloads.

## Configuration

```bash
export TASKMARKET_WALLET_ADDRESS=0x...
export TASKMARKET_TEMPO_BRIDGE_PROVIDER=/absolute/path/to/provider.js
node src/cli.js wallet bridge --to tempo 12.5
```

Amounts are positive token amounts with up to six fractional digits. Validation occurs before the provider is loaded or invoked. Unsupported destinations, missing wallet configuration, missing provider configuration, and provider failures exit nonzero with an actionable message.

## Tests

```bash
npm test
```

Tests cover valid execution with an injected provider, exact six-decimal parsing, malformed/zero/negative/over-precision amounts, unsupported destinations, missing wallet/configuration, provider failure propagation, help output, and malformed command shape.
