<?php

namespace App\Http\Controllers;

use App\Jobs\SincronizarConGoogle;
use App\Models\Actividad;
use App\Support\GoogleCalendar;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirect;
use Throwable;

/**
 * Conectar o desconectar el Google Calendar de la persona. Usa la misma app de Google que el inicio de sesión, pero
 * pide además permiso sobre los eventos del calendario y acceso sin conexión (para sincronizar desde la cola).
 */
class GoogleCalendarController extends Controller
{
    public function conectar(): SymfonyRedirect|RedirectResponse
    {
        if (! GoogleCalendar::disponible()) {
            return to_route('agenda.index')->with('estado', 'Falta configurar la app de Google (GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).');
        }

        return $this->google()
            ->scopes([GoogleCalendar::PERMISO])
            ->with(['access_type' => 'offline', 'prompt' => 'consent', 'include_granted_scopes' => 'true'])
            ->redirect();
    }

    public function volver(Request $request): RedirectResponse
    {
        if (! GoogleCalendar::disponible() || $request->has('error')) {
            return to_route('agenda.index')->with('estado', 'No se conectó Google Calendar.');
        }

        try {
            $google = $this->google()->user();
        } catch (Throwable) {
            return to_route('agenda.index')->with('estado', 'No pudimos conectar Google Calendar. Inténtalo de nuevo.');
        }

        if (! in_array(GoogleCalendar::PERMISO, (array) ($google->approvedScopes ?? []), true)) {
            return to_route('agenda.index')->with('estado', 'Para conectar la agenda hay que darle permiso al calendario.');
        }

        $usuario = $request->user();
        GoogleCalendar::conectar($usuario, $google->token, $google->refreshToken, $google->expiresIn, $google->getEmail());

        // Lo que ya tenía agendado de aquí en adelante se copia a Google.
        Actividad::query()->where('user_id', $usuario->id)->where('vence_at', '>=', now()->startOfDay())->whereNull('google_event_id')
            ->pluck('id')->each(fn (int $id) => SincronizarConGoogle::dispatch($id));

        return to_route('agenda.index')->with('estado', 'Google Calendar conectado.');
    }

    public function desconectar(Request $request): RedirectResponse
    {
        GoogleCalendar::desconectar($request->user());
        // Los eventos ya copiados quedan en Google; aquí se olvida el vínculo.
        Actividad::query()->where('user_id', $request->user()->id)->whereNotNull('google_event_id')->update(['google_event_id' => null]);

        return back()->with('estado', 'Google Calendar desconectado.');
    }

    private function google(): GoogleProvider
    {
        /** @var GoogleProvider $proveedor */
        $proveedor = Socialite::driver('google');

        return $proveedor->redirectUrl(route('agenda.google.volver'));
    }
}
