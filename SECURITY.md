# Security Policy

Security reports should be sent privately to the maintainers listed in `GOVERNANCE.md`.

## Security Principles

- Restricted content must not be emitted into public static builds.
- JavaScript execution must use an isolated runtime adapter and must not expose secrets.
- Graph expressions must be parsed with a safe parser, not `eval` or `Function`.
- Unsafe HTML is escaped by default.
- Optional adapters such as Pyodide, DuckDB-Wasm, server execution, or PDF engines must sit behind TzIB-owned APIs.

## Supported Versions

The project is pre-1.0. Security fixes target the current `main` branch until release branches exist.
