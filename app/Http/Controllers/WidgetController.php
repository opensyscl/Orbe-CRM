<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Events\WidgetMensaje;
use App\Jobs\ContestarConAgente;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Empresa;
use App\Models\Mensaje;
use App\Support\EmpresaActual;
use App\Support\Reparto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * El chat de la web del cliente. Sin login: el visitante se identifica con el token de su
 * conversación, que recibe al escribir por primera vez y guarda su navegador.
 */
class WidgetController extends Controller
{
    /** El nombre del visitante mientras no lo da. */
    public const VISITANTE = 'Visitante web';

    /** La web de mentira para probar el chat; con sesión, el de tu empresa. */
    public function demo(Request $request): Response
    {
        $clave = $request->string('clave')->toString() ?: app(EmpresaActual::class)->empresa()?->widget_clave;

        return Inertia::render('widget/demo', ['clave' => $clave ?: null]);
    }

    /** Lo que carga el iframe de `public/widget.js` en la web del cliente. */
    public function marco(Request $request): Response
    {
        $empresa = $this->deLaClave($request->string('clave')->toString());

        return Inertia::render('widget/marco', [
            'clave' => $empresa?->widget_clave,
            'empresa' => Str::limit(trim($request->string('empresa')->toString()), 60, '') ?: ($empresa->nombre ?? config('app.name')),
            'logo' => $empresa?->logo_url,
        ]);
    }

    /** `/c/{slug}`: el chat de la empresa a pantalla completa, para compartir el link. */
    public function pagina(string $slug): Response
    {
        $empresa = Empresa::query()->where('estado', 'activa')->where('slug', $slug)->first();
        abort_unless($empresa instanceof Empresa, 404);

        return Inertia::render('widget/pagina', [
            'clave' => $empresa->widget_clave,
            'empresa' => $empresa->nombre,
            'logo' => $empresa->logo_url,
        ]);
    }

    public function conversacion(Request $request): JsonResponse
    {
        $conversacion = $this->delToken($request->string('token')->toString());
        abort_unless($conversacion instanceof Conversacion, 404);

        $mensajes = $conversacion->mensajes()
            ->where('privado', false)
            ->with('usuario')
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->map(fn (Mensaje $m) => WidgetMensaje::paraElVisitante($m));

        return response()->json(['mensajes' => $mensajes]);
    }

    public function enviar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'token' => ['nullable', 'string', 'max:64'],
            'clave' => ['required_without:token', 'nullable', 'string', 'max:32'],
            'cuerpo' => ['required', 'string', 'max:2000'],
            'nombre' => ['nullable', 'string', 'max:80'],
        ]);
        $cuerpo = trim($datos['cuerpo']);
        abort_if($cuerpo === '', 422, 'Escribe un mensaje.');

        $conversacion = isset($datos['token']) ? $this->delToken($datos['token']) : null;
        abort_if(isset($datos['token']) && $conversacion === null, 404);
        // Un visitante nuevo llega con la clave pública de la empresa: la conversación queda en ella.
        if ($conversacion === null) {
            $empresa = $this->deLaClave((string) ($datos['clave'] ?? ''));
            abort_unless($empresa instanceof Empresa, 404);
            app(EmpresaActual::class)->poner($empresa);
        }

        $mensaje = DB::transaction(function () use (&$conversacion, $datos, $cuerpo) {
            if ($conversacion === null) {
                $contacto = Contacto::create([
                    'nombre' => trim($datos['nombre'] ?? '') ?: self::VISITANTE,
                    'atributos' => ['origen' => 'widget'],
                ]);
                $conversacion = Conversacion::create([
                    'contacto_id' => $contacto->id,
                    'canal' => Canal::Web,
                    'widget_token' => Str::random(48),
                    'estado' => EstadoConversacion::Abierta,
                    'user_id' => Reparto::siguiente()?->id,
                ]);
            }

            $mensaje = $conversacion->mensajes()->create([
                'autor' => AutorMensaje::Contacto,
                'cuerpo' => $cuerpo,
                'privado' => false,
            ]);
            $conversacion->update([
                'estado' => EstadoConversacion::Abierta,
                'resuelta_at' => null,
                'no_leidos' => $conversacion->no_leidos + 1,
                'ultimo_mensaje_at' => now(),
            ]);

            return $mensaje;
        });

        BandejaCambio::dispatch($conversacion->id, 'mensaje');
        ContestarConAgente::siCorresponde($conversacion, $mensaje);

        return response()->json([
            'token' => $conversacion->widget_token,
            'mensaje' => WidgetMensaje::paraElVisitante($mensaje),
        ], 201);
    }

    /** La conversación del visitante, en cualquier empresa; deja puesta la suya. */
    private function delToken(string $token): ?Conversacion
    {
        if ($token === '') {
            return null;
        }

        $conversacion = Conversacion::query()->withoutGlobalScopes()->where('canal', Canal::Web)->where('widget_token', $token)->first();
        if ($conversacion && ! $this->deLaClave(null, $conversacion->empresa_id)) {
            return null;
        }
        app(EmpresaActual::class)->poner($conversacion?->empresa_id ?? app(EmpresaActual::class)->id());

        return $conversacion;
    }

    /** La empresa activa dueña de una clave del widget (o de un id). */
    private function deLaClave(?string $clave, ?int $id = null): ?Empresa
    {
        if (($clave === null || $clave === '') && $id === null) {
            return null;
        }

        return Empresa::query()->where('estado', 'activa')
            ->when($id !== null, fn ($q) => $q->whereKey($id), fn ($q) => $q->where('widget_clave', $clave))
            ->first();
    }
}
