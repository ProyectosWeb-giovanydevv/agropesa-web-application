# Cómo contribuir

¡Gracias por querer mejorar AgroPesa! Esta guía explica cómo proponer cambios en el frontend.

## Preparar el entorno

1. Instala Node.js 22 LTS o superior.
2. Clona el repositorio e instala dependencias:
   ```bash
   npm install
   ```
3. Arranca en modo demo (no necesita backend):
   ```bash
   npm start
   ```

## Flujo de trabajo

1. Crea una rama desde `main` con un nombre descriptivo:
   - `feat/registro-de-mermas`
   - `fix/total-de-pesajes`
   - `docs/readme`
2. Haz commits pequeños siguiendo [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/):
   - `feat: agrega filtro por calidad en ventas`
   - `fix: corrige el redondeo del total a pagar`
   - `docs: explica cómo conectar el backend`
   - `refactor:`, `test:`, `chore:`, `style:`
3. Antes de abrir el Pull Request, verifica que todo pase (la integración continua corre lo mismo y bloquea el merge si algo falla):
   ```bash
   npm run lint             # ESLint (reglas de Angular, TypeScript y accesibilidad)
   npm run format:check     # formato con Prettier (npm run format lo corrige)
   npm test                 # pruebas unitarias
   npm run build            # compilación de producción sin errores ni advertencias
   ```
4. Abre el Pull Request describiendo qué cambia, por qué y cómo probarlo. Agrega capturas si cambia la interfaz.
5. Actualiza `CHANGELOG.md` en la sección `[Sin publicar]`.

## Reglas del código

- **TypeScript estricto**: no uses `any`, `@ts-ignore` ni `!` para silenciar errores.
- **Arquitectura**: respeta las capas de cada módulo.
  - `domain/`: modelos y reglas de negocio como funciones puras. No importa Angular ni HTTP.
  - `infrastructure/`: adaptadores (HTTP y demo) y traducción DTO ↔ dominio. Si el backend cambia un nombre de campo, se corrige solo aquí.
  - `pages/`: componentes de pantalla. Usan los puertos (`ProveedorRepository`, `CompraRepository`…), nunca `HttpClient` directamente.
- Componentes *standalone* con `ChangeDetectionStrategy.OnPush` y señales (`signal`, `computed`).
- Textos de la interfaz en español claro, pensados para quien trabaja en el campo.
- Montos y kilos siempre con `redondear2` / `sumar` para evitar errores de coma flotante.
- Agrega o actualiza pruebas cuando cambies reglas de negocio (`*.spec.ts`).

## Versionado

Se usa [Versionado Semántico](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.

- PARCHE: correcciones sin cambios visibles de comportamiento.
- MENOR: funciones nuevas compatibles.
- MAYOR: cambios que rompen compatibilidad (por ejemplo, con el contrato de la API).

## Reportar errores

Abre un *issue* con: qué hiciste, qué esperabas, qué pasó, navegador y capturas si es posible.
