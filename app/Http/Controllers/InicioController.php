<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\EstadoConversacion;
use App\Enums\Rol;
use App\Models\Actividad;
use App\Models\Ajuste;
use App\Models\Conversacion;
use App\Models\Etapa;
use App\Models\Mensaje;
use App\Models\Negocio;
use App\Support\Metricas;
use App\Support\PuestaEnMarcha;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pantalla de inicio: cómo anduvo la bandeja, lo que te espera y lo último que hizo el agente.
 */
class InicioController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('inicio', [
            'metricas' => [
                '7' => (new Metricas(7))->tarjetas(),
                '30' => (new Metricas(30))->tarjetas(),
            ],
            'pendientes' => $this->pendientes((int) $request->user()?->id),
            'agente' => $this->ultimoDelAgente(),
            'ventas' => $this->embudo(),
            'agenda' => $this->agenda((int) $request->user()?->id),
            // Los primeros pasos de la cuenta, sólo para quien administra el espacio.
            'puestaEnMarcha' => $request->user()?->can(Rol::PERMISO_EQUIPO) ? PuestaEnMarcha::pasos() : null,
        ]);
    }

    /** «Ocultar» en la lista de primeros pasos: no vuelve a salir para nadie de la empresa. */
    public function ocultarPuestaEnMarcha(): RedirectResponse
    {
        Ajuste::guardar(PuestaEnMarcha::AJUSTE, true);

        return back();
    }

    /**
     * Tus conversaciones abiertas donde lo último lo escribió el contacto: primero la que lleva más esperando.
     *
     * @return list<array<string, mixed>>
     */
    private function pendientes(int $usuario): array
    {
        return Conversacion::query()
            ->with(['contacto', 'ultimoMensaje'])
            ->where('user_id', $usuario)
            ->where('estado', EstadoConversacion::Abierta)
            ->whereHas('ultimoMensaje', fn ($q) => $q->where('autor', AutorMensaje::Contacto))
            ->orderBy('ultimo_mensaje_at')
            ->limit(5)
            ->get()
            ->map(fn (Conversacion $c) => [
                'id' => $c->id,
                'titulo' => $c->contacto->nombre,
                'detalle' => $c->ultimoMensaje?->cuerpo,
                'canal' => $c->canal->value,
                'desde' => $c->ultimo_mensaje_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }

    /**
     * Tus actividades pendientes hasta mañana, atrasadas incluidas.
     *
     * @return list<array<string, mixed>>
     */
    private function agenda(int $usuario): array
    {
        return Actividad::query()
            ->with(['negocio', 'contacto', 'responsable'])
            ->where('user_id', $usuario)
            ->whereNull('hecha_at')
            ->where('vence_at', '<', now()->addDay()->endOfDay())
            ->orderBy('vence_at')
            ->limit(6)
            ->get()
            ->map->paraLaVista()
            ->values()
            ->all();
    }

    /** @return array<string, mixed>|null La última respuesta del bot y lo que le habían escrito. */
    private function ultimoDelAgente(): ?array
    {
        $respuesta = Mensaje::query()
            ->with('conversacion.contacto')
            ->where('autor', AutorMensaje::Bot)
            ->where('privado', false)
            ->latest('created_at')
            ->latest('id')
            ->first();
        if ($respuesta === null) {
            return null;
        }

        $pregunta = $respuesta->conversacion->mensajes()
            ->where('autor', AutorMensaje::Contacto)
            ->where('created_at', '<=', $respuesta->created_at)
            ->latest('created_at')
            ->latest('id')
            ->first();

        return [
            'conversacion' => $respuesta->conversacion_id,
            'contacto' => $respuesta->conversacion->contacto->nombre,
            'semilla' => $respuesta->conversacion->contacto_id,
            'canal' => $respuesta->conversacion->canal->value,
            'mensaje' => $pregunta?->cuerpo,
            'respuesta' => $respuesta->cuerpo,
            'hora' => $respuesta->created_at?->toIso8601String(),
        ];
    }

    /**
     * Cuántos negocios hay en cada etapa: los abiertos todos, los cerrados de los últimos 30 días (igual que el tablero).
     *
     * @return list<array<string, mixed>>
     */
    private function embudo(): array
    {
        $cuantos = Negocio::query()
            ->where(fn ($w) => $w->whereNull('cerrado_at')->orWhere('cerrado_at', '>=', now()->subDays(VentasController::DIAS_CERRADOS)))
            ->selectRaw('etapa_id, count(*) as cantidad, sum(monto) as suma')
            ->groupBy('etapa_id')
            ->get()
            ->keyBy('etapa_id');

        return Etapa::query()->enOrden()->get()->map(fn (Etapa $e) => [
            'id' => $e->id,
            'nombre' => $e->nombre,
            'desenlace' => $e->desenlace->value,
            'cantidad' => (int) ($cuantos[$e->id]->cantidad ?? 0),
            'suma' => (int) ($cuantos[$e->id]->suma ?? 0),
        ])->values()->all();
    }
}
