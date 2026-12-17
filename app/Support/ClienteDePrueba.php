<?php

namespace App\Support;

use App\Enums\AutorMensaje;
use App\Enums\Canal;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Http\Controllers\ProbadorController;
use App\Jobs\ContestarConAgente;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Mensaje;
use Illuminate\Support\Facades\DB;

/** Un cliente inventado que escribe a la bandeja, desde el probador o desde una simulación. */
class ClienteDePrueba
{
    /** Lo que dicen los clientes simulados al escribir por primera vez. */
    private const PRIMEROS = [
        'Hola, quiero cotizar',
        'Hola, ¿qué servicios tienen?',
        'Buenas, ¿tienen hora para mañana?',
        '¿Cuánto cuesta?',
        'Hola! ¿A qué hora abren el sábado?',
        'Necesito cambiar mi reserva del jueves',
        '¿Hacen envíos a regiones?',
        'Hola, me pasaron este número para consultar por un presupuesto',
        '¿Aceptan tarjeta de crédito?',
        'Buenas tardes, ¿dónde están ubicados?',
        'Quiero cancelar mi hora, ¿cómo lo hago?',
        'Hola, ¿todavía tienen la promoción?',
        'Me llegó el pedido incompleto',
        '¿Me pueden llamar? Es urgente',
        'Holaaa, una consulta',
    ];

    /**
     * El cliente escribe: sin conversación, crea el contacto con la persona inventada y la abre.
     *
     * @param  array{nombre?: string, telefono?: string|null}  $persona
     * @return array{0: Conversacion, 1: Mensaje}
     */
    public static function escribe(Canal $canal, ?Conversacion $conversacion, array $persona, string $cuerpo): array
    {
        $mensaje = null;
        DB::transaction(function () use (&$conversacion, &$mensaje, $canal, $persona, $cuerpo) {
            if ($conversacion === null) {
                $contacto = Contacto::create([
                    'nombre' => $persona['nombre'] ?? 'Cliente de prueba',
                    'telefono' => $canal === Canal::WhatsApp ? ($persona['telefono'] ?? null) : null,
                    'atributos' => ['origen' => ProbadorController::ORIGEN],
                ]);
                $conversacion = Conversacion::create([
                    'contacto_id' => $contacto->id,
                    'canal' => $canal,
                    'estado' => EstadoConversacion::Abierta,
                    'user_id' => Reparto::siguiente()?->id,
                ]);
            }

            $mensaje = $conversacion->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => $cuerpo, 'privado' => false]);
            $conversacion->update([
                'estado' => EstadoConversacion::Abierta,
                'resuelta_at' => null,
                'no_leidos' => $conversacion->no_leidos + 1,
                'ultimo_mensaje_at' => now(),
            ]);
        });

        /** @var Conversacion $conversacion */
        /** @var Mensaje $mensaje */
        BandejaCambio::dispatch($conversacion->id, 'mensaje');
        ContestarConAgente::siCorresponde($conversacion, $mensaje);

        return [$conversacion, $mensaje];
    }

    public static function primerMensaje(): string
    {
        return self::PRIMEROS[array_rand(self::PRIMEROS)];
    }
}
