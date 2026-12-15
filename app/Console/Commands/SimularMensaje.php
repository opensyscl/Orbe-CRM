<?php

namespace App\Console\Commands;

use App\Enums\AutorMensaje;
use App\Enums\EstadoConversacion;
use App\Events\BandejaCambio;
use App\Models\Conversacion;
use Illuminate\Console\Command;

/** Mientras no hay canales conectados: un contacto escribe y la bandeja se entera por Reverb. */
class SimularMensaje extends Command
{
    protected $signature = 'bandeja:simular {conversacion? : El id; si no, una al azar} {--texto= : Lo que escribe el contacto}';

    protected $description = 'Simula un mensaje entrante de un contacto';

    private const TEXTOS = [
        '¿Me confirmas el valor por persona?',
        'Hola, ¿siguen disponibles para el sábado?',
        'Perfecto, quedo atento a la propuesta.',
        '¿Tienen opciones vegetarianas?',
        'Gracias por la info, lo reviso con mi equipo.',
    ];

    public function handle(): int
    {
        $id = $this->argument('conversacion');
        $conversacion = $id !== null ? Conversacion::find($id) : Conversacion::query()->inRandomOrder()->first();

        if (! $conversacion instanceof Conversacion) {
            $this->error('No encontré la conversación.');

            return self::FAILURE;
        }

        $texto = $this->option('texto');
        $conversacion->mensajes()->create([
            'autor' => AutorMensaje::Contacto,
            'cuerpo' => is_string($texto) && $texto !== '' ? $texto : self::TEXTOS[array_rand(self::TEXTOS)],
            'privado' => false,
        ]);
        $conversacion->update([
            'estado' => EstadoConversacion::Abierta,
            'resuelta_at' => null,
            'no_leidos' => $conversacion->no_leidos + 1,
            'ultimo_mensaje_at' => now(),
        ]);

        BandejaCambio::dispatch($conversacion->id, 'mensaje');

        $this->info("Mensaje nuevo en la conversación {$conversacion->id} ({$conversacion->contacto->nombre}).");

        return self::SUCCESS;
    }
}
