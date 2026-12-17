<?php

namespace Database\Seeders;

use App\Enums\TipoActividad;
use App\Models\Actividad;
use App\Models\CategoriaServicio;
use App\Models\Contacto;
use App\Models\GrupoProfesional;
use App\Models\Local;
use App\Models\Profesional;
use App\Models\Recurso;
use App\Models\Servicio;
use App\Models\User;
use App\Support\Agendador;
use App\Support\Reservas;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Un centro de estética con peluquería, manos y pies, masajes, kinesiología y yoga: profesionales con su horario,
 * recursos, servicios de cada tipo (normal, sesiones, clase y paquete) y una semana de citas que pasan por el Agendador.
 * Corre dentro de la empresa actual y no hace nada si ya hay servicios.
 */
class ReservasSeeder extends Seeder
{
    public function run(): void
    {
        if (Servicio::query()->exists()) {
            return;
        }
        Reservas::activar(true, User::query()->orderBy('id')->first());
        $local = Local::query()->orderBy('id')->firstOrFail();
        $local->update(['horario' => $this->semana('09:00', '20:00', hastaDia: 6), 'direccion' => $local->direccion ?: 'Av. Providencia 1234, Providencia']);

        $pelu = GrupoProfesional::create(['local_id' => $local->id, 'nombre' => 'Peluquería']);
        $estetica = GrupoProfesional::create(['local_id' => $local->id, 'nombre' => 'Estética y bienestar']);

        // Quienes ya tienen cuenta en el CRM quedan ligados a su usuario; los demás no tienen cuenta.
        $usuarios = User::query()->orderBy('id')->get();
        $equipo = Profesional::query()->orderBy('id')->get();
        $existente = $equipo->first();
        $existente?->update(['cargo' => 'Estilista', 'grupo_id' => $pelu->id, 'horario' => $this->semana('10:00', '19:00', hastaDia: 6)]);
        $nuevos = [
            ['Camila Fuentes', 'Colorista', $pelu, '09:00', '18:00', 5, 3],
            ['Valentina Rojas', 'Manicurista', $estetica, '10:00', '19:00', 6, 5],
            ['Matías Pérez', 'Masoterapeuta', $estetica, '12:00', '20:00', 5, 8],
            ['Fernanda Díaz', 'Kinesióloga', $estetica, '09:00', '14:00', 5, 11],
            ['Ignacio Soto', 'Profesor de yoga', $estetica, '09:00', '20:00', 6, 2],
        ];
        $p = [];
        foreach ($nuevos as $i => [$nombre, $cargo, $grupo, $desde, $hasta, $hastaDia, $dibujo]) {
            $user = $usuarios->firstWhere('name', $nombre);
            $p[$nombre] = Profesional::query()->firstWhere('nombre', $nombre) ?? Profesional::create([
                'user_id' => $user?->id, 'nombre' => $nombre, 'cargo' => $cargo, 'grupo_id' => $grupo->id, 'local_id' => $local->id,
                'correo' => Str::slug($nombre, '.').'@fynup.cl', 'dibujo' => $user ? null : $dibujo, 'activo' => true, 'en_linea' => true,
                'horario' => $this->semana($desde, $hasta, $hastaDia), 'orden' => $i + 1,
            ]);
        }
        $estilistas = array_values(array_filter([$existente, $p['Camila Fuentes']]));

        $sillon = Recurso::create(['local_id' => $local->id, 'nombre' => 'Sillón de pedicure', 'cantidad' => 1]);
        $camilla = Recurso::create(['local_id' => $local->id, 'nombre' => 'Camilla', 'cantidad' => 2]);
        $sala = Recurso::create(['local_id' => $local->id, 'nombre' => 'Sala de yoga', 'cantidad' => 1]);

        $cat = fn (string $nombre, int $orden) => CategoriaServicio::create(['nombre' => $nombre, 'orden' => $orden]);
        $peluqueria = $cat('Peluquería', 1);
        $manos = $cat('Manos y pies', 2);
        $masajes = $cat('Masajes', 3);
        $kine = $cat('Kinesiología', 4);
        $clases = $cat('Clases', 5);
        $paquetes = $cat('Paquetes', 6);

        $crear = function (CategoriaServicio $c, array $datos, array $quienes, array $recursos = []) {
            $s = Servicio::create(['categoria_id' => $c->id, 'comision_tipo' => '%', 'activo' => true, 'en_linea' => true, ...$datos]);
            $s->profesionales()->attach(collect($quienes)->pluck('id')->all());
            $s->recursos()->attach(collect($recursos)->pluck('id')->all());

            return $s;
        };
        $corte = $crear($peluqueria, ['nombre' => 'Corte de pelo', 'precio' => 15000, 'duracion' => 45, 'descanso' => 15,
            'descripcion' => 'Lavado, corte y peinado.', 'orden' => 1], $estilistas);
        $color = $crear($peluqueria, ['nombre' => 'Color completo', 'precio' => 35000, 'duracion' => 90, 'descanso' => 15,
            'descripcion' => 'Tinte de raíz a puntas con matizado.', 'orden' => 2], [$p['Camila Fuentes']]);
        $brushing = $crear($peluqueria, ['nombre' => 'Brushing', 'precio' => 12000, 'duracion' => 30, 'orden' => 3,
            // Solo en la mañana, cuando hay menos cortes.
            'restriccion' => 'rango', 'restriccion_datos' => ['semana' => $this->semana('09:00', '13:00', hastaDia: 6)]], $estilistas);
        $manicure = $crear($manos, ['nombre' => 'Manicure', 'precio' => 14000, 'duracion' => 45, 'orden' => 1], [$p['Valentina Rojas']]);
        $pedicure = $crear($manos, ['nombre' => 'Pedicure', 'precio' => 18000, 'duracion' => 60, 'orden' => 2], [$p['Valentina Rojas'], $p['Matías Pérez']], [$sillon]);
        $masaje = $crear($masajes, ['nombre' => 'Masaje relajante', 'precio' => 30000, 'duracion' => 60, 'descanso' => 10, 'orden' => 1,
            'descripcion' => 'Masaje de cuerpo completo con aceites tibios.'], [$p['Matías Pérez']], [$camilla]);
        $crear($masajes, ['nombre' => 'Masaje descontracturante', 'precio' => 35000, 'duracion' => 60, 'descanso' => 10, 'orden' => 2,
            'restriccion' => 'horas', 'restriccion_datos' => ['horas' => ['12:00', '15:00', '18:00'], 'dias' => [1, 2, 3, 4, 5]]], [$p['Matías Pérez']], [$camilla]);
        $kinesio = $crear($kine, ['nombre' => 'Kinesiología (pack 5 sesiones)', 'tipo' => 'sesiones', 'sesiones' => 5, 'precio' => 120000,
            'duracion' => 45, 'orden' => 1, 'descripcion' => 'Evaluación y tratamiento. El pack se paga en la primera sesión.'], [$p['Fernanda Díaz']], [$camilla]);
        $yoga = $crear($clases, ['nombre' => 'Yoga', 'tipo' => 'clase', 'capacidad' => 8, 'precio' => 8000, 'duracion' => 60, 'orden' => 1,
            'horario_clase' => collect([1, 3, 5])->flatMap(fn (int $d) => [
                ['dia' => $d, 'hora' => '09:00', 'profesional_id' => $p['Ignacio Soto']->id],
                ['dia' => $d, 'hora' => '19:00', 'profesional_id' => $p['Ignacio Soto']->id],
            ])->push(['dia' => 6, 'hora' => '10:00', 'profesional_id' => $p['Ignacio Soto']->id])->values()->all()], [$p['Ignacio Soto']], [$sala]);

        $paquete = fn (array $datos, array $partes) => tap(
            Servicio::create(['categoria_id' => $paquetes->id, 'tipo' => 'paquete', 'comision_tipo' => '%', 'activo' => true, 'en_linea' => true, ...$datos]),
            fn (Servicio $s) => $s->incluidos()->attach(collect($partes)->mapWithKeys(fn ($x, $i) => [$x[0]->id => ['precio' => $x[1], 'orden' => $i + 1]])->all()),
        );
        $corteColor = $paquete(['nombre' => 'Corte y color', 'paquete_modo' => 'secuencial', 'precio' => 45000, 'duracion' => 135, 'orden' => 1],
            [[$color, 32000], [$corte, 13000]]);
        $manosPies = $paquete(['nombre' => 'Manos y pies', 'paquete_modo' => 'paralelo', 'precio' => 28000, 'duracion' => 60, 'orden' => 2],
            [[$manicure, 12000], [$pedicure, 16000]]);

        $this->citas([$corte, $corte, $color, $brushing, $manicure, $pedicure, $masaje, $kinesio, $yoga, $yoga, $yoga, $corteColor, $manosPies]);
    }

