<?php

namespace App\Http\Controllers\Auth;

use App\Enums\Rol;
use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\Empresa;
use App\Models\User;
use App\Support\EmpresaActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirect;
use Throwable;

class GoogleController extends Controller
{
    public static function habilitado(): bool
    {
        return filled(config('services.google.client_id')) && filled(config('services.google.client_secret'));
    }

    public function redirect(): SymfonyRedirect
    {
        if (! self::habilitado()) {
            return $this->volverConError('El inicio de sesión con Google todavía no está configurado.');
        }

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        if (! self::habilitado()) {
            return $this->volverConError('El inicio de sesión con Google todavía no está configurado.');
        }

        try {
            $google = Socialite::driver('google')->user();
        } catch (Throwable) {
            return $this->volverConError('No pudimos iniciar sesión con Google. Inténtalo de nuevo.');
        }

        $correo = $google->getEmail();

        if (! $correo || ($google->user['email_verified'] ?? false) !== true) {
            return $this->volverConError('Tu cuenta de Google no tiene un correo verificado.');
        }

        $usuario = User::where('google_id', $google->getId())->first()
            ?? User::where('email', $correo)->first();

        if ($usuario) {
            $usuario->forceFill([
                'google_id' => $google->getId(),
                'email_verified_at' => $usuario->email_verified_at ?? now(),
            ])->save();
        } else {
            // Alguien nuevo: crea su empresa (el nombre lo cambia en la bienvenida) y queda de administrador.
            $nombre = $google->getName() ?: Str::before($correo, '@');
            $empresa = Empresa::query()->create(['nombre' => "Empresa de {$nombre}"]);
            app(EmpresaActual::class)->poner($empresa);
            $usuario = User::forceCreate([
                'name' => $nombre,
                'email' => $correo,
                'google_id' => $google->getId(),
                'password' => Str::password(32),
                'email_verified_at' => now(),
            ]);
            $usuario->assignRole(Rol::Admin->value);
            Bitacora::anotar('empresa.alta', "Se registró {$empresa->nombre} con Google", ['correo' => $correo], $empresa);
        }

        Auth::login($usuario, remember: true);
        $request->session()->regenerate();

        return redirect()->intended(route('conversaciones.index', absolute: false));
    }

    private function volverConError(string $mensaje): RedirectResponse
    {
        return redirect()->route('login')->withErrors(['google' => $mensaje]);
    }
}
