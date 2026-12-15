<?php

namespace App\Support;

use App\Http\Controllers\Auth\GoogleController;
use App\Models\Actividad;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * El Google Calendar de una persona: lee sus eventos para mostrarlos en la agenda (y para que el agente IA no agende
 * encima) y copia allá sus actividades. Los tokens viven cifrados en `users.google_calendar`; el de acceso se renueva
 * solo con el de refresco. Si Google falla, la agenda sigue funcionando sin él.
 */
class GoogleCalendar
{
    public const PERMISO = 'https://www.googleapis.com/auth/calendar.events';

    private const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

    public static function disponible(): bool
    {
        return GoogleController::habilitado();
    }

    public static function conectado(?User $usuario): bool
    {
        return filled($usuario?->google_calendar['refresh_token'] ?? null);
    }

    /**
     * Los eventos de Google entre dos fechas, menos los que copiamos nosotros (ya están como actividades).
     *
     * @return list<array{id: string, titulo: string, vence: Carbon, termina: Carbon, todoElDia: bool, enlace: string|null}>
     */
    public static function eventos(User $usuario, Carbon $desde, Carbon $hasta): array
    {
        if (! self::conectado($usuario)) {
            return [];
        }

        $version = Cache::get("google-calendar:{$usuario->id}:version", 0);
        $clave = "google-calendar:{$usuario->id}:{$version}:{$desde->timestamp}:{$hasta->timestamp}";

        return Cache::remember($clave, 60, function () use ($usuario, $desde, $hasta) {
            $respuesta = self::pedir($usuario, fn (PendingRequest $http) => $http->get(self::API, [
                'timeMin' => $desde->toRfc3339String(),
                'timeMax' => $hasta->toRfc3339String(),
                'singleEvents' => 'true',
                'orderBy' => 'startTime',
                'maxResults' => 250,
            ]));

            return collect($respuesta['items'] ?? [])
                ->filter(fn (array $e) => ($e['status'] ?? '') !== 'cancelled' && ! isset($e['extendedProperties']['private']['actividad']))
                ->map(function (array $e) {
                    $todoElDia = isset($e['start']['date']);
                    $zona = config('app.timezone');

                    return [
                        'id' => (string) $e['id'],
                        'titulo' => (string) ($e['summary'] ?? '(sin título)'),
                        'vence' => Carbon::parse($e['start']['dateTime'] ?? $e['start']['date'], $zona)->setTimezone($zona),
                        'termina' => Carbon::parse($e['end']['dateTime'] ?? $e['end']['date'], $zona)->setTimezone($zona),
                        'todoElDia' => $todoElDia,
                        'enlace' => $e['htmlLink'] ?? null,
                    ];
                })
                ->values()
                ->all();
        });
    }

    /** Crea o actualiza en Google el evento de una actividad de alguien con su calendario conectado. */
    public static function guardar(Actividad $actividad): void
    {
        $usuario = $actividad->responsable;
        if (! $usuario || ! self::conectado($usuario)) {
            return;
        }

        $evento = [
            'summary' => $actividad->titulo,
            'description' => $actividad->notas,
            'start' => ['dateTime' => $actividad->vence_at->toRfc3339String(), 'timeZone' => config('app.timezone')],
            'end' => ['dateTime' => ($actividad->termina_at ?? $actividad->vence_at->copy()->addMinutes(30))->toRfc3339String(), 'timeZone' => config('app.timezone')],
            'extendedProperties' => ['private' => ['actividad' => (string) $actividad->id]],
        ];

        $id = $actividad->google_event_id;
        $respuesta = self::pedir($usuario, fn (PendingRequest $http) => $id
            ? $http->patch(self::API.'/'.rawurlencode($id), $evento)
            : $http->post(self::API, $evento));

        if (! $id && isset($respuesta['id'])) {
            $actividad->forceFill(['google_event_id' => $respuesta['id']])->saveQuietly();
        }
        self::olvidar($usuario);
    }

    public static function borrar(User $usuario, string $eventoId): void
    {
        self::pedir($usuario, fn (PendingRequest $http) => $http->delete(self::API.'/'.rawurlencode($eventoId)));
        self::olvidar($usuario);
    }

    /** Guarda los tokens que devolvió Google al conectar. El de refresco sólo viene la primera vez: se conserva. */
    public static function conectar(User $usuario, string $token, ?string $refresco, ?int $segundos, ?string $correo): void
    {
        $usuario->forceFill(['google_calendar' => [
            'token' => $token,
            'refresh_token' => $refresco ?? ($usuario->google_calendar['refresh_token'] ?? null),
            'vence' => now()->addSeconds(($segundos ?? 3600) - 60)->timestamp,
            'correo' => $correo,
        ]])->save();
    }

    public static function desconectar(User $usuario): void
    {
        $token = $usuario->google_calendar['refresh_token'] ?? null;
        if ($token) {
            try {
                Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/revoke', ['token' => $token]);
            } catch (ConnectionException) {
                // Si no se pudo revocar, igual se olvida acá; la persona lo puede quitar en su cuenta de Google.
            }
        }
        $usuario->forceFill(['google_calendar' => null])->save();
        self::olvidar($usuario);
    }

    /**
     * @param  callable(PendingRequest): Response  $hacer
     * @return array<string, mixed>
     */
    private static function pedir(User $usuario, callable $hacer): array
    {
        $token = self::token($usuario);
        if (! $token) {
            return [];
        }

        try {
            $respuesta = $hacer(Http::withToken($token)->acceptJson()->timeout(15));
        } catch (ConnectionException) {
            return [];
        }

        return $respuesta->successful() ? (array) $respuesta->json() : [];
    }

    private static function token(User $usuario): ?string
    {
        $datos = $usuario->google_calendar ?? [];
        if (($datos['vence'] ?? 0) > now()->timestamp && filled($datos['token'] ?? null)) {
            return $datos['token'];
        }
        if (blank($datos['refresh_token'] ?? null)) {
            return null;
        }

        try {
            $respuesta = Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
                'client_id' => config('services.google.client_id'),
                'client_secret' => config('services.google.client_secret'),
                'refresh_token' => $datos['refresh_token'],
                'grant_type' => 'refresh_token',
            ]);
        } catch (ConnectionException) {
            return null;
        }

        if ($respuesta->json('error') === 'invalid_grant') {
            // La persona quitó el permiso desde Google: queda desconectado.
            $usuario->forceFill(['google_calendar' => null])->save();

            return null;
        }
        if (! $respuesta->successful() || ! $respuesta->json('access_token')) {
            return null;
        }

        self::conectar($usuario, $respuesta->json('access_token'), null, $respuesta->json('expires_in'), $datos['correo'] ?? null);

        return $respuesta->json('access_token');
    }

    private static function olvidar(User $usuario): void
    {
        // Las claves llevan el rango: se invalidan todas subiendo la versión del usuario.
        Cache::forever("google-calendar:{$usuario->id}:version", Cache::get("google-calendar:{$usuario->id}:version", 0) + 1);
    }
}
