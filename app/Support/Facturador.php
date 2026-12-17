<?php

namespace App\Support;

use App\Models\Bitacora;
use App\Models\Empresa;
use App\Models\Factura;
use App\Models\Pago;
use App\Models\Suscripcion;
use App\Notifications\FacturaEmitida;
use App\Notifications\FacturaRecordatorio;
use App\Rules\Rut;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use LogicException;

/**
 * Las facturas de cobro de los planes. Se generan solas: cada período de un plan cobrado a mano (transferencia) sale
 * una factura por pagar con su vencimiento, y cada cobro aprobado de Mercado Pago deja la suya ya pagada. El super
 * admin también puede emitir una suelta. Numera, guarda los datos del cliente, arma el PDF y lo manda por correo.
 */
class Facturador
{
    /** La factura de un cobro aprobado, ya pagada. Si ya existe, devuelve la misma (los avisos de MP llegan repetidos). */
    public static function porPago(Pago $pago): ?Factura
    {
        // Lo cobrado por Polar lo factura Polar (es merchant of record).
        if ($pago->estado !== 'approved' || $pago->proveedor === 'polar') {
            return null;
        }
        $existente = Factura::query()->withoutGlobalScopes()->where('pago_id', $pago->id)->first();
        if ($existente) {
            return $existente;
        }

        $suscripcion = $pago->suscripcion()->withoutGlobalScopes()->first();
        $empresa = Empresa::query()->findOrFail($pago->empresa_id);
        $concepto = $suscripcion ? self::concepto($suscripcion, $pago->pagado_at ?? now()) : 'Plan de '.config('app.name');

        return self::emitir($empresa, $concepto, $pago->monto, pago: $pago);
    }

    /** «Plan Negocio de Orbe CRM · diciembre 2026 (mensual, 3 usuarios)». */
    public static function concepto(Suscripcion $s, Carbon $desde): string
    {
        $plan = Plan::datos($s->plan)['nombre'];
        $periodo = $s->periodo === 'anual'
            ? $desde->locale('es')->isoFormat('MMM YYYY').' a '.$desde->copy()->addYear()->subDay()->locale('es')->isoFormat('MMM YYYY')
            : $desde->locale('es')->isoFormat('MMMM YYYY');
        $personas = $s->usuarios === 1 ? '1 usuario' : "{$s->usuarios} usuarios";

        return "Plan {$plan} de ".config('app.name')." · {$periodo} ({$s->periodo}, {$personas})";
    }

    /**
     * Emite las facturas de los planes cobrados a mano que ya llegaron a su fecha. Corre todos los días.
     *
     * @return int cuántas emitió
     */
    public static function cobrarPlanes(): int
    {
        $ids = Suscripcion::query()->withoutGlobalScopes()->vigentes()
            ->where('estado', 'manual')->where('monto', '>', 0)
            ->whereNotNull('proximo_cobro_at')->where('proximo_cobro_at', '<=', now())
            ->whereHas('empresa', fn ($q) => $q->where('estado', 'activa'))
            ->pluck('id');

        return $ids->sum(fn (int $id) => self::cobrar($id) ? 1 : 0);
    }

    /** La factura del período que toca de una suscripción cobrada a mano, y corre la fecha al período siguiente. */
    public static function cobrar(int $suscripcionId): ?Factura
    {
        $factura = DB::transaction(function () use ($suscripcionId) {
            $s = Suscripcion::query()->withoutGlobalScopes()->lockForUpdate()->find($suscripcionId);
            // Otra corrida ya la cobró, o cambió de plan entremedio.
            if (! $s || $s->estado !== 'manual' || $s->monto <= 0 || ! $s->proximo_cobro_at || $s->proximo_cobro_at->isFuture()) {
                return null;
            }
            $desde = $s->proximo_cobro_at->copy();
            $s->forceFill(['proximo_cobro_at' => $s->periodo === 'anual' ? $desde->copy()->addYearNoOverflow() : $desde->copy()->addMonthNoOverflow()])->save();
            $empresa = Empresa::query()->findOrFail($s->empresa_id);

            return self::crear($empresa, self::concepto($s, $desde), $s->monto);
        });

        if ($factura) {
            self::enviar($factura);
        }

        return $factura;
    }

