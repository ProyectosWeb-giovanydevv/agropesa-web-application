# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-24

Requires the backend 1.1.0.

### Added

- **Approval of new companies**: after signing up, the account waits on an "under review" screen until the platform
  administrator approves it. Suspended and rejected companies see their own screen, with the reason of the rejection.
- **Administration area** (`/admin`), only for the platform administrator: summary, sign-up requests, companies with
  search, status filter and pagination, and company detail.
- **User management** for each company: add users, reset passwords with a temporary password shown only once,
  deactivate and activate.
- **Change password** screen, mandatory after signing in with a temporary password and available from the side menu.
- **Terms and Conditions** and **Privacy Policy** pages, adapted to the Peruvian Law 29733, with the data of the owner in
  a single file. They are linked from the login, the sign-up and the footer.

### Changed

- Signing up requires accepting the Terms and Conditions and the Privacy Policy, also with a new Google account.
- The company logo is no longer requested when signing up, because the account has no session until it is approved. It is
  uploaded in "My company".
- The 403 errors that stop an account are handled globally instead of showing a message on each screen.

### Fixed

- The company data of the previous session is no longer kept when another user signs in without reloading the page.

## [1.0.1] - 2026-12-24

### Added

- **Cloudflare Pages support**: `_redirects` for the Angular routes and `_headers` with security and cache headers.
- **Cloudflare Pages deployment guide** in the README.

### Changed

- The production API URL is now the absolute URL of the backend server, because the application is hosted separately on
  Cloudflare Pages. The Docker image needs `apiUrl` set back to `/api/v1` to use the Nginx proxy.

## [1.0.0] - 2026-12-22

First public release of the AgroPesa web application: purchases with weighings, sales, factory shrinkage and reports
for fruit traders. The user interface is in Spanish.

### Added

#### Access and company

- **Authentication** with email and password or with Google (Google Identity Services).
- **Registration** of the administrator account together with the company data (name, optional RUC, phone and logo).
- **Company profile**: business name, RUC, phone, address and logo, printed on every report.

#### Navigation and dashboard

- **Dashboard** with the current price per grade and its percentage change, sparklines, monthly KPIs, a chart of the
  last 7 days, the latest purchase and sale, and shortcuts.
- **Side menu** with collapsible Purchases, Sales and Factory sections.
- **Responsive design** for phones, tablets and desktops.

#### Purchases

- **Purchase registration** with separate `FIRST` and `FACTORY` grade blocks, each with its own price and weighings.
  The weighings table starts with 5 rows and grows automatically.
- **Explained calculations**: each block shows _kilos × price per kg = amount_, and the summary adds both blocks into
  the total payable.
- **Editable date and time**, prefilled with the current moment; future values are rejected.
- **Purchase correction** while the factory-grade fruit has not been sold, and **cancellation** with a reason. When a
  purchase is locked, the application explains why.
- **Purchase list** with filters by supplier, date range, container and grade, totals, and a detail view with every
  weighing.
- **Farmer settlement** in PDF, Excel or JPG, with every weighing, the calculation per grade and the final total.
- **Prices** screen with the current price and trend per grade, an editable price history and an evolution chart.
- **Suppliers**: create, edit, search, deactivate and reactivate.

#### Sales

- **Sale registration** for buyers and factories, with an editable date and time, the agreed price, and either the total
  kilos or optional separate weighings.
- **Sale correction** and **cancellation** with a reason, blocked when the carry-over of the sale has already been sold.
- **Sale lists** with filters, totals, and PDF and Excel export.
- **Buyers and factories**: create, edit, search, deactivate and reactivate.

#### Factory

- **Pending factory-grade fruit**, listed by lot, with the days elapsed since the first pick-up.
- **Factory sales by lot**, comparing the kilos stored with the kilos sold.
- **Shrinkage** in kilos and as a percentage of the kilos stored, per dispatch and accumulated, with a chart of the
  latest dispatches.
- **Carry-over for the next delivery**: kilos that did not fit in the truck return to pending stock as a new lot and do
  not count as shrinkage.

#### Reports

- **Purchases** report, as a summary or with every weighing, including containers and average kilos per container.
- **Sales** report, and **factory and shrinkage** report.
- Quick or custom periods, filters by partner and container, and export to **PDF**, **Excel** and **JPG** with the
  company logo.

#### Validation

- Kilos, containers and prices can never be negative.
- RUC prefix and SUNAT check digit, 8-digit DNI, foreigner ID card, and detection of duplicated documents.

#### Platform and tooling

- **Demo mode** (`useMock`) that runs without a backend and stores the data in the browser.
- **HTTP adapters** for the AgroPesa Spring Boot API.
- **Two environments**, development and production, matching the backend profiles.
- **Multi-stage Docker image** served by Nginx, which also forwards `/api/` to the backend, and a `docker-compose.yml`.
- **Continuous integration** with GitHub Actions: lint, format check, unit tests, production build and image publishing
  to GitHub Container Registry. Dependabot keeps dependencies up to date.
- **Code quality** with ESLint (including accessibility rules), Prettier, strict TypeScript and Vitest unit tests.

[1.1.0]: https://github.com/ProyectosWeb-giovanydevv/agropesa-web-application/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/ProyectosWeb-giovanydevv/agropesa-web-application/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ProyectosWeb-giovanydevv/agropesa-web-application/releases/tag/v1.0.0
