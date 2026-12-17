# Product

> Borrador. Lo de reservas se decidió el 2026-12-16; el resto todavía se afina.

## Platform

web

## Users

Pymes de Chile que atienden clientes por WhatsApp, web y correo: el dueño y su equipo (ventas, atención, reservas).
Rubros de la bienvenida: inmobiliaria, turismo, salud, educación, retail, gastronomía, servicios profesionales y otro.

## Product Purpose

Orbe junta todas las conversaciones en una bandeja, deja que un agente IA conteste por el negocio y convierte cada
chat en una venta. Eso le sirve a cualquier negocio, y es el centro del producto.

## Reservas (módulo, al estilo AgendaPro)

### La decisión

El modelo de AgendaPro (servicios con duración y precio, profesionales con horario, sitio de reservas) sirve a los
negocios que **venden tiempo**, no a todos. Por eso Orbe **no se convierte en un sistema de agendamiento**: las reservas
son un **módulo que se enciende según el rubro** (y el plan, como hoy la agenda). El CRM sigue siendo el centro.

| Rubro | Encaje con reservas | Qué ve |
|---|---|---|
| Salud y estética, servicios profesionales, educación, talleres y deportes | Completo | Módulo entero |
| Inmobiliaria | A medias: agendar visitas | Agenda simple |
| Restaurantes y eventos | A medias: reserva de mesa (por capacidad, no por profesional) | Más adelante, otro tipo de reserva |
| Turismo y arriendos | A medias: rangos de fechas, no horas | Más adelante, otro tipo de reserva |
| Retail y e-commerce, B2B | No calza | No lo ve |

Lo que diferencia a Orbe de AgendaPro: el **agente IA agenda solo** por WhatsApp y web, y la reserva cae en la misma
bandeja y en el embudo de ventas.

### Lo que ya hay

- Agenda con horario y Google Calendar (`AgendaController`, plan `agenda`).
- El agente IA puede ver horarios libres (`puede_agendar`).
- Página pública por empresa en `/c/{slug}` (hoy abre el chat) y logo en Ajustes › Empresa.

## Plan: Módulo de reservas

### Fase 1: Servicios y profesionales
Objetivo: que el negocio cargue qué vende y quién lo atiende.
Listo cuando: un admin crea servicios y profesionales, y la agenda los usa.
Estado: en curso
- [ ] Servicios: nombre, duración, precio, descripción y foto
- [x] Profesionales: datos, grupo, vínculo con el equipo y horario semanal (`/reservas/profesionales`)
  - [ ] Qué servicios hace cada uno (cuando existan los servicios)
- [ ] Citas de la agenda ligadas a servicio, profesional y contacto
- [~] Encender el módulo: interruptor en Ajustes › Empresa › Módulos, pide un plan con `agenda` (falta sugerirlo según el rubro)

### Fase 2: Sitio de reservas
Objetivo: que el cliente reserve solo, sin escribir.
Listo cuando: en `/c/{slug}` se elige servicio, profesional y hora, y la cita aparece en la agenda y en la bandeja.
Estado: pendiente
- [ ] `/c/{slug}` con logo, descripción, servicios y botón de chat
- [ ] Elegir servicio, profesional y hora libre
- [ ] Datos del cliente y confirmación; crea o reconoce el contacto
- [ ] Cancelar o cambiar la hora desde un link

### Fase 3: El agente IA agenda
Objetivo: que el agente reserve por WhatsApp y web con las mismas reglas del sitio.
Listo cuando: una conversación de prueba termina en una cita real.
Estado: pendiente
- [ ] Herramientas del agente: ver servicios, ver horas libres y reservar
- [ ] La cita queda ligada a la conversación y al negocio del embudo

### Fase 4: Recordatorios
Objetivo: que falten menos clientes.
Listo cuando: cada cita manda confirmación y recordatorio, y la respuesta se ve en la bandeja.
Estado: pendiente
- [ ] Confirmación al reservar por WhatsApp y correo
- [ ] Recordatorio el día antes, con «confirmar» o «cambiar hora»

### Fase 5: Pagos en línea
Objetivo: cobrar o abonar al reservar.
Listo cuando: una reserva con abono se paga con Mercado Pago y queda marcada como pagada.
Estado: pendiente
- [ ] Abono o pago total por servicio, con Mercado Pago
- [ ] Devolución al cancelar según una regla del negocio

Después: reserva de mesa (gastronomía) y por fechas (turismo), sucursales, caja y comisiones.
