<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\ErrorCapturado;
use App\Support\MercadoPago;
use App\Support\Polar;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/** Cómo está la app por dentro: errores, la cola, las tareas programadas y los servicios de los que depende. */
class SistemaController extends Controller
{
    public function index(): Response
    {
        $fallidos = DB::table('failed_jobs')->latest('failed_at')->limit(30)->get()->map(fn ($f) => [
            'uuid' => $f->uuid,
            'cola' => $f->queue,
            'trabajo' => class_basename((string) (json_decode($f->payload, true)['displayName'] ?? 'Trabajo')),
            'error' => Str::limit(strtok((string) $f->exception, "\n") ?: '', 220),
            'fecha' => Carbon::parse($f->failed_at)->toIso8601String(),
        ]);

        Artisan::call('schedule:list');

        return Inertia::render('superadmin/sistema', [
            'salud' => $this->salud(),
            'errores' => ErrorCapturado::query()->with('empresa:id,nombre')->orderByRaw('resuelto_at is not null')->latest('ultimo_at')->limit(40)->get()
                ->map(fn (ErrorCapturado $e) => [
                    'id' => $e->id,
                    'clase' => class_basename($e->clase),
                    'mensaje' => Str::limit($e->mensaje, 240),
                    'lugar' => $e->archivo ? "{$e->archivo}:{$e->linea}" : null,
                    'url' => $e->url,
                    'empresa' => $e->empresa?->nombre,
                    'veces' => $e->veces,
                    'ultimo' => $e->ultimo_at?->toIso8601String(),
                    'resuelto' => $e->resuelto_at !== null,
                ]),
            'cola' => [
                'pendientes' => DB::table('jobs')->count(),
                'atrasados' => DB::table('jobs')->where('available_at', '<', now()->subMinutes(5)->getTimestamp())->count(),
                'porCola' => DB::table('jobs')->selectRaw('queue as cola, count(*) as total')->groupBy('queue')->get(),
                'fallidos' => $fallidos,
                'totalFallidos' => DB::table('failed_jobs')->count(),
            ],
            'programadas' => trim(Artisan::output()),
        ]);
    }

    /** @return list<array{nombre: string, estado: string, detalle: string}> */
    private function salud(): array
    {
        $probar = function (string $nombre, callable $prueba): array {
            $inicio = microtime(true);
            try {
                [$estado, $detalle] = $prueba();
            } catch (Throwable $e) {
                [$estado, $detalle] = ['mal', Str::limit($e->getMessage(), 120)];
            }
            if ($estado === 'bien' && $detalle === '') {
                $detalle = 'Responde en '.(int) round((microtime(true) - $inicio) * 1000).' ms';
            }

            return ['nombre' => $nombre, 'estado' => $estado, 'detalle' => $detalle];
        };
        $configurado = fn (mixed $valor, string $falta) => filled($valor) ? ['bien', 'Configurado'] : ['aviso', $falta];

        return [
            $probar('Base de datos', function () {
                DB::select('select 1');

                return ['bien', ''];
            }),
            $probar('Caché', function () {
                Cache::put('superadmin:salud', 'ok', 10);

                return Cache::get('superadmin:salud') === 'ok' ? ['bien', ''] : ['mal', 'No guarda lo que se le pide'];
            }),
            $probar('Cola', function () {
                $atrasados = DB::table('jobs')->where('available_at', '<', now()->subMinutes(5)->getTimestamp())->count();

                return $atrasados === 0 ? ['bien', 'Sin trabajos atrasados'] : ['aviso', "{$atrasados} trabajos llevan más de 5 minutos esperando: revisa nuevocrm_queue"];
            }),
            $probar('Tiempo real (Reverb)', function () {
                $opciones = config('broadcasting.connections.reverb.options');
                $socket = @fsockopen((string) ($opciones['host'] ?? 'localhost'), (int) ($opciones['port'] ?? 8080), $codigo, $mensaje, 1.5);
                if (! $socket) {
                    return ['mal', "No responde: {$mensaje}"];
                }
                fclose($socket);

                return ['bien', ''];
            }),
            $probar('Mercado Pago', fn () => MercadoPago::disponible()
                ? (filled(config('services.mercadopago.webhook_secret')) ? ['bien', 'Configurado'] : ['aviso', 'Falta la clave secreta del webhook'])
                : ['aviso', 'Falta MERCADOPAGO_ACCESS_TOKEN: no se puede cobrar']),
            $probar('Polar (USD)', fn () => Polar::disponible()
                ? (filled(config('services.polar.webhook_secret')) ? ['bien', config('services.polar.sandbox') ? 'Configurado (sandbox)' : 'Configurado'] : ['aviso', 'Falta POLAR_WEBHOOK_SECRET'])
                : ['aviso', 'Falta POLAR_ACCESS_TOKEN o los productos: no se cobra en dólares']),
            $probar('Agente IA (Anthropic)', fn () => $configurado(config('services.anthropic.key'), 'Falta ANTHROPIC_API_KEY: el agente no responde')),
            $probar('Entrar con Google', fn () => $configurado(config('services.google.client_id'), 'Falta GOOGLE_CLIENT_ID')),
        ];
    }

    public function resolverError(ErrorCapturado $error): RedirectResponse
    {
        $error->update(['resuelto_at' => now()]);

        return back()->with('estado', 'Marcaste el error como resuelto. Si vuelve a pasar, se abre solo.');
    }

    public function borrarError(ErrorCapturado $error): RedirectResponse
    {
        $error->delete();

        return back()->with('estado', 'Borraste el error.');
    }

    public function reintentar(string $uuid): RedirectResponse
    {
        Artisan::call('queue:retry', ['id' => [$uuid]]);
        Bitacora::anotar('superadmin.reintentar', 'Reintentó un trabajo fallido', ['uuid' => $uuid]);

        return back()->with('estado', 'El trabajo volvió a la cola.');
    }

    public function olvidar(string $uuid): RedirectResponse
    {
        Artisan::call('queue:forget', ['id' => $uuid]);

        return back()->with('estado', 'Borraste el trabajo fallido.');
    }
}
