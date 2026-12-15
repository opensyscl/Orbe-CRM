<?php

namespace App\Console\Commands;

use App\Models\Empresa;
use App\Support\EmpresaActual;
use App\Support\Plan;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

/** Activa un plan a mano, sin pasar por Mercado Pago (Empresa, cortesías, desarrollo). */
class AsignarPlan extends Command
{
    protected $signature = 'plan:asignar {empresa : El id de la empresa} {plan : gratis, pyme, negocio o empresa} {--hasta= : Fecha de término, AAAA-MM-DD. Sin ella, no vence.}';

    protected $description = 'Activa un plan a mano en una empresa';

    public function handle(): int
    {
        $plan = (string) $this->argument('plan');
        if (! array_key_exists($plan, config('planes.planes'))) {
            $this->error('Ese plan no existe. Usa: '.implode(', ', array_keys(config('planes.planes'))).'.');

            return self::FAILURE;
        }

        $empresa = Empresa::query()->find((int) $this->argument('empresa'));
        if (! $empresa) {
            $this->error('No hay una empresa con ese id.');

            return self::FAILURE;
        }

        $hasta = $this->option('hasta');
        app(EmpresaActual::class)->en($empresa, fn () => Plan::asignarAMano($plan, $hasta ? Carbon::parse((string) $hasta) : null));

        $this->info('Plan '.Plan::datos($plan)['nombre']." activo en {$empresa->nombre}".($hasta ? " hasta el {$hasta}." : ', sin vencimiento.'));

        return self::SUCCESS;
    }
}
