# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-06

Purchases: editable date and time, editing after registering and settlement as an image. Factory sales: carry-over
(«sobrante») for the next delivery.

### Added

- **Carry-over in factory sales** («Sobrante para la próxima entrega (kg)», optional): the factory-grade kilos of the
  selected lots that did not fit in the truck. They do not count as shrinkage and go back to pending factory stock.
  - Domain: `SaleOrigin.carriedOverKilos`; shrinkage = kg stored − kg sold − carry-over (never negative), percentage
    on the kg stored (235.5 − 200 − 30 = 5.5 kg, 2.34 %). Validation: carry-over ≥ 0 and below the kg stored.
    `Sale.editable` and `saleLockReason()`: a sale whose carry-over was already sold cannot be cancelled.
  - HTTP adapters: `carriedOverKilograms` sent in the factory-sale body and read from `SaleDto`; `editable` mapped;
    pending lots with `carryOver: true` (no supplier) become `FactoryLot` with `carryOver`, `sourceSaleCode` and the
    label «Sobrante de la venta VF-00000X». Backend 422 codes (`CARRY_OVER_TOO_LARGE`, `CARRY_OVER_WITHOUT_LOTS`,
    `CARRY_OVER_ALREADY_SOLD`, `OWN_CARRY_OVER`) show their Spanish `detail` as is.
  - Register factory sale: the new field with its help text, carry-over lots in the lot selector with a «Sobrante»
    badge, and the live summary explained: «Almacenado X kg − Vendido Y kg − Sobrante Z kg = Merma W kg (P %)».
  - Factory page, factory sale list and the sale and factory/shrinkage reports (PDF, Excel and JPG): «Sobrante»
    column and total wherever shrinkage is shown, and the formula in the report explanation lines. «Anular» is
    disabled, with the reason, for a sale whose carry-over was already sold.
  - Demo adapters: store the carry-over, expose it as a pending lot until another factory sale includes it, block
    cancelling a sale whose carry-over was sold (`CARRY_OVER_ALREADY_SOLD`), and number factory sales `VF-`.

- **Editable date and time** on the register purchase screen («Fecha y hora»), prefilled with the current local
  date and time. A date-time in the future is rejected by the form and by the domain rule. Sent to the backend as
  the optional `dateTime` field (`yyyy-MM-ddTHH:mm:ss`, local Lima time, no zone); the demo adapter stores it too.
- **Edit a purchase** at `/purchases/:id/edit`: the register screen in edit mode («Editar compra», «Guardar
  cambios») with the supplier, date and time, prices and the weighings of both blocks prefilled.
  `PurchaseRepository.update()` (HTTP `PUT /purchases/{id}` with the same body as `POST`; demo adapter in the
  browser). The purchase detail shows «Editar» only for purchases that are not cancelled and whose factory grade
  has not been sold; otherwise it shows the reason.
- **Settlement as a JPG image** («Imagen JPG») after saving a purchase and in the purchase detail: a third renderer
  of `ReportDocument` (next to PDF and Excel) drawn on a canvas about 1080 px wide, legible on a phone. No new
  dependency.

- **JPG download on the reports screen** («Descargar imagen JPG»), next to PDF and Excel.

### Fixed

- The settlement of a cancelled purchase showed its status in English; it now reads «Anulada».
- Partner screens use the right Spanish gender: «Nueva fábrica», «Registra tu primera fábrica.», «Fábrica
  registrada.» (each context has its own `newLabel`, `firstLabel` and `registeredLabel`).
- JPG reports: column widths now follow their content and every cell of a table uses the same font size, so wide
  tables (such as the factory report with «Sobrante») no longer cut values or overlap header titles. A last odd
  highlight card takes the whole row.
- PDF reports: the minus sign «−» in explanation lines is drawn as «-» (the standard PDF fonts cannot draw it).
- The factory report shows the shrinkage % with two decimals in the highlight too, like the table.

## [1.1.0] - 2026-12-04

Professional English codebase. The user interface stays entirely in Spanish.

### Changed

- **Code in English**: every folder, file, class, function, variable, route, CSS class, storage key and error code
  renamed to English (e.g. `features/compras` → `features/purchases`, `CompraRepository` → `PurchaseRepository`,
  `/compras/nueva` → `/purchases/new`, grades `FIRST` / `FACTORY`, containers `BOX` / `CRATE`).
- **Comments and documentation in English**, with TSDoc on every exported symbol. README, CONTRIBUTING, API notes,
  CI workflow, Docker and Nginx comments, issue and pull request templates translated.
