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
use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use App\Notifications\ConversacionAsignada;
use App\Notifications\MencionEnNota;
use Illuminate\Http\RedirectResponse;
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
            'privado' => $privado,
        ]);

        if (! $privado) {
            $conversacion->update(['ultimo_mensaje_at' => now()]);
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
    public function marcarLeida(MarcarLeidaRequest $request, Conversacion $conversacion): RedirectResponse
    {
        $leida = $request->boolean('leida');
        $conversacion->update(['no_leidos' => $leida ? 0 : max(1, $conversacion->no_leidos)]);

        BandejaCambio::dispatch($conversacion->id, 'datos', $request->user()?->id);

        return $leida ? back() : redirect($request->validated('volver') ?? route('conversaciones.index'));
    }
}
