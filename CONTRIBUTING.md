# Contributing

Thanks for helping improve AgroPesa! This guide explains how to propose changes to the frontend.

## Setting up

1. Install Node.js 22 LTS or later.
2. Clone the repository and install the dependencies:
   ```bash
   npm install
   ```
3. Start the app (set `useMock: true` in `environment.development.ts` to run it without a backend):
   ```bash
   npm start
   ```

## Workflow

1. Create a branch from `main` with a descriptive name:
   - `feat/shrinkage-log`
   - `fix/weighings-total`
   - `docs/readme`
2. Make small commits following [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
   - `feat: add grade filter to sales`
   - `fix: correct rounding of the amount payable`
   - `docs: explain how to connect the backend`
   - `refactor:`, `test:`, `chore:`, `style:`
3. Before opening the pull request, make sure everything passes (CI runs the same checks and blocks the merge on failure):
   ```bash
   npm run lint             # ESLint (Angular, TypeScript and accessibility rules)
   npm run format:check     # Prettier formatting (npm run format fixes it)
   npm test                 # unit tests
   npm run build            # production build with no errors or warnings
   ```
4. Open the pull request describing what changes, why, and how to test it. Add screenshots if the UI changes.
5. Update `CHANGELOG.md` under `[Unreleased]`.

## Code rules

- **Language**: code, identifiers, file names, comments and documentation in **English**. Every text the user sees
  (labels, messages, toasts, report content) stays in **Spanish**.
- **Documentation**: every exported symbol has a TSDoc comment (`/** … */`) that explains *what* and, when it is not
  obvious, *why*.
- **Strict TypeScript**: no `any`, `@ts-ignore` or `!` to silence errors.
- **Architecture**: respect the layers of each feature.
  - `domain/`: models and business rules as pure functions. No Angular or HTTP imports.
  - `infrastructure/`: adapters (HTTP and demo) and DTO ↔ domain mapping. If the backend renames a field, it is fixed here only.
  - `pages/`: screen components. They use the ports (`SupplierRepository`, `PurchaseRepository`…), never `HttpClient` directly.
- Standalone components with `ChangeDetectionStrategy.OnPush` and signals (`signal`, `computed`).
- Amounts and kilos always go through `round2` / `sum` to avoid floating-point errors.
- Add or update tests whenever business rules change (`*.spec.ts`).

## Versioning

The project follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

- PATCH: fixes with no visible behaviour change.
- MINOR: new backwards-compatible features.
- MAJOR: breaking changes (for example, to the API contract).

## Reporting bugs

Open an issue with: what you did, what you expected, what happened, browser, and screenshots if possible.