- Project renamed from `maracuya-web` to `agropesa-web` (build output `dist/agropesa-web`).
- `urlApi()` renamed to `endpointUrl()`.
- Screenshots moved to `docs/screenshots/`.
- **HTTP adapters aligned with backend v1.1.0** (English contract): `kilograms`, `customerId`, `sortOrder`,
  `POST /{id}/cancel` with `{ reason }`, `/products/{id}/grades`, `/grades/{id}/prices`, `/auth/register`. Tested
  end to end against the real backend and PostgreSQL.

### Unchanged

- Every text the user sees (screens, messages, PDF and Excel reports) is still in Spanish.

## [1.0.1] - 2026-12-04

HTTP adapters aligned with the real backend contract (backend `API.md` and `openapi.json`).

### Changed

- **Grades** read from the catalog; the factory grade is recognised by its factory-destination flag, never by its name.
- **Containers**: box or crate only.
- **Purchases** are sent as grade lines with their weighings, without date or totals (set by the server); paged lists.
- **Cancelling** purchases and sales asks for a reason; a purchase whose factory grade was already sold cannot be cancelled.
- **Prices** are recorded per grade and corrected with a `PUT`; they can no longer be deleted.
- **Suppliers, buyers and factories**: deactivate and reactivate; buyers and factories use their own resources.
- **Factory sales** send the chosen factory-grade lots; the factory stock comes from the pending stock endpoint.
- **Login and sign-up**: the password needs at least one letter and one digit. The first Google sign-in leads to
  completing the company data.
- **Logo** uploaded as a multipart file and read back as an image.
- **Server errors** (`ProblemDetail`): `detail` is shown and the error code drives the logic.
- Partner documents also accept the foreigner ID card.
- **Environments**: API base `…/api/v1` and, below it, the path of each context (`endpoints`); repositories no longer
  hard-code URLs. Only two environments, development and production, matching the backend `dev` and `prod` profiles.
- **Register purchase**: the price sits inside each block (first and factory grade) and below its weighings the
  calculation «kilos × price per kg = total» is shown; the summary adds both. On phones and tablets a sticky bar keeps
  the total visible.
- **Register sale**: the summary shows «kilos × price = total to receive».
- **Farmer settlement** (PDF and Excel): every grade with all its weighings and its calculation, a settlement table
  and the explained final sum.
- **Design**: form fields stay aligned even when one has help text; more compact weighings table on phones.

### Removed

- E-mail field in My company (the backend does not store it).

## [1.0.0] - 2026-12-04

First stable frontend release.

### Added

- **Authentication**: e-mail/password login, administrator sign-up with the company data (name, optional RUC,
  phone, logo) and Google sign-in (Google Identity Services).
- **Home**: today's price per grade with percentage change and sparkline, monthly KPIs, last 7 days chart, latest
  purchase and sale, shortcuts.
- **Sidebar** with collapsible Purchases, Sales and Factory sections.
- **Register purchase**: supplier, automatic date and time, prices loaded from the Prices screen, separate first-grade
  and factory-grade weighings that start with 5 rows and grow automatically, live totals.
- **Purchases**: history with filters, detail with every weighing, cancellation, per-purchase settlement in PDF and Excel.
- **Prices**: editable price history per grade, current price with trend and evolution chart.
- **Suppliers, Buyers and Factories**: create, edit, search, deactivate and reactivate.
- **Register sale**: buyer, typed price, total kilos or separate weighings, calculated total.
- **Sales**: history with filters, totals and export.
- **Factory**: pending factory-grade stock, factory sales comparing stored vs. sold kilos, **shrinkage** (kg and %),
  days since the first pick-up, accumulated shrinkage and chart per dispatch.
- **Reports** in PDF and Excel with the company logo and brand colours; quick or custom periods.
- **My company**: company data and logo used in reports.
- **Demo mode** without a backend (data in the browser) and HTTP adapters for the Spring Boot backend.
- Responsive design for phones, tablets and desktops.
- Business validations: no negative kilos, containers or prices; RUC prefix and SUNAT check digit; 8-digit DNI;
  no duplicated documents.
- Unit tests with Vitest, ESLint (angular-eslint, accessibility) and Prettier.
- Multi-stage Docker image with Nginx, `docker-compose.yml`, GitHub Actions CI (lint, format, tests, build and GHCR
  publishing), Dependabot, and issue and pull request templates.