    /** Emite una factura por un monto con IVA incluido y la manda al correo de facturación del cliente. */
    public static function emitir(Empresa $empresa, string $concepto, int $total, ?Carbon $vence = null, ?Pago $pago = null): Factura
    {
        $factura = DB::transaction(fn () => self::crear($empresa, $concepto, $total, $vence, $pago));
        self::enviar($factura);

        return $factura;
    }

    /** Con un pago nace pagada; sin él, por pagar hasta `$vence` (por defecto, los días de `facturacion.dias_para_pagar`). */
    private static function crear(Empresa $empresa, string $concepto, int $total, ?Carbon $vence = null, ?Pago $pago = null): Factura
    {
        throw_if($total <= 0, LogicException::class, 'Una factura necesita un monto mayor a cero.');

        $neto = (int) round($total / (1 + (float) config('facturacion.iva')));
        // El correlativo es de todas las empresas: se bloquea para que dos facturas a la vez no tomen el mismo.
        $ultimo = (int) Factura::query()->withoutGlobalScopes()->lockForUpdate()->max('numero');

        return app(EmpresaActual::class)->en($empresa, fn () => Factura::query()->create([
            'empresa_id' => $empresa->id,
            'pago_id' => $pago?->id,
            'numero' => $ultimo + 1,
            'concepto' => $concepto,
            'neto' => $neto,
            'iva' => $total - $neto,
            'total' => $total,
            'receptor' => self::receptor($empresa),
            'estado' => $pago ? 'pagada' : 'pendiente',
            'emitida_at' => now(),
            'vence_at' => $pago ? null : ($vence ?? now()->addDays((int) config('facturacion.dias_para_pagar')))->endOfDay(),
            'pagada_at' => $pago ? ($pago->pagado_at ?? now()) : null,
            'forma_pago' => $pago ? 'Mercado Pago' : null,
        ]));
    }

    /** La marca pagada y, si la empresa estaba suspendida por no pagar y ya no debe nada atrasado, la reactiva. */
    public static function marcarPagada(Factura $factura, string $forma): void
    {
        throw_if($factura->estado !== 'pendiente', LogicException::class, 'Sólo se marca pagada una factura por pagar.');
        $factura->update(['estado' => 'pagada', 'pagada_at' => now(), 'forma_pago' => $forma]);

        $empresa = Empresa::query()->find($factura->empresa_id);
        if ($empresa && $empresa->estado === 'suspendida' && $empresa->motivo_suspension === 'mora' && ! self::morosa($empresa->id)) {
            $empresa->update(['estado' => 'activa', 'motivo_suspension' => null]);
            Bitacora::anotar('sistema.reactivar', "Se reactivó {$empresa->nombre}: pagó lo atrasado", ['factura' => $factura->numero], $empresa);
        }
    }

    /** ¿Tiene alguna factura vencida hace más de los días de gracia? */
    public static function morosa(int $empresaId): bool
    {
        $dias = max(0, (int) config('facturacion.suspender_tras_dias'));

        return Factura::query()->withoutGlobalScopes()->where('empresa_id', $empresaId)->where('estado', 'pendiente')
            ->where('vence_at', '<', now()->subDays($dias))->exists();
    }

    /**
     * Manda los recordatorios del día: uno antes de vencer y, ya vencida, uno cada tantos días hasta un máximo.
     *
     * @return int cuántos mandó
     */
    public static function recordar(): int
    {
        $antes = (int) config('facturacion.recordar_dias_antes');
        $cada = max(1, (int) config('facturacion.recordar_cada'));
        $maximo = (int) config('facturacion.recordar_maximo');

        $facturas = Factura::query()->withoutGlobalScopes()->where('estado', 'pendiente')->whereNotNull('vence_at')
            ->where('recordatorios', '<', $maximo)
            ->whereHas('empresa', fn ($q) => $q->where('estado', 'activa'))
            ->where(fn ($q) => $q
                // Por vencer: el primer aviso, una sola vez.
                ->where(fn ($q) => $q->where('vence_at', '>=', now())->where('vence_at', '<=', now()->addDays($antes)->endOfDay())->whereNull('recordada_at'))
                // Vencida: si nunca se recordó desde que venció, o hace `$cada` días.
                ->orWhere(fn ($q) => $q->where('vence_at', '<', now())->where(fn ($q) => $q
                    ->whereNull('recordada_at')->orWhereColumn('recordada_at', '<', 'vence_at')->orWhere('recordada_at', '<=', now()->subDays($cada)))))
            ->get();

        return $facturas->sum(function (Factura $f) {
            $correo = $f->receptor['correo'] ?? null;
            if (! $correo) {
                return 0;
            }
            Notification::route('mail', $correo)->notify(new FacturaRecordatorio($f));
            $f->forceFill(['recordatorios' => $f->recordatorios + 1, 'recordada_at' => now()])->save();

            return 1;
        });
    }

