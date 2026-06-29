# Contributing

Thanks for helping build TzIB.

## Development Setup

```bash
npm install
npm run build
npm test
```

## Design Rules

- Keep the AST, compiler, graph model, lab model, and runtime protocol framework-independent.
- Keep optional runtime adapters behind TzIB APIs.
- Do not add GPL or AGPL code to core packages.
- Prefer pure functions in parser and compiler code.
- Add focused tests for parser, compiler, graph evaluation, theme compilation, lab validation, and rendering behavior.

## Pull Requests

Please include:

- A short description of the user-facing change.
- Tests or a note explaining why tests were not added.
- Documentation updates for format or CLI changes.
- License notes for any new vendored or third-party code.
