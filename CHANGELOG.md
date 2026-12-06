# Changelog

Todos los cambios importantes de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [1.0.1] - 2026-12-04

Adaptadores HTTP alineados con el contrato real del backend (`API.md` y `openapi.json` del backend).

### Cambiado

- **Calidades** leídas del catálogo (`/productos/{id}/calidades`); la pasa se reconoce por `destinoFabrica`, nunca por el nombre.
- **Envases**: solo caja o jaba (`TipoEnvase`).
- **Compras**: se envían por líneas de calidad (`lineas[].pesajes`), sin fecha ni totales (los pone el servidor); listas paginadas.
- **Anular** compras y ventas pide un motivo; una compra cuya pasa ya se vendió a una fábrica no se puede anular.
- **Precios**: se registran por calidad y se corrigen con `PUT /precios/{id}`; ya no se pueden borrar.
- **Proveedores, compradores y fábricas**: baja y reactivación con `PATCH /{id}/baja` y `/{id}/reactivar`; compradores y fábricas usan sus propios recursos.
- **Ventas a fábrica** por `/fabrica/ventas` con los lotes (líneas de pasa) elegidos; el stock de pasa sale de `/fabrica/pendiente`.
- **Login y registro** con `contrasenia`; la contraseña pide al menos una letra y un número. Primer ingreso con Google lleva a completar los datos de la empresa.
- **Logo** subido como archivo (`multipart`, campo `archivo`) y leído como imagen.
- **Errores** del servidor (`ProblemDetail`): se muestra `detail` y se usa `codigo`.
- Documento de proveedores y compradores acepta también carné de extranjería.

- **Entornos**: base del API `…/api/v1` y, debajo, el path de cada contexto (`endpoints`: auth, empresa, productos, precios, proveedores, compradores, fábricas, compras, ventas, ventas a fábrica, pasa pendiente); los repositorios ya no escriben rutas a mano. Solo dos entornos, desarrollo y producción, alineados con los perfiles `dev` y `prod` del backend. Desarrollo se conecta al backend (`useMock: false`); el modo demo se activa con `useMock: true`.
- **Registrar compra**: el precio va dentro de cada bloque (Primera y Pasa) y debajo de sus pesas se ve el cálculo «kilos × precio por kg = total»; a la derecha se suman los dos («Primera + Pasa = Total a pagar»). En celular y tablet una barra fija deja el total siempre a la vista.
- **Registrar venta**: el resumen muestra «kilos × precio = total a recibir»; sin pesas solo se piden los kilos.
- **Liquidación del agricultor** (PDF y Excel): cada calidad con todas sus pesas y su cálculo, una tabla de liquidación con pesas, envases, kilos, precio e importe, y la suma final explicada.
- **Diseño**: los campos de los formularios quedan alineados aunque alguno tenga texto de ayuda (p. ej. «Fecha y hora»); tabla de pesas más compacta en celular.

### Quitado

- Campo correo en Mi empresa (el backend no lo guarda).

## [1.0.0] - 2026-12-04

Primera versión estable del frontend.

### Añadido

- **Autenticación**: inicio de sesión con correo y contraseña, registro del administrador con los datos de la empresa (nombre, RUC opcional, teléfono, logo) e inicio de sesión con Google (Google Identity Services).
- **Inicio**: precio del día de primera y pasa con variación porcentual frente al precio anterior y mini gráfica, indicadores del mes (compras, ventas, diferencia, pasa en stock), gráfico de los últimos 7 días, última compra, última venta y accesos directos.
- **Menú lateral** con secciones plegables: Compras, Ventas y Fábrica.
- **Registrar compra**: proveedor, fecha y hora automáticas, precios cargados desde la pantalla de Precios (editables por compra), pesajes separados de **primera** y **pasa** que empiezan con 5 pesas y crecen solos al llenar la última, totales de kilos, envases e importe en tiempo real.
- **Compras**: historial con filtros por proveedor, rango de fechas, envase y calidad; detalle de cada compra con todas sus pesas; anulación con trazabilidad; liquidación por compra en PDF y Excel.
- **Precios**: historial editable de precios de compra por calidad, precio vigente con tendencia y gráfico de evolución con tooltip.
- **Proveedores, Compradores y Fábricas**: alta, edición, búsqueda, baja y reactivación.
- **Registrar venta**: comprador, precio digitado, total de kilos o pesas por separado (opcional) y total a recibir calculado.
- **Ventas**: historial con filtros, totales y exportación.
- **Fábrica**: stock de pasa pendiente de venta, venta a fábrica con comparación de kilos almacenados vs. vendidos, **merma** (kg y %), días desde el primer recojo, merma acumulada y gráfico de merma por despacho.
- **Reportes** en PDF y Excel con logo y colores de la marca: compras con pesajes, resumen de compras, ventas, y fábrica y merma; periodos rápidos (hoy, semana, mes, 30 días) o personalizados.
- **Mi empresa**: edición de datos y logo usados en los reportes.
- **Modo demo** sin backend (datos en el navegador) y adaptadores HTTP listos para el backend Spring Boot.
- Diseño adaptable a celular, tablet y escritorio.
- Validaciones de negocio: sin kilos, envases ni precios negativos; RUC con prefijo y dígito verificador de SUNAT; DNI de 8 dígitos; sin documentos duplicados.
- Pruebas unitarias de las reglas de negocio con Vitest, ESLint (angular-eslint, accesibilidad) y Prettier.
- Imagen Docker multi-etapa con Nginx (SPA + proxy `/api` al backend), `docker-compose.yml` e integración continua con GitHub Actions (lint, formato, pruebas, compilación y publicación en GHCR), Dependabot y plantillas de *issues* y *pull requests*.

