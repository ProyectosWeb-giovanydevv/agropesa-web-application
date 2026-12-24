<div align="center">

<img src="public/favicon.svg" alt="AgroPesa" width="88" />

# AgroPesa · Frontend

**Purchases with weighings, sales, factory shrinkage and reports for fruit traders.**
Every weighing recorded, every sol accounted for.

![Version](https://img.shields.io/badge/version-1.1.0-4f1f70)
![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6%20strict-3178c6?logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest-6e9f18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-f6c026)

</div>

---

## Contents

1. [The problem](#the-problem)
2. [Features](#features)
3. [Tech stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Accounts and administration](#accounts-and-administration)
8. [Owner data and legal texts](#owner-data-and-legal-texts)
9. [Configuration](#configuration)
10. [Testing and quality](#testing-and-quality)
11. [Deployment](#deployment)
12. [Business glossary](#business-glossary)
13. [Conventions](#conventions)
14. [Roadmap](#roadmap)
15. [License](#license)

## The problem

When buying passion fruit, the trader goes to the field, the farmer sorts the fruit into two grades
(**first** grade and **factory** grade, locally called _primera_ and _pasa_) and it is weighed in several
**weighings** (weighing 1, 2, 3…) in boxes or crates. That record usually lives in a notebook, which makes it hard to:

- settle accounts with each farmer and prove how much was weighed;
- know how much factory-grade fruit is stored and how much is lost (**shrinkage**) before it is sold to the factory;
- follow the price per kilo, which changes during the week.

AgroPesa digitises that process end to end. It started with passion fruit and is ready for more fruits.

## Features

| Module                             | What it does                                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**                           | Today's first-grade and factory-grade price with % change, sparklines, monthly KPIs, last 7 days chart, latest purchase and sale, shortcuts.                                                                                                                                                                      |
| **Register purchase**              | Supplier, date and time (prefilled with now, editable, never in the future), first-grade and factory-grade weighings that start with 5 rows and grow on their own. Each block shows _kilos × price per kg = amount_, and the summary adds both blocks into the amount payable.                                    |
| **Purchases**                      | History filtered by supplier, dates, container and grade; detail with every weighing; **editing** while its factory grade has not been sold; cancellation with a reason; **farmer settlement in PDF, Excel or JPG image** (ready to share from a phone).                                                          |
| **Prices**                         | Editable price-per-kilo history per grade, trend and evolution chart.                                                                                                                                                                                                                                             |
| **Suppliers / Buyers / Factories** | Create, edit, search, deactivate and reactivate.                                                                                                                                                                                                                                                                  |
| **Register sale**                  | Date and time (editable, never in the future), typed price, total kilos or **separate weighings** (optional), automatic total.                                                                                                                                                                                    |
| **Sales**                          | History for buyers and factories with filters, totals and export; **correction** and cancellation with a reason while the carry-over of the sale has not been sold.                                                                                                                                               |
| **Factory**                        | Factory-grade stock, factory sales comparing **kg stored vs. kg sold**, an optional **carry-over** (kilos that did not fit in the truck: back to stock for the next delivery, not shrinkage), shrinkage = stored − sold − carry-over in kg and %, **days since the first pick-up**, shrinkage chart per dispatch. |
| **Reports**                        | PDF, Excel and JPG with the company logo and brand colours: purchases with weighings, purchase summary (containers and average kg per container), sales, factory and shrinkage. Quick or custom periods.                                                                                                          |
| **My company**                     | Business name, RUC, phone, address and logo printed on every report.                                                                                                                                                                                                                                              |
| **Access**                         | E-mail and password, or **Google**. New companies wait for the approval of the platform administrator. Password change, mandatory with a temporary password.                                                                                                                                                      |
| **Administration**                 | Only for the platform administrator (`/admin`): approve or reject sign-ups, suspend and reactivate companies, add users, reset passwords, deactivate users.                                                                                                                                                       |
| **Legal**                          | Public Terms and Conditions (`/terms`) and Privacy Policy (`/privacy`), accepted when signing up.                                                                                                                                                                                                                 |

The whole user interface is in Spanish; the source code, comments and documentation are in English.

## Tech stack

| Purpose        | Technology                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------- |
| Framework      | Angular 22 (standalone components, signals, zoneless, `@if/@for` control flow, lazy routes) |
| Language       | TypeScript 6 in strict mode + `strictTemplates`                                             |
| Forms          | Typed Reactive Forms                                                                        |
| HTTP           | `HttpClient` with functional interceptors (JWT, expired session and blocked accounts)       |
| PDF            | jsPDF + jspdf-autotable (lazy loaded)                                                       |
| Excel          | ExcelJS (lazy loaded)                                                                       |
| Google sign-in | Google Identity Services                                                                    |
| Styles         | SCSS with custom design tokens (no UI library)                                              |
| Charts         | Hand-written SVG, no dependencies                                                           |
| Tests          | Vitest (through `ng test`)                                                                  |
| Quality        | ESLint (angular-eslint) + Prettier, TSDoc on every exported symbol                          |
| Deployment     | Cloudflare Pages, or multi-stage Docker + Nginx · GitHub Actions · GHCR                     |

## Architecture

The frontend mirrors the backend **bounded contexts** (modular monolith with DDD) and uses **ports and adapters**:

```mermaid
flowchart LR
  subgraph UI["Presentation (pages)"]
    P1[Register purchase]
    P2[Sales / Factory]
    P3[Reports]
  end
  subgraph APP["Application"]
    S1[FactoryStockService]
    S2[ReportExporter]
    S3[AuthStore / CompanyStore]
  end
  subgraph DOM["Domain (pure functions)"]
    D1[Purchase · Weighing · Price]
    D2[Sale · Shrinkage]
  end
  subgraph PORTS["Ports (abstract classes)"]
    R1[PurchaseRepository]
    R2[SaleRepository]
    R3[SupplierRepository …]
  end
  subgraph INFRA["Adapters"]
    H[HTTP + DTO → domain mappers<br/>anti-corruption layer]
    M[Demo · localStorage]
  end
  UI --> APP --> DOM
  UI --> PORTS
  APP --> PORTS
  PORTS -.implemented by.-> H
  PORTS -.implemented by.-> M
  H --> API[(Spring Boot API)]
```

Key decisions:

- **Pure domain**: totals, shrinkage, validations and filters are plain functions with no Angular, easy to test.
- **Anti-corruption layer**: each `infrastructure/*.repositories.ts` maps the backend JSON into the frontend model.
  The UI never sees DTOs, so a backend rename is fixed in one place.
- **Injection by port**: `core/providers.ts` binds the HTTP or the demo adapter through `useMock`, without touching screens.
- **Strategy pattern for reports**: screens build a neutral `ReportDocument` and the PDF, Excel and JPG renderers draw it.
- **Performance**: lazy routes, and heavy libraries (jsPDF, ExcelJS) are loaded only when exporting.

## Project structure

```
src/app
├── core/                 Session, guards, interceptors, errors, company, catalog, config, legal data, adapter DI
├── shared/
│   ├── domain/           Grade, container, weighing, numbers, dates, ID documents, partner
│   ├── infrastructure/   Generic partner repositories (HTTP and demo), shared DTOs
│   ├── pipes/            soles, kg, dateTime, grade, container
│   └── ui/               Icons, weighings editor, price chart, logo, validators
├── layout/               Shell with a collapsible sidebar
└── features/
    ├── auth/             Login, sign-up, Google, account status, change password
    ├── admin/            domain · infrastructure · application · layout · pages (requests, companies, users)
    ├── legal/            Terms and Conditions, Privacy Policy
    ├── home/             Business dashboard
    ├── purchases/        domain · infrastructure · pages (register, list, prices)
    ├── sales/            domain · infrastructure · pages (register, list)
    ├── factory/          Factory-grade stock and shrinkage
    ├── partners/         Suppliers, buyers and factories
    ├── reports/          application (document, PDF, Excel, JPG) · pages
    └── company/          Company data and logo
```

## Getting started

Requirements: **Node.js 22 LTS or later** and npm 10+.

```bash
npm install
npm start            # http://localhost:4200, connected to the backend on port 8080
```

Without a backend, set `useMock: true` in `environment.development.ts` (demo mode): you can sign up and try the business
screens, and the data is stored in your browser. There is no sample data: accounts are approved at once, and the
administration area needs the real backend.

## Accounts and administration

- `role` in the session decides the area: `ADMIN` (user of a company) uses the business screens and `PLATFORM_ADMIN`
  only `/admin`. The guards are in `core/auth/auth.guard.ts`.
- The administrator account is created by the **backend** from `PLATFORM_ADMIN_EMAIL` and `PLATFORM_ADMIN_PASSWORD`, and
  signs in on the same login screen.
- The 403 codes that stop a whole account are handled in one place, `AuthStore.handleAccessError`: `COMPANY_PENDING`,
  `COMPANY_SUSPENDED` and `COMPANY_REJECTED` open a full screen, `USER_INACTIVE` signs out, and
  `PASSWORD_CHANGE_REQUIRED` opens the password change.

## Owner data and legal texts

The legal texts print this data. The RUC and the address are optional: while they are empty, the texts do not mention
them.

| Data                                | Where                                              |
| ----------------------------------- | -------------------------------------------------- |
| Owner name, e-mail, RUC and address | `LEGAL_INFO` in `src/app/core/legal/legal-info.ts` |
| WhatsApp number                     | `SUPPORT_WHATSAPP` in `src/app/core/app-info.ts`   |

The texts are in `src/app/features/legal/`. They are a **template**: have a lawyer review them. When they change, update
`TERMS_VERSION` (`legal-info.ts`) and `app.legal.terms-version` in the backend with the same date.

## Configuration

There are only two environments in `src/environments/`, matching the backend profiles:

- `environment.development.ts`: development (`npm start`), pairs with the backend `dev` profile (`application-dev.properties`).
- `environment.ts`: production (`npm run build`), pairs with the `prod` profile (`application-prod.properties`).

| Key              | Development                    | Production                             | Description                            |
| ---------------- | ------------------------------ | -------------------------------------- | -------------------------------------- |
| `apiUrl`         | `http://localhost:8080/api/v1` | `https://35-253-2-221.sslip.io/api/v1` | API base URL (version 1)               |
| `endpoints`      | `/purchases`, `/sales`, …      | same                                   | Path of each context, below `apiUrl`   |
| `useMock`        | `false`                        | `false`                                | `true` = demo mode without a backend   |
| `googleClientId` | project client ID              | same                                   | Google Client ID (empty = demo button) |

Repositories never hard-code URLs: they call `endpointUrl('purchases')` (`src/app/core/config/api.ts`).

**Connecting the backend**: start the backend with the `dev` profile and run `npm start`. The contract is the
backend `API.md` (and Swagger at `http://localhost:8080/swagger-ui.html`).

**Google**: in Google Cloud Console create an _OAuth Client ID_ of type _Web application_, add
`http://localhost:4200` as an authorised origin and paste the ID into `googleClientId`.

**App name**: changed in a single place, `src/app/core/app-info.ts`.

## Testing and quality

```bash
npm run lint           # ESLint: Angular, TypeScript and template accessibility rules
npm run format:check   # Prettier
npm test               # unit tests (Vitest)
npm run build          # production build
```

- Strict TypeScript, `noUnusedLocals`, `noImplicitReturns`, `strictTemplates`, and extended diagnostics treated as **errors**.
- Business rule tests: totals per grade, rounding, weighing normalisation, filters, shrinkage, days in storage and API mappers.
- Access tests: route guards, 403 handling, acceptance of the terms, password change and the administration screens.
- Safe 2-decimal rounding for amounts (`0.1 + 0.2 = 0.3`).
- Business rules are validated in the form **and** in the domain: no negative kilos, containers or prices; RUC with a
  valid prefix (10, 15, 16, 17, 20) and SUNAT **check digit**; 8-digit DNI; no duplicated documents or names.

## Deployment

Production uses **Cloudflare Pages** for this app and a separate server for the backend API
(`https://35-253-2-221.sslip.io/api/v1`). The Docker image is an alternative.

### Deploying to Cloudflare Pages

1. In the Cloudflare dashboard open **Workers & Pages**, create a **Pages** project (not a Worker) and connect this
   GitHub repository.
2. Use these build settings:

   | Setting                | Value                       |
   | ---------------------- | --------------------------- |
   | Production branch      | `main`                      |
   | Framework preset       | `None`                      |
   | Build command          | `npm run build`             |
   | Build output directory | `dist/agropesa-web/browser` |
   | Environment variable   | `NODE_VERSION` = `22.23.4`  |

   Pages installs the dependencies before the build command. Angular needs Node 22.22.3 or a later 22.x version.

3. Deploy and copy the production URL, for example `https://agropesa.pages.dev`.
4. Add that URL, with `https://` and without a final slash, in two places:
   - **Backend**: `CORS_ALLOWED_ORIGINS` in its `.env` file, then recreate the container so it takes the change.
   - **Google Cloud Console**: _Authorised JavaScript origins_ of the OAuth client, for "Continue with Google".
5. Open an inner page such as `/login`, reload it and sign in, to check the routes, CORS and Google.

Every push to `main` publishes a new version. Other branches get preview URLs, which are different origins: they cannot
call the API unless they are also added to `CORS_ALLOWED_ORIGINS`.

Two files in `public/` are copied to the output root: `_headers` (security and cache headers) and `_redirects` (Angular
routes). Pages may log the `_redirects` rule as an "infinite loop" and ignore it. This is harmless: with no `404.html`
in the output, Pages already answers unknown paths with `index.html`. Do not add a top-level `404.html`.

### Docker and Nginx (alternative)

Before building the image, set `apiUrl` to `/api/v1` in `src/environments/environment.ts`. Otherwise the app calls the
production API directly and `BACKEND_URL` has no effect.

The image is built in two stages: Node compiles (and runs the tests) and **Nginx** serves the files. Nginx also
forwards `/api/` to the backend, so the browser talks to a single origin and no CORS is needed.

```bash
docker build -t agropesa-frontend:1.1.0 .
docker run -p 4200:80 -e BACKEND_URL=http://host.docker.internal:8080 agropesa-frontend:1.1.0
# or
docker compose up --build
```

| Variable      | Default               | Description                               |
| ------------- | --------------------- | ----------------------------------------- |
| `BACKEND_URL` | `http://backend:8080` | Backend address inside the Docker network |

**Continuous integration** (`.github/workflows/ci.yml`): every push and pull request runs lint, format, tests and
build; every push to `main` or `v*` tag publishes the image to GitHub Container Registry
(`ghcr.io/<owner>/agropesa-frontend`). Dependabot keeps npm, Actions and the base image up to date.

> If frontend and backend live in the same repository, move `.github/` to the root and add
> `working-directory: Frontend` to the npm steps and `context: Frontend` to the Docker step.

## Business glossary

| Code term       | UI term (Spanish) | Meaning                                                                                                          |
| --------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `FIRST` grade   | Primera           | Best-quality fruit; collected in boxes or crates.                                                                |
| `FACTORY` grade | Pasa              | Second-grade fruit; sold to a **factory**.                                                                       |
| Weighing        | Pesa / pesaje     | Each reading on the scale during a purchase.                                                                     |
| `CRATE` / `BOX` | Jaba / caja       | Containers used to carry fruit.                                                                                  |
| Shrinkage       | Merma             | Kilos lost between purchase and sale (dehydration, discards).                                                    |
| Carry-over      | Sobrante          | Factory-grade kilos left out of a factory delivery; they return to pending stock as a lot and are not shrinkage. |
| Settlement      | Liquidación       | Document with every weighing and the amount payable to the farmer.                                               |
| Partner         | Socio             | Supplier (farmer), buyer (merchant) or factory.                                                                  |

## Conventions

- Code, file names, comments and documentation in **English**; everything the user sees in **Spanish**.
- Files in `kebab-case`, classes in `PascalCase`, functions and variables in `camelCase`, constants in `UPPER_SNAKE_CASE`.
- Every exported symbol has a TSDoc comment.
- See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow.

## Roadmap

- Install as a PWA and record purchases **offline** in the field, syncing on return.
- Advances and balances per farmer (current account).
- Expense tracking (freight, loaders, containers) to compute the real profit.
- More fruits, and roles inside each company.
- Internationalisation (i18n) to switch the UI language.

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE).

See also the [`CHANGELOG`](CHANGELOG.md) and the [contributing guide](CONTRIBUTING.md).
