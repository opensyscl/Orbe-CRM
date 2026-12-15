<?php

namespace Database\Seeders;

use App\Enums\Rol;
use App\Models\Empresa;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Models\User;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use App\Support\Plan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

/**
 * Clientes de ejemplo con seis meses de facturas: unos pagan por transferencia (con facturas pagadas, por pagar y
 * vencidas), otros con Mercado Pago, uno suspendido por no pagar. Se puede correr de nuevo: salta los que ya están.
 */
class FacturasSeeder extends Seeder
{
    /** nombre, razón social, rut sin dv, giro, comuna, plan, cómo paga, monto, meses atrás, cuánto atrasa */
    private const CLIENTES = [
        ['Ferretería Sur', 'Ferretería Sur SpA', 76123456, 'Venta de artículos de ferretería', 'Concepción', 'empresa', 'transferencia', 150000, 6, 'al_dia'],
        ['Clínica Dental Sonríe', 'Sonríe Servicios Odontológicos Ltda.', 77452189, 'Servicios odontológicos', 'Providencia', 'negocio', 'transferencia', 59970, 5, 'debe_uno'],
        ['Inmobiliaria Los Andes', 'Inmobiliaria Los Andes SpA', 76987321, 'Corretaje de propiedades', 'Las Condes', 'empresa', 'transferencia', 238000, 4, 'debe_dos'],
        ['Panadería La Espiga', 'Panificadora La Espiga Ltda.', 78234567, 'Elaboración de pan', 'Ñuñoa', 'pyme', 'mercadopago', 19980, 6, 'al_dia'],
        ['Taller Mecánico Ruta 5', 'Servicios Automotrices Ruta 5 SpA', 76555012, 'Reparación de vehículos', 'Rancagua', 'negocio', 'mercadopago', 39980, 3, 'al_dia'],
        ['Escuela de Surf Pichilemu', 'Surf Pichilemu EIRL', 76321098, 'Clases deportivas', 'Pichilemu', 'pyme', 'transferencia', 9990, 5, 'suspendida'],
    ];

    public function run(): void
    {
        // Los correos son de mentira: que no se encolen decenas de PDFs.
        Notification::fake();
        $hoy = now();

        foreach (self::CLIENTES as [$nombre, $razon, $rut, $giro, $comuna, $plan, $paga, $monto, $meses, $situacion]) {
            if (Empresa::query()->where('nombre', $nombre)->exists()) {
                continue;
            }
            $desde = $hoy->copy()->subMonthsNoOverflow($meses)->startOfDay()->addHours(9);
            Carbon::setTestNow($desde);

            $empresa = Empresa::query()->create([
                'nombre' => $nombre,
                'estado' => 'activa',
                'razon_social' => $razon,
                'rut' => $rut.'-'.self::dv($rut),
                'giro' => $giro,
                'direccion' => fake('es_ES')->streetAddress(),
                'comuna' => $comuna,
                'correo_facturacion' => 'pagos@'.str($nombre)->slug().'.cl',
            ]);

            app(EmpresaActual::class)->en($empresa, function () use ($empresa, $nombre) {
                $admin = User::factory()->create(['name' => fake('es_ES')->name(), 'email' => 'admin@'.str($nombre)->slug().'.cl']);
                $admin->assignRole(Rol::Admin->value);
                User::factory(rand(1, 4))->create()->each(fn (User $u) => $u->assignRole(Rol::Agente->value));
                $admin->forceFill(['ultimo_acceso_at' => now()])->save();

                return $empresa;
            });

            $paga === 'transferencia'
                ? $this->porTransferencia($empresa, $plan, $monto, $situacion, $hoy)
                : $this->conMercadoPago($empresa, $plan, $monto, $meses);

            if ($situacion === 'suspendida') {
                Carbon::setTestNow($hoy);
                $empresa->update(['estado' => 'suspendida', 'notas' => 'Suspendida por facturas impagas. Reactivar cuando pague.']);
            }
        }

        // Una suelta anulada, para que se vea ese estado.
        Carbon::setTestNow($hoy->copy()->subDays(20));
        $ferreteria = Empresa::query()->where('nombre', 'Ferretería Sur')->first();
        if ($ferreteria && ! Factura::query()->withoutGlobalScopes()->where('estado', 'anulada')->exists()) {
            $suelta = Facturador::emitir($ferreteria, 'Migración de contactos desde planilla', 89000);
            Facturador::anular($suelta, 'Se cobró dentro del plan');
            Facturador::emitir($ferreteria, 'Capacitación al equipo (2 horas)', 120000, now()->addDays(15));
        }

        Carbon::setTestNow();
    }

