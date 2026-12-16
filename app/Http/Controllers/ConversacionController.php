<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Models\Agente;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\Negocio;
use App\Models\RespuestaRapida;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConversacionController extends Controller
{
    private const PESTANAS = ['mias', 'sin-asignar', 'todas'];

    private const VISTAS = ['sin-atender', 'menciones'];

    private const POR_PAGINA = 100;

    public function index(Request $request): Response
    {
        return $this->pagina($request, null);
    }

    public function show(Request $request, Conversacion $conversacion): Response
    {
        // Abrirla la deja leída; precargarla (pasar el mouse por la lista) no.
        if ($conversacion->no_leidos > 0 && $request->header('Purpose') !== 'prefetch') {
            $conversacion->update(['no_leidos' => 0]);
        }

        return $this->pagina($request, $conversacion);
    }

    /** Las páginas que siguen de la lista, para el scroll infinito (la primera llega con la página). */
    public function lista(Request $request): JsonResponse
    {
        $usuario = $request->user();
        abort_unless($usuario instanceof User, 403);

        $pagina = $this->listaDe($request, $usuario)->simplePaginate(self::POR_PAGINA, ['*'], 'pagina');

        return response()->json([
            'conversaciones' => collect($pagina->items())->map(fn (Conversacion $c) => $this->resumen($c))->values(),
            'siguiente' => $pagina->hasMorePages() ? $pagina->currentPage() + 1 : null,
        ]);
    }

    /** @return array{pestana: string, estado: EstadoConversacion, canal: ?Canal, orden: string, vista: ?string, archivadas: bool} */
    private function filtros(Request $request): array
    {
        return [
            'pestana' => in_array($request->query('pestana'), self::PESTANAS, true) ? (string) $request->query('pestana') : 'mias',
            'estado' => EstadoConversacion::tryFrom((string) $request->query('estado')) ?? EstadoConversacion::Abierta,
            'canal' => Canal::tryFrom((string) $request->query('canal')),
            'orden' => $request->query('orden') === 'antiguas' ? 'antiguas' : 'recientes',
            'vista' => in_array($request->query('vista'), self::VISTAS, true) ? (string) $request->query('vista') : null,
            'archivadas' => $request->boolean('archivadas'),
        ];
    }

    /** @return Builder<Conversacion> Las conversaciones del estado, canal y vista elegidos, sin separar por pestaña. */
    private function baseDe(Request $request, User $usuario, bool $conEstado = true): Builder
    {
        ['estado' => $estado, 'canal' => $canal, 'vista' => $vista, 'archivadas' => $archivadas] = $this->filtros($request);

        // Las archivadas no salen en la bandeja: tienen su vista (`?archivadas=1`), con todos los estados juntos.
        return Conversacion::query()
            ->when($archivadas, fn (Builder $q) => $q->whereNotNull('archivada_at'), fn (Builder $q) => $q->whereNull('archivada_at'))
            ->when($conEstado && ! $archivadas, fn (Builder $q) => $q->where('estado', $estado))
            ->when($canal, fn (Builder $q) => $q->where('canal', $canal))
            // Sin atender: lo último que se dijo (sin contar notas) lo dijo el contacto.
            ->when($vista === 'sin-atender', fn (Builder $q) => $q->whereHas('ultimoMensaje', fn (Builder $m) => $m->where('autor', AutorMensaje::Contacto)))
            ->when($vista === 'menciones', fn (Builder $q) => $q->whereHas('mensajes.mencionados', fn (Builder $u) => $u->whereKey($usuario->id)));
    }

    /** @return Builder<Conversacion> La lista de la pestaña, ordenada. */
    private function listaDe(Request $request, User $usuario): Builder
    {
        ['pestana' => $pestana, 'orden' => $orden, 'estado' => $estado] = $this->filtros($request);
        // Las resueltas van por cuándo se resolvieron (la lista las separa por día); el resto, por el último mensaje.
        $fecha = $estado === EstadoConversacion::Resuelta ? 'coalesce(resuelta_at, ultimo_mensaje_at)' : 'ultimo_mensaje_at';

        return $this->baseDe($request, $usuario)
            ->when($pestana === 'mias', fn (Builder $q) => $q->where('user_id', $usuario->id))
            ->when($pestana === 'sin-asignar', fn (Builder $q) => $q->whereNull('user_id'))
            ->with(['contacto', 'agente', 'ultimoMensaje'])
            ->orderByRaw($fecha.' '.($orden === 'recientes' ? 'desc' : 'asc'))
            ->orderBy('id', 'desc');
    }

    private function pagina(Request $request, ?Conversacion $abierta): Response
    {
        $usuario = $request->user();
        abort_unless($usuario instanceof User, 403);

        ['pestana' => $pestana, 'estado' => $estado, 'canal' => $canal, 'orden' => $orden, 'vista' => $vista, 'archivadas' => $archivadas] = $this->filtros($request);
        $base = $this->baseDe($request, $usuario);

        $conteos = [
            'mias' => (clone $base)->where('user_id', $usuario->id)->count(),
            'sinAsignar' => (clone $base)->whereNull('user_id')->count(),
            'todas' => (clone $base)->count(),
        ];

        // Cuántas hay en cada estado, con la pestaña, el canal y la vista de ahora: los números del panel de filtros.
        $porEstado = $this->baseDe($request, $usuario, conEstado: false)
            ->when($pestana === 'mias', fn (Builder $q) => $q->where('user_id', $usuario->id))
            ->when($pestana === 'sin-asignar', fn (Builder $q) => $q->whereNull('user_id'))
            ->toBase()->selectRaw('estado, count(*) as total')->groupBy('estado')->pluck('total', 'estado');

        $lista = $this->listaDe($request, $usuario)->simplePaginate(self::POR_PAGINA, ['*'], 'pagina', 1);

        return Inertia::render('conversaciones/index', [
            'filtros' => ['pestana' => $pestana, 'estado' => $estado->value, 'canal' => $canal?->value, 'orden' => $orden, 'vista' => $vista, 'archivadas' => $archivadas],
            'cuantasArchivadas' => Conversacion::query()->whereNotNull('archivada_at')->count(),
            'conteos' => $conteos,
            'porEstado' => collect(EstadoConversacion::cases())->mapWithKeys(fn (EstadoConversacion $e) => [$e->value => (int) ($porEstado[$e->value] ?? 0)]),
            'conversaciones' => collect($lista->items())->map(fn (Conversacion $c) => $this->resumen($c))->values(),
            'siguiente' => $lista->hasMorePages() ? 2 : null,
            'conversacion' => $abierta ? $this->detalle($abierta) : null,
            'respuestasRapidas' => fn () => RespuestaRapida::query()->orderBy('atajo')->get(['id', 'atajo', 'texto']),
            'etiquetasUsadas' => fn () => Conversacion::query()->whereNotNull('etiquetas')->pluck('etiquetas')->flatten()->unique()->sort()->values(),
            'agentesIa' => fn () => Agente::query()->orderBy('nombre')->get(['id', 'nombre', 'plantilla', 'publicado']),
            'agentes' => User::query()->orderBy('name')->get(['id', 'name', 'foto', 'ausente'])
                ->map(fn (User $u) => ['id' => $u->id, 'nombre' => $u->name, 'foto' => $u->avatar, 'ausente' => (bool) $u->ausente]),
        ]);
    }

    /** @return array<string, mixed> */
    private function resumen(Conversacion $c): array
    {
        $ultimo = $c->ultimoMensaje;

        return [
            'id' => $c->id,
            'contacto' => ['id' => $c->contacto->id, 'nombre' => $c->contacto->nombre],
            'canal' => $c->canal->value,
            'estado' => $c->estado->value,
            'prioridad' => $c->prioridad?->value,
            'agente' => $c->agente ? ['id' => $c->agente->id, 'nombre' => $c->agente->name] : null,
            'etiquetas' => $c->etiquetas ?? [],
            'noLeidos' => $c->no_leidos,
            'ultimoMensajeAt' => $c->ultimo_mensaje_at?->toIso8601String(),
            'resueltaAt' => $c->resuelta_at?->toIso8601String(),
            'archivada' => $c->archivada_at !== null,
            'piensa' => $c->botPensando(conUltimoCargado: true),
            'ultimoMensaje' => $ultimo ? ['cuerpo' => $ultimo->resumen(), 'autor' => $ultimo->autor->value] : null,
        ];
    }

    /** @return array<string, mixed> */
    private function detalle(Conversacion $c): array
    {
        $c->load(['contacto', 'agente', 'ultimoMensaje', 'mensajes' => fn ($q) => $q->with('usuario')->orderBy('created_at')->orderBy('id')]);

        $anteriores = $c->contacto->conversaciones()
            ->whereKeyNot($c->id)
            ->with('ultimoMensaje')
            ->latest('ultimo_mensaje_at')
            ->limit(10)
            ->get()
            ->map(fn (Conversacion $a) => [
                'id' => $a->id,
                'estado' => $a->estado->value,
                'canal' => $a->canal->value,
                'ultimoMensajeAt' => $a->ultimo_mensaje_at?->toIso8601String(),
                'ultimoMensaje' => $a->ultimoMensaje?->cuerpo,
            ]);

        return [
            ...$this->resumen($c),
            'equipo' => $c->equipo,
            // El agente IA: el elegido (null, el de su canal), el del canal y si está en pausa.
            'ia' => [
                'agenteId' => $c->agente_ia_id,
                'delCanal' => Agente::delCanal($c->canal)?->only(['id', 'nombre']),
                'pausado' => $c->bot_pausado,
                'piensa' => $c->botPensando(),
                'sinRespuesta' => $c->porQueNoContesta(),
                'contesta' => $c->agenteQueContesta()?->nombre,
            ],
            'contacto' => [
                'id' => $c->contacto->id,
                'nombre' => $c->contacto->nombre,
                'cargo' => $c->contacto->cargo,
                'empresa' => $c->contacto->empresa,
                'correo' => $c->contacto->correo,
                'telefono' => $c->contacto->telefono,
                'ubicacion' => $c->contacto->ubicacion,
                'atributos' => (object) ($c->contacto->atributos ?? []),
            ],
            'mensajes' => $c->mensajes->map(fn (Mensaje $m) => [
                'id' => $m->id,
                'autor' => $m->autor->value,
                'cuerpo' => $m->cuerpo,
                'adjuntos' => $m->adjuntosParaVer(),
                'privado' => $m->privado,
                'leido' => $m->leido_at !== null,
                'at' => $m->created_at->toIso8601String(),
                'usuario' => $m->usuario ? ['id' => $m->usuario->id, 'nombre' => $m->usuario->name, 'foto' => $m->usuario->avatar] : null,
            ])->values(),
            'anteriores' => $anteriores,
            'negocios' => Negocio::delContacto($c->contacto_id),
        ];
    }
}
