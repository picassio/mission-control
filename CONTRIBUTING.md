# Contributing to Mission Control

## Development Setup

1. Fork and clone the repository
2. Install dependencies: `bun install`
3. Copy `.env.example` to `.env.local` and configure (or run `./scripts/setup-supabase.sh`)
4. Start dev server: `bun run dev`

## Code Style

- **Max 700 lines per file** (enforced by ESLint)
- **TypeScript** for all code
- **Tailwind CSS** for styling
- Use **Prettier** for formatting

## Pull Request Process

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes
3. Run tests: `bun run test`
4. Run lint: `bun run lint`
5. Run typecheck: `bun run typecheck`
6. Commit with descriptive message
7. Push and create PR

## Testing

- Unit tests in `src/**/*.test.ts(x)`
- Security tests in `tests/security/`
- E2E tests in `e2e/`

```bash
bun run test        # Unit tests
bun run test:e2e    # E2E tests
```

## Project Structure

```
src/
├── components/     # Reusable UI components
├── hooks/          # Custom React hooks
├── lib/
│   ├── api/        # Supabase API modules
│   └── ...         # Utility functions
├── pages/          # Page components
├── stores/         # Zustand state stores
└── test/           # Test utilities
```

## Database Changes

1. Add migration to `supabase/migrations/`
2. Update types in `src/lib/database.types.ts`
3. Update relevant API in `src/lib/api/`