    /** Plan por transferencia: una factura por mes, como las genera la tarea diaria, pagadas según cuánto atrasa. */
    private function porTransferencia(Empresa $empresa, string $plan, int $monto, string $situacion, Carbon $hoy): void
    {
        $s = app(EmpresaActual::class)->en($empresa, fn () => Plan::asignarAMano($plan, monto: $monto));
        $impagas = ['al_dia' => 0, 'debe_uno' => 1, 'debe_dos' => 2, 'suspendida' => 3][$situacion];

        $facturas = [];
        for ($dia = now()->copy(); $dia->lte($hoy); $dia->addMonthNoOverflow()) {
            Carbon::setTestNow($dia);
            if ($f = Facturador::cobrar($s->id)) {
                $facturas[] = $f;
            }
        }

        // Las más viejas se pagan unos días después; las últimas `$impagas` quedan sin pagar (por pagar o vencidas).
        foreach (array_slice($facturas, 0, max(0, count($facturas) - $impagas)) as $f) {
            $pago = $f->emitida_at->copy()->addDays(rand(1, 9));
            if ($pago->isAfter($hoy)) {
                continue;
            }
            Carbon::setTestNow($pago);
            Facturador::marcarPagada($f, rand(0, 4) ? 'Transferencia' : 'Depósito');
        }
    }

    /** Con Mercado Pago: un cobro aprobado por mes deja su factura pagada; uno rechazado de por medio. */
    private function conMercadoPago(Empresa $empresa, string $plan, int $monto, int $meses): void
    {
        $s = app(EmpresaActual::class)->en($empresa, fn () => Suscripcion::query()->create([
            'plan' => $plan, 'periodo' => 'mensual', 'estado' => 'activa', 'usuarios' => 2, 'monto' => $monto,
            'mp_preapproval_id' => 'demo-'.$empresa->id, 'proximo_cobro_at' => now()->addMonthsNoOverflow($meses + 1),
        ]));

        for ($i = 0; $i <= $meses; $i++) {
            $fecha = now()->copy()->addMonthsNoOverflow($i);
            Carbon::setTestNow($fecha);
            if ($i === 2) {
                Pago::query()->create(['empresa_id' => $empresa->id, 'suscripcion_id' => $s->id, 'mp_pago_id' => 'demo-'.$empresa->id.'-r', 'monto' => $monto, 'estado' => 'rejected']);
            }
            $pago = Pago::query()->create(['empresa_id' => $empresa->id, 'suscripcion_id' => $s->id, 'mp_pago_id' => 'demo-'.$empresa->id.'-'.$i, 'monto' => $monto, 'estado' => 'approved', 'pagado_at' => $fecha]);
            Facturador::porPago($pago);
        }
    }

    private static function dv(int $rut): string
    {
        $suma = 0;
        $factor = 2;
        foreach (array_reverse(str_split((string) $rut)) as $d) {
            $suma += (int) $d * $factor;
            $factor = $factor === 7 ? 2 : $factor + 1;
        }
        $dv = 11 - ($suma % 11);

        return match ($dv) {
            11 => '0',
            10 => 'K',
            default => (string) $dv,
        };
    }
}
