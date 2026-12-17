# Orbe CRM

Proyecto aparte, con el mismo stack y la misma forma que wasin-lite (`~/root/bookforce/wasin-lite`).
El producto se llama **Orbe CRM** (repo `opensyscl/Orbe-CRM`). La carpeta, Docker, la base y las variables `NUEVO_CRM_*` siguen
con el nombre viejo `nuevo-crm`: son internos y no se ven. Qué hace todavía se define: va en `PRODUCT.md`.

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

Login de prueba del CRM: `ti@wasin.ai` (admin de la empresa Fynup), clave en credenciales («nuevo-crm · usuario de prueba») y en
`NUEVO_CRM_PASSWORD` del `.env`. Panel de super admin (`/superadmin`): `superadmin@nuevo-crm.test`, sin empresa,
clave en credenciales («nuevo-crm · super admin (panel)») y en `NUEVO_CRM_SUPERADMIN_PASSWORD`. Se crea con
`php artisan superadmin:crear <correo>`. No saques credenciales del `.env` al chat.

### Trampas de esta máquina
- La red por defecto de Docker no resuelve DNS: el build va con `network: host`.
- Docker se quedó sin subredes automáticas: la red usa `10.99.30.0/24` fija (wasin-lite usa la `.20`).
- `php artisan queue:restart` apaga `nuevocrm_queue` y no vuelve solo: usa `docker restart nuevocrm_queue`.

## Hanami UI

- Viene del monorepo local `~/root/personal/hanami-ui` (sobre ui-sdk, `@ui-sdk/*` 0.1.0-beta.24). `@hanami/ui`,
  `@hanami/estilos` y `@hanami/devtools` están como `file:../hanami-ui/packages/*` (enlaces, no copias);
  `vite.config.js` hace `dedupe` de React y `@ui-sdk/*` para que haya una sola copia.
- Se importa por componente: `import { Button } from '@hanami/ui/button'`, `import { Select } from '@hanami/ui'`
  (Select con `label` + `items`). Nunca desde `@ui-sdk/react` directo.
- Los estilos (`clean/v2`) sólo aplican dentro de `<HanamiZona>` (`@/components/hanami-zona`), que sigue el modo oscuro.
- En desarrollo `resources/js/lib/agente.ts` crea el puente: `window.agent` (`snapshot()`, `act()`, `query()`),
  `window.historial` (deshacer lo del agente), herramientas WebMCP y la barra «Agente» abajo a la derecha.
- **Las pantallas nuevas o rehechas se arman con ui.hanami** (http://localhost:5600, repo `~/root/personal/ui-hanami`):
  `npx -y shadcn@latest add @ui-hanami/<x> --yes` → `resources/js/components/ui-hanami/`. Después hay que volver a fijar
  `@ui-sdk/*` en `0.1.0-beta.24`. Estas páginas van sin `HanamiZona` y con el ScrollArea de ui.hanami. Nada de UI a mano.
  Ejemplo: `pages/reservas/profesionales.tsx`.
- **Las personas van con avatar real:** `Avatar` de ui.hanami con la foto (`user.avatar`) o, si no hay,
  `dibujoDeContacto(id)` (`/image/avatars/persona-N.png`). Nunca círculos con iniciales: las iniciales solo van de
  `AvatarFallback`.
- Cada control con nombre visible y único, para que el agente pueda leer y operar la pantalla. Lo que borra o no se
  deshace lleva `data-agent-confirm="¿…?"` y lo privado va en `data-agent-hidden`.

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
