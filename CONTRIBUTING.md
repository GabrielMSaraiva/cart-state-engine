# Contributing

## Development

Requirements:

- Node.js 20 or newer.
- npm 10 or newer.

```bash
npm ci
npm run check
```

## Pull requests

- Keep domain code independent from frameworks and infrastructure.
- Add tests for behavior changes and failure paths.
- Update architecture notes when boundaries or persistence formats change.
- Keep public API additions small and documented.
- Use concise, imperative commit messages.

## Snapshot compatibility

Never change persisted version 1 semantics silently. Introduce a new version and document migration behavior when compatibility cannot be preserved.
