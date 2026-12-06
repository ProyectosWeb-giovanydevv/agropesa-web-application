<div align="center">

<img src="public/favicon.svg" alt="AgroPesa" width="88" />

# AgroPesa · Frontend

**Compras con pesajes, ventas, fábrica y reportes para comerciantes de fruta.**
Cada pesa registrada, cada sol en su lugar.

![Versión](https://img.shields.io/badge/versión-1.0.0-4f1f70)
![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6%20estricto-3178c6?logo=typescript&logoColor=white)
![Pruebas](https://img.shields.io/badge/pruebas-Vitest-6e9f18?logo=vitest&logoColor=white)
![Licencia](https://img.shields.io/badge/licencia-MIT-f6c026)

</div>

---

## Índice

1. [El problema](#el-problema)
2. [Funcionalidades](#funcionalidades)
3. [Capturas](#capturas)
4. [Tecnologías](#tecnologías)
5. [Arquitectura](#arquitectura)
6. [Estructura del proyecto](#estructura-del-proyecto)
7. [Cómo ejecutarlo](#cómo-ejecutarlo)
8. [Configuración](#configuración)
9. [Pruebas y calidad](#pruebas-y-calidad)
10. [Docker y despliegue](#docker-y-despliegue)
11. [Glosario del negocio](#glosario-del-negocio)
12. [Próximos pasos](#próximos-pasos)
13. [Licencia](#licencia)

## El problema

En el acopio de maracuyá el comerciante llega al campo, el agricultor selecciona la fruta en dos calidades (**primera** y **pasa**) y se pesa en varias **pesas** (pesa 1, pesa 2, pesa 3…), en cajas, jabas o sacos. Ese registro suele quedar en un cuaderno, lo que complica:

- hacer cuentas con cada agricultor y demostrar cuánto se pesó;
- saber cuánta pasa hay guardada y cuánto se pierde (**merma**) hasta venderla a la fábrica;
- seguir el precio por kilo, que cambia durante la semana.

AgroPesa digitaliza ese proceso de punta a punta. Empezó con maracuyá y está preparada para más frutas.

## Funcionalidades

| Módulo | Qué hace |
|---|---|
| **Inicio** | Precio del día de primera y pasa con % de subida o bajada, mini gráficas, indicadores del mes, gráfico de los últimos 7 días, última compra y venta, accesos directos. |
| **Registrar compra** | Proveedor, fecha y hora automáticas, precios del día (editables), pesajes de **primera** y **pasa** que empiezan con 5 pesas y crecen solos, totales en vivo. |
| **Compras** | Historial con filtros por proveedor, fechas, envase y calidad; detalle con todas las pesas; anulación con trazabilidad; **liquidación en PDF/Excel** para el agricultor. |
| **Precios** | Historial editable del precio por kilo de compra, tendencia y gráfico de evolución. |
| **Proveedores / Compradores / Fábricas** | Alta, edición, búsqueda, baja y reactivación. |
| **Registrar venta** | Precio digitado, kilos totales o **pesas por separado** (opcional), total a cobrar automático. |
| **Fábrica** | Stock de pasa, venta a fábrica que compara **kg almacenados vs. kg vendidos**, merma en kg y %, **días desde el primer recojo**, gráfico de merma por despacho. |
| **Reportes** | PDF y Excel con logo y colores de la marca: compras con pesajes, resumen de compras, ventas, fábrica y merma. Periodos rápidos o personalizados. |
| **Mi empresa** | Nombre, RUC, teléfono, dirección y logo que aparecen en cada reporte. |
| **Acceso** | Correo y contraseña, o **Google**. |

## Capturas

| Inicio | Registrar compra |
|---|---|
| ![Inicio](docs/capturas/inicio.png) | ![Registrar compra](docs/capturas/registrar-compra.png) |

| Venta a fábrica con merma | Precios |
|---|---|
| ![Venta a fábrica](docs/capturas/venta-fabrica.png) | ![Precios](docs/capturas/precios.png) |

Liquidación de compra en PDF:

<img src="docs/capturas/liquidacion-pdf.png" alt="Liquidación PDF" width="420" />

## Tecnologías

| Uso | Tecnología |
|---|---|
| Framework | Angular 22 (componentes *standalone*, señales, *control flow* `@if/@for`, carga diferida de rutas) |
| Lenguaje | TypeScript 6 en modo estricto + `strictTemplates` |
| Formularios | Reactive Forms tipados |
| HTTP | `HttpClient` con interceptores funcionales (JWT y sesión expirada) |
| PDF | jsPDF + jspdf-autotable (carga diferida) |
| Excel | ExcelJS (carga diferida) |
| Login con Google | Google Identity Services |
| Estilos | SCSS con *design tokens* propios (sin librerías de UI) |
| Gráficos | SVG propio, sin dependencias |
| Pruebas | Vitest (integrado en `ng test`) |
| Calidad | ESLint (angular-eslint) + Prettier |
| Despliegue | Docker multi-etapa + Nginx · GitHub Actions · GHCR |

## Arquitectura

El frontend refleja los **contextos delimitados** del backend (monolito modular con DDD) y usa **puertos y adaptadores**:

```mermaid
flowchart LR
  subgraph UI["Presentación (pages)"]
    P1[Registrar compra]
    P2[Ventas / Fábrica]
    P3[Reportes]
  end
  subgraph APP["Aplicación"]
    S1[StockPasaService]
    S2[ExportadorReportes]
    S3[AuthStore / EmpresaStore]
  end
  subgraph DOM["Dominio (funciones puras)"]
    D1[Compra · Pesaje · Precio]
    D2[Venta · Merma]
  end
  subgraph PORTS["Puertos (clases abstractas)"]
    R1[CompraRepository]
    R2[VentaRepository]
    R3[ProveedorRepository …]
  end
  subgraph INFRA["Adaptadores"]
    H[HTTP + traductores DTO → dominio<br/>capa anticorrupción]
    M[Demo · localStorage]
  end
  UI --> APP --> DOM
  UI --> PORTS
  APP --> PORTS
  PORTS -.implementa.-> H
  PORTS -.implementa.-> M
  H --> API[(API Spring Boot)]
```

Decisiones clave:

- **Dominio puro**: totales, merma, validaciones y filtros son funciones sin Angular, fáciles de probar.
- **Capa anticorrupción**: cada `infrastructure/*.repositories.ts` traduce el JSON del backend al modelo del frontend (también tolera alias como `JAVA → JABA` o `PASA → FABRICA`). La UI nunca ve DTOs.
- **Inyección por puerto**: `core/providers.ts` elige el adaptador HTTP o el demo con `useMock`, sin tocar pantallas.
- **Patrón Strategy en reportes**: las pantallas arman un `DocumentoReporte` neutro y los renderizadores PDF y Excel lo dibujan.
- **Rendimiento**: rutas con carga diferida y librerías pesadas (jsPDF, ExcelJS) cargadas solo al exportar. Paquete inicial ≈ 86 kB comprimido.

## Estructura del proyecto

```
src/app
├── core/                 Sesión, interceptores, errores, empresa, título, DI de adaptadores
├── shared/
│   ├── domain/           Calidad, envase, pesaje, números, fechas, contacto
│   ├── infrastructure/   Repositorios genéricos de contactos (HTTP y demo)
│   ├── pipes/            soles, kg, fechaHora, calidad, envase
│   └── ui/               Íconos, editor de pesajes, gráfico de precios, logo
├── layout/               Shell con barra lateral plegable
└── features/
    ├── auth/             Login, registro, botón de Google
    ├── inicio/           Resumen del negocio
    ├── compras/          domain · infrastructure · pages (registrar, lista, precios)
    ├── ventas/           domain · infrastructure · pages (registrar, lista)
    ├── fabrica/          Stock de pasa y merma
    ├── contactos/        Proveedores, compradores y fábricas
    ├── reportes/         application (documento, PDF, Excel) · pages
    └── empresa/          Datos y logo
```

## Cómo ejecutarlo

Requisitos: **Node.js 22 LTS o superior** y npm 10+.

```bash
npm install
npm start            # http://localhost:4200, conectado al backend en el puerto 8080
```

Sin backend, pon `useMock: true` en `environment.development.ts` (modo demo): puedes registrarte y probar todo y los datos se guardan en tu navegador.

## Configuración

Solo hay dos entornos en `src/environments/`, igual que los perfiles del backend:

- `environment.development.ts`: desarrollo (`npm start`), va con el perfil `dev` del backend (`application-dev.properties`).
- `environment.ts`: producción (`npm run build`), va con el perfil `prod` (`application-prod.properties`).

| Clave | Desarrollo | Producción | Descripción |
|---|---|---|---|
| `apiUrl` | `http://localhost:8080/api/v1` | `/api/v1` | URL base del API (versión 1) |
| `endpoints` | `/compras`, `/ventas`, … | iguales | Path de cada contexto, debajo de `apiUrl` |
| `useMock` | `false` | `false` | `true` = modo demo sin backend |
| `googleClientId` | `''` | `''` | Client ID de Google (vacío = botón demo) |

**Conectar el backend**: levanta el backend con el perfil `dev` y ejecuta `npm start`. El contrato es el `API.md` del backend (y Swagger en `http://localhost:8080/swagger-ui.html`).

**Google**: en Google Cloud Console crea un *OAuth Client ID* de tipo *Aplicación web*, agrega `http://localhost:4200` como origen autorizado y pega el ID en `googleClientId`.

**Nombre de la app**: se cambia en un solo lugar, `src/app/core/app-info.ts`.

## Pruebas y calidad

```bash
npm run lint           # ESLint: Angular, TypeScript y accesibilidad de plantillas
npm run format:check   # Prettier
npm test               # pruebas unitarias (Vitest)
npm run build          # compilación de producción
```

- TypeScript estricto, `noUnusedLocals`, `noImplicitReturns`, `strictTemplates` y diagnósticos extendidos tratados como **error**.
- Pruebas de las reglas de negocio: totales por calidad, redondeo, normalización de pesas, filtros, merma y días almacenados.
- Montos con redondeo a 2 decimales seguro (`0.1 + 0.2 = 0.3`).
- Reglas de negocio validadas en formulario **y** en dominio: no hay kilos, envases ni precios negativos; RUC con prefijo válido (10, 15, 16, 17, 20) y **dígito verificador** de SUNAT; DNI de 8 dígitos; documentos y nombres sin duplicados.

## Docker y despliegue

La imagen se construye en dos etapas: Node compila (y corre las pruebas) y **Nginx** sirve los archivos. Nginx también reenvía `/api/` al backend, así el navegador habla con un solo origen y no hace falta CORS.

```bash
docker build -t agropesa-frontend:1.0.0 .
docker run -p 4200:80 -e BACKEND_URL=http://host.docker.internal:8080 agropesa-frontend:1.0.0
# o
docker compose up --build
```

| Variable | Por defecto | Descripción |
|---|---|---|
| `BACKEND_URL` | `http://backend:8080` | Dirección del backend dentro de la red de Docker |

**Integración continua** (`.github/workflows/ci.yml`): en cada *push* y *pull request* corre lint, formato, pruebas y compilación; en cada *push* a `main` o etiqueta `v*` publica la imagen en GitHub Container Registry (`ghcr.io/<usuario>/agropesa-frontend`). Dependabot mantiene al día npm, Actions y la imagen base.

> Si frontend y backend viven en el mismo repositorio, mueve `.github/` a la raíz y agrega `working-directory: Frontend` a los pasos de npm y `context: Frontend` al paso de Docker.

## Glosario del negocio

| Término | Significado |
|---|---|
| **Primera** | Fruta de mejor calidad; se recoge en caja o jaba. |
| **Pasa** | Fruta de segunda; se vende a la **fábrica**. |
| **Pesa / pesaje** | Cada pesada en la balanza durante una compra. |
| **Jaba** | Envase de plástico para transportar fruta. |
| **Merma** | Kilos perdidos entre la compra y la venta (deshidratación, descarte). |
| **Liquidación** | Documento con todas las pesas y el total a pagar al agricultor. |

## Próximos pasos

- Instalar como PWA y registrar compras **sin internet** en el campo, sincronizando al volver.
- Adelantos y saldos por agricultor (cuenta corriente).
- Registro de gastos (flete, estibadores, envases) para calcular la ganancia real.
- Varias frutas y varios usuarios con roles.

## Licencia

Distribuido bajo la licencia MIT. Ver [`LICENSE`](LICENSE).

Consulta también el [`CHANGELOG`](CHANGELOG.md) y la guía para [contribuir](CONTRIBUTING.md).
