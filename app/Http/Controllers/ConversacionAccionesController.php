<?php

namespace App\Http\Controllers;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Events\WidgetMensaje;
use App\Http\Requests\Conversaciones\AsignarRequest;
use App\Http\Requests\Conversaciones\CambiarDatosRequest;
use App\Http\Requests\Conversaciones\CambiarEstadoRequest;
use App\Http\Requests\Conversaciones\EnviarMensajeRequest;
use App\Http\Requests\Conversaciones\MarcarLeidaRequest;
use App\Jobs\ContestarConAgente;
use App\Models\Agente;
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use App\Notifications\ConversacionAsignada;
use App\Notifications\MencionEnNota;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;

class ConversacionAccionesController extends Controller
{
    public function enviarMensaje(EnviarMensajeRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $privado = $request->boolean('privado');

        $mensaje = $conversacion->mensajes()->create([
            'autor' => AutorMensaje::Agente,
            'user_id' => $request->user()?->id,
            'cuerpo' => $request->string('cuerpo')->trim()->toString(),
            'adjuntos' => $this->guardarAdjuntos($request, $conversacion),
            'privado' => $privado,
        ]);

        if (! $privado) {
            // Si contesta una persona, el agente IA se calla hasta que la devuelvan con «Volver a IA».
            $conversacion->update(['ultimo_mensaje_at' => now(), 'bot_pausado' => true]);
        } else {
            $mencionados = Mensaje::mencionesEn($mensaje->cuerpo, User::query()->whereKeyNot($request->user()?->id)->get());
            $mensaje->mencionados()->sync($mencionados);
            Notification::send(User::query()->whereKey($mencionados)->get(), new MencionEnNota($mensaje));
        }

        BandejaCambio::dispatch($conversacion->id, 'mensaje', $request->user()?->id);

        if (! $privado && $conversacion->canal === Canal::Web && $conversacion->widget_token !== null) {
            WidgetMensaje::dispatch($conversacion->widget_token, $mensaje->load('usuario'));
        }

        return back();
    }

    public function cambiarEstado(CambiarEstadoRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $estado = $request->enum('estado', EstadoConversacion::class);
        $conversacion->update([
            'estado' => $estado,
            'resuelta_at' => $estado === EstadoConversacion::Resuelta ? ($conversacion->resuelta_at ?? now()) : null,
        ]);

        BandejaCambio::dispatch($conversacion->id, 'estado', $request->user()?->id);

        return back();
    }

    public function asignar(AsignarRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $antes = $conversacion->user_id;
        $conversacion->update(['user_id' => $request->validated('user_id')]);

        // Aviso por correo a quien la recibe, salvo que se la haya tomado él mismo.
        $nuevo = $conversacion->agente;
        if ($nuevo && $nuevo->id !== $antes && $nuevo->id !== $request->user()?->id) {
            $nuevo->notify(new ConversacionAsignada($conversacion, $request->user()));
        }

        BandejaCambio::dispatch($conversacion->id, 'asignacion', $request->user()?->id);

        return back();
    }

    /** Qué agente IA contesta ésta (null, el de su canal) y si está en pausa porque contesta una persona. */
    public function cambiarAgenteIa(Request $request, Conversacion $conversacion): RedirectResponse
    {
        $datos = $request->validate([
            'agente_ia_id' => ['present', 'nullable', 'integer', fn ($campo, $valor, $falla) => $valor === null || Agente::query()->whereKey($valor)->exists() ?: $falla('Ese agente no existe.')],
            'bot_pausado' => ['required', 'boolean'],
        ]);
        $conversacion->update($datos);
        BandejaCambio::dispatch($conversacion->id, 'datos', $request->user()?->id);

        // Al volver a IA, si lo último lo escribió el cliente, el agente lo contesta.
        $ultimo = $conversacion->mensajes()->where('privado', false)->latest('id')->first();
        if (! $conversacion->bot_pausado && $ultimo?->autor === AutorMensaje::Contacto) {
            ContestarConAgente::siCorresponde($conversacion, $ultimo);
        }

        return back();
    }

    public function cambiarDatos(CambiarDatosRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $conversacion->update($request->validated());

        BandejaCambio::dispatch($conversacion->id, 'datos', $request->user()?->id);

        return back();
    }

    /**
     * Leída deja el contador en cero; no leída deja al menos uno. Sin leer se vuelve a la lista: si se quedara en la
     * conversación, abrirla la marcaría leída otra vez.
     */
    /** Archivar la saca de la bandeja sin cambiarle el estado; vuelve sola cuando el cliente escribe. */
    public function archivar(Request $request, Conversacion $conversacion): RedirectResponse
    {
        $archivada = $request->validate(['archivada' => ['required', 'boolean']])['archivada'];
        $conversacion->update(['archivada_at' => $archivada ? ($conversacion->archivada_at ?? now()) : null]);

        BandejaCambio::dispatch($conversacion->id, 'datos', $request->user()?->id);

        return back();
    }

    public function marcarLeida(MarcarLeidaRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $leida = $request->boolean('leida');
        $conversacion->update(['no_leidos' => $leida ? 0 : max(1, $conversacion->no_leidos)]);

        BandejaCambio::dispatch($conversacion->id, 'datos', $request->user()?->id);

        return $leida ? back() : redirect($request->validated('volver') ?? route('conversaciones.index'));
    }

    /**
     * Guarda en el disco público los archivos y la nota de voz que vienen con el mensaje.
     *
     * @return list<array{tipo: string, nombre: string, mime: string, bytes: int, ruta: string, segundos?: int|null, muestras?: list<float>|null}>|null
     */
    private function guardarAdjuntos(EnviarMensajeRequest $request, Conversacion $conversacion): ?array
    {
        $carpeta = "adjuntos/{$conversacion->empresa_id}/{$conversacion->id}";
        $adjuntos = [];

        foreach ($request->file('archivos', []) as $archivo) {
            /** @var UploadedFile $archivo */
            $mime = $archivo->getMimeType() ?? 'application/octet-stream';
            $adjuntos[] = [
                'tipo' => str_starts_with($mime, 'image/') ? 'imagen' : 'archivo',
                'nombre' => $archivo->getClientOriginalName(),
                'mime' => $mime,
                'bytes' => $archivo->getSize(),
                'ruta' => (string) $archivo->store($carpeta, 'public'),
            ];
        }

        $audio = $request->file('audio');
        if ($audio instanceof UploadedFile) {
            $adjuntos[] = [
                'tipo' => 'audio',
                'nombre' => 'Nota de voz',
                'mime' => $audio->getClientMimeType(),
                'bytes' => $audio->getSize(),
                'ruta' => (string) $audio->store($carpeta, 'public'),
                'segundos' => $request->integer('segundos') ?: null,
                'muestras' => array_map('floatval', (array) $request->input('muestras', [])) ?: null,
            ];
        }

        return $adjuntos ?: null;
    }
}