    /** Una semana de citas, desde ayer, en horas que el Agendador deja. */
    private function citas(array $servicios): void
    {
        $clientes = Contacto::query()->inRandomOrder()->limit(25)->get();
        if ($clientes->isEmpty()) {
            return;
        }
        mt_srand(17);
        $n = 0;
        for ($d = -1; $d <= 6; $d++) {
            $fecha = now()->addDays($d)->format('Y-m-d');
            foreach (range(1, 9) as $i) {
                $s = $servicios[mt_rand(0, count($servicios) - 1)]->load('recursos');
                $agendador = new Agendador($fecha);
                // Las de ayer y hoy se arman como si el Agendador no supiera la hora: ya pasaron, pero quedaron agendadas.
                $libres = $d < 1 ? $this->sinReloj(fn () => $agendador->libres($s)) : $agendador->libres($s);
                if (! $libres) {
                    continue;
                }
                $hora = $libres[mt_rand(0, count($libres) - 1)]['hora'];
                $plan = $d < 1 ? $this->sinReloj(fn () => $agendador->plan($s, null, $hora)) : $agendador->plan($s, null, $hora);
                if (! $plan) {
                    continue;
                }
                $cliente = $clientes[$n++ % $clientes->count()];
                $grupo = count($plan) > 1 ? (string) Str::uuid() : null;
                $estado = match (true) {
                    $d < 0 => mt_rand(1, 6) === 1 ? 'no_vino' : 'confirmada',
                    $d === 0 => mt_rand(0, 1) ? 'confirmada' : 'reservada',
                    default => mt_rand(1, 8) === 1 ? 'cancelada' : (mt_rand(0, 2) ? 'reservada' : 'confirmada'),
                };
                foreach ($plan as $parte) {
                    $sub = $parte['servicio'];
                    $sesion = null;
                    if ($sub->tipo === 'sesiones' && $sub->sesiones) {
                        $previas = Actividad::query()->where('servicio_id', $sub->id)->where('contacto_id', $cliente->id)->count();
                        $sesion = $previas % $sub->sesiones + 1;
                    }
                    Actividad::create([
                        'titulo' => "{$sub->nombre} · {$cliente->nombre}", 'tipo' => TipoActividad::Cita,
                        'vence_at' => $parte['inicio'], 'termina_at' => $parte['fin'], 'user_id' => $parte['profesional']->user_id,
                        'contacto_id' => $cliente->id, 'servicio_id' => $sub->id, 'profesional_id' => $parte['profesional']->id,
                        'local_id' => $parte['profesional']->local_id, 'paquete_id' => $s->tipo === 'paquete' ? $s->id : null, 'grupo' => $grupo,
                        'precio' => $sesion > 1 ? 0 : $parte['precio'], 'sesion' => $sesion, 'estado' => $estado,
                    ]);
                }
            }
        }
    }

    /** Corre como si fuera el comienzo de ayer, para poder sembrar horas que ya pasaron. */
    private function sinReloj(callable $hacer): mixed
    {
        Carbon::setTestNow(now()->subDays(2)->startOfDay());
        try {
            return $hacer();
        } finally {
            Carbon::setTestNow();
        }
    }

    /** @return list<array{dia: int, activo: bool, desde: string, hasta: string}> */
    private function semana(string $desde, string $hasta, int $hastaDia = 5): array
    {
        return array_map(fn (int $d) => ['dia' => $d, 'activo' => $d <= $hastaDia, 'desde' => $desde, 'hasta' => $hasta], range(1, 7));
    }
}