    /**
     * Suspende las empresas con una factura vencida hace más de `facturacion.suspender_tras_dias` (si es 0, ninguna).
     *
     * @return int cuántas suspendió
     */
    public static function suspenderMorosas(): int
    {
        if ((int) config('facturacion.suspender_tras_dias') <= 0) {
            return 0;
        }

        return Empresa::query()->where('estado', 'activa')->get()
            ->filter(fn (Empresa $e) => self::morosa($e->id))
            ->each(function (Empresa $e) {
                $e->update(['estado' => 'suspendida', 'motivo_suspension' => 'mora']);
                Bitacora::anotar('sistema.suspender', "Se suspendió {$e->nombre} por facturas vencidas", [], $e);
            })
            ->count();
    }

    /**
     * Lo que debe una empresa, para el aviso dentro de la app: las por pagar que vencen pronto o ya vencieron.
     *
     * @return array{cantidad: int, total: int, vencidas: int, vence: string|null, suspendeEn: int|null}|null
     */
    public static function deuda(int $empresaId): ?array
    {
        $facturas = Factura::query()->withoutGlobalScopes()->where('empresa_id', $empresaId)->where('estado', 'pendiente')
            ->where('vence_at', '<=', now()->addDays((int) config('facturacion.recordar_dias_antes'))->endOfDay())
            ->orderBy('vence_at')->get(['total', 'vence_at']);
        if ($facturas->isEmpty()) {
            return null;
        }

        return [
            'cantidad' => $facturas->count(),
            'total' => (int) $facturas->sum('total'),
            'vencidas' => $facturas->filter(fn (Factura $f) => $f->vence_at->isPast())->count(),
            'vence' => $facturas->first()?->vence_at?->toIso8601String(),
            'suspendeEn' => (int) config('facturacion.suspender_tras_dias') ?: null,
        ];
    }

    /** Los datos del cliente al momento de emitir. Sin razón social, va el nombre de la empresa. */
    public static function receptor(Empresa $empresa): array
    {
        return [
            'razon_social' => $empresa->razon_social ?: $empresa->nombre,
            'rut' => Rut::formatear($empresa->rut),
            'giro' => $empresa->giro,
            'direccion' => $empresa->direccion,
            'comuna' => $empresa->comuna,
            'correo' => self::correo($empresa),
        ];
    }

    /** A quién se manda: el correo de facturación, o el primer administrador del equipo. */
    public static function correo(Empresa $empresa): ?string
    {
        return $empresa->correo_facturacion ?: self::correoDelAdmin($empresa);
    }

    public static function correoDelAdmin(Empresa $empresa): ?string
    {
        return $empresa->usuarios()->whereHas('roles', fn ($q) => $q->where('name', 'admin'))->where('super_admin', false)->orderBy('id')->value('email');
    }

    public static function enviar(Factura $factura): bool
    {
        $correo = $factura->receptor['correo'] ?? null;
        if (! $correo || $factura->estado === 'anulada') {
            return false;
        }
        Notification::route('mail', $correo)->notify(new FacturaEmitida($factura));
        $factura->forceFill(['enviada_at' => now()])->save();

        return true;
    }

    public static function anular(Factura $factura, string $motivo): void
    {
        $factura->update(['estado' => 'anulada', 'motivo_anulacion' => $motivo, 'anulada_at' => now()]);
    }

    /** El PDF, con dompdf. */
    public static function pdf(Factura $factura): \Barryvdh\DomPDF\PDF
    {
        return Pdf::loadView('facturas.pdf', [
            'factura' => $factura,
            'emisor' => config('facturacion.emisor'),
            'tasa' => (int) round((float) config('facturacion.iva') * 100),
            'datosPago' => config('facturacion.datos_pago'),
        ])->setPaper('letter');
    }
}
