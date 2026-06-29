# TzIB Vendor Policy

TzIB core currently vendors no third-party runtime subsystems.

If a subsystem is vendored under `packages/vendor/*`, it must include:

- `LICENSE`
- `UPSTREAM.md`
- `PATCHES.md`
- `VERSION`
- `SECURITY.md`

Vendored code should be MIT, BSD, or Apache-2.0 compatible. GPL and AGPL code must not be added to the core.
