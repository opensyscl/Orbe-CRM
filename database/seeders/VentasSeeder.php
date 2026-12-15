<?php

namespace Database\Seeders;

use App\Models\Contacto;
use App\Models\Etapa;
use App\Models\Negocio;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Negocios de ejemplo repartidos en el embudo, con los contactos de la bandeja. */
class VentasSeeder extends Seeder
{
    /** [contacto, título, monto, etapa, días desde que se creó, días desde que se cerró] */
    private const NEGOCIOS = [
        ['Diego Rojas', 'Cóctel aniversario 20 personas', 480000, 'Calificado', 2, null],
        ['Javiera Muñoz', 'Matrimonio 120 invitados', 6200000, 'Cotizado', 6, null],
        ['Matías González', 'Degustación de vinos para clientes', 950000, 'Nuevo', 1, null],
        ['Fernanda Soto', 'Cumpleaños 40, menú de tres tiempos', 720000, 'Calificado', 4, null],
        ['Ignacio Pérez', 'Graduación facultad de Ingeniería', 3400000, 'Cotizado', 9, null],
        ['Catalina Reyes', 'Bautizo, almuerzo familiar', 540000, 'Nuevo', 0, null],
        ['Rodrigo Fuentealba', 'Cena de directorio', 1100000, 'Ganado', 15, 3],
        ['Valentina Araya', 'Matrimonio civil 60 personas', 2900000, 'Ganado', 20, 8],
        ['Sebastián Morales', 'Coffee break trimestral', 380000, 'Calificado', 3, null],
        ['Antonia Vergara', 'Cumpleaños infantil', 260000, 'Perdido', 12, 5],
        ['Tomás Herrera', 'After office fiestas patrias', 1350000, 'Cotizado', 7, null],
        ['Paula Castillo', 'Once para 30 personas', 330000, 'Nuevo', 1, null],
    ];

    public function run(): void
    {
        if (Negocio::query()->exists()) {
            return;
        }

        $etapas = Etapa::query()->get()->keyBy('nombre');
        $equipo = User::query()->orderBy('id')->pluck('id')->all();
        $posiciones = [];

        foreach (self::NEGOCIOS as $i => [$nombre, $titulo, $monto, $etapa, $creado, $cerrado]) {
            $contacto = Contacto::query()->where('nombre', $nombre)->first() ?? Contacto::create(['nombre' => $nombre]);
            $etapaId = $etapas[$etapa]->id;
            $negocio = Negocio::forceCreate([
                'contacto_id' => $contacto->id,
                'conversacion_id' => $contacto->conversaciones()->value('id'),
                'etapa_id' => $etapaId,
                'user_id' => $equipo[$i % max(count($equipo), 1)] ?? null,
                'titulo' => $titulo,
                'monto' => $monto,
                'posicion' => $posiciones[$etapaId] = ($posiciones[$etapaId] ?? -1) + 1,
                'motivo_perdida' => $etapa === 'Perdido' ? 'Eligió otra banquetería por precio' : null,
                'cerrado_at' => $cerrado === null ? null : now()->subDays($cerrado),
                'created_at' => now()->subDays($creado),
                'updated_at' => now()->subDays($cerrado ?? $creado),
            ]);
            $negocio->movimientos()->forceCreate(['de_etapa_id' => null, 'a_etapa_id' => $etapas['Nuevo']->id, 'created_at' => now()->subDays($creado)]);
            if ($etapa !== 'Nuevo') {
                $negocio->movimientos()->forceCreate(['de_etapa_id' => $etapas['Nuevo']->id, 'a_etapa_id' => $etapaId, 'created_at' => now()->subDays($cerrado ?? max($creado - 1, 0))]);
            }
        }
    }
}
