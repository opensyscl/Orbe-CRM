# nuevo-crm

Proyecto aparte, con el mismo stack y la misma forma que wasin-lite (`~/root/bookforce/wasin-lite`).
El nombre es provisorio. Qué hace todavía se define: va en `PRODUCT.md`.

Todo en **español de Chile neutro, tuteando**: interfaz, commits, prompts y chat.

## Stack (igual que wasin-lite)

- Laravel 12 + Inertia 2 + React 19 + TypeScript + Tailwind 4 (starter kit oficial de React).
- Tiempo real: **Laravel Reverb** + `laravel-echo` / `@laravel/echo-react` (`configureEcho` en `resources/js/app.tsx`).
- spatie/laravel-permission, Larastan, TanStack Query. Iconos: Hugeicons + Iconsax.
- MySQL 8. Colas en `database`.
- Docker (`docker-compose.yml`): `nuevocrm_app` (php-fpm 8.4), `nuevocrm_nginx`, `nuevocrm_mysql`, `nuevocrm_reverb`,
  `nuevocrm_queue`, `nuevocrm_scheduler`.
- Vite corre en el host: `npm run dev` (log en `storage/logs/vite.log`).

| Qué | Dónde |
|---|---|
| App | http://localhost:8030 |
| Vite | http://localhost:5182 |
| Reverb | ws://localhost:8084 |
| MySQL | localhost:3309 (`nuevo_crm`, usuario `nuevocrm`) |

Comandos: `docker compose up -d` · `docker exec nuevocrm_app php artisan …` · `npx tsc --noEmit` para tipos.

Login de prueba: `ti@wasin.ai`, la clave está en credenciales («nuevo-crm · usuario de prueba») y en
`NUEVO_CRM_PASSWORD` del `.env`. No saques credenciales del `.env` al chat.

### Trampas de esta máquina
- La red por defecto de Docker no resuelve DNS: el build va con `network: host`.
- Docker se quedó sin subredes automáticas: la red usa `10.99.30.0/24` fija (wasin-lite usa la `.20`).
- `php artisan queue:restart` apaga `nuevocrm_queue` y no vuelve solo: usa `docker restart nuevocrm_queue`.

## Diseño

- Tokens semánticos, nunca colores raw de Tailwind: `bg-primary`, `bg-success`, `bg-danger`, `bg-warning`, `bg-muted`…
- Cards blancas con `rounded-3xl border border-border`.
- Movimiento e interacción: las skills de Emil Kowalski en `.claude/skills` (`emil-design-eng`, `animate`,
  `choreograph`, `gestures`, `interrupt-ui`, `review-animations`, `fix-layout-shift`, `break-ui`, `learn-taste`…) y sus
  cheatsheets en `docs/emil/`. Antes de animar algo, `animate`; antes de dar por lista una pantalla, `break-ui`.

## Reglas

- No subir (`git push`) ni desplegar sin que lo pidas en ese mensaje (lo frena `.claude/hooks/no-subir-sin-pedido.mjs`).
- No crear ramas: se trabaja en `main`.
- Nunca Supabase.
