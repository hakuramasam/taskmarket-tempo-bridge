# Implementation notes

The repository began empty, so the implementation establishes the smallest safe CLI/provider seam rather than guessing a bridge protocol. `src/bridge.js` owns exact command parsing, six-decimal positive amount validation, Tempo destination selection, wallet/provider configuration checks, and normalized error propagation. `src/cli.js` owns user-facing output and exit codes.

A real bridge adapter should be supplied once the requester provides the intended wallet and bridge abstractions. It must perform signing and submission through those existing abstractions and return a transaction identifier; no endpoint, contract, token, or private-key handling is hard-coded here.

Run `npm test` to execute the Node built-in regression suite.
