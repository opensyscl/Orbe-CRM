<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Bitacora;
use App\Models\Empresa;
use App\Models\Factura;
use App\Support\Facturador;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Las facturas de cobro de todas las empresas: lo que está por cobrar, lo vencido y lo pagado. */
class FacturasController extends Controller
{
    public const ESTADOS = ['pendiente', 'vencida', 'pagada', 'anulada'];

    public function index(Request $request): Response
    {
        [$estado, $empresa] = self::filtros($request);
        $deEmpresa = fn () => Factura::query()->when($empresa, fn ($q) => $q->where('empresa_id', $empresa));
        $porPagar = fn () => $deEmpresa()->where('estado', 'pendiente');
        $vencidas = fn () => $porPagar()->where('vence_at', '<', now());

        $facturas = self::lista($estado, $empresa)->with('empresa:id,nombre')
            ->latest('numero')
            ->paginate(40)
            ->withQueryString()
            ->through(fn (Factura $f) => self::fila($f) + ['empresa' => $f->empresa ? ['id' => $f->empresa->id, 'nombre' => $f->empresa->nombre] : null]);

        return Inertia::render('superadmin/facturas', [
            'facturas' => $facturas,
            'totales' => [
                'porCobrar' => (int) $porPagar()->sum('total'),
                'pendientes' => $porPagar()->count(),
                'vencido' => (int) $vencidas()->sum('total'),
                'vencidas' => $vencidas()->count(),
                'cobradoMes' => (int) $deEmpresa()->where('estado', 'pagada')->where('pagada_at', '>=', now()->startOfMonth())->sum('total'),
                'emitidoMes' => (int) $deEmpresa()->where('estado', '!=', 'anulada')->where('emitida_at', '>=', now()->startOfMonth())->sum('total'),
            ],
            'filtros' => ['estado' => $estado, 'empresa' => $empresa],
            'empresas' => Empresa::query()->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }

    /** @return array{0: string, 1: int|null} el estado y la empresa por los que se filtra */
    private static function filtros(Request $request): array
    {
        return [in_array($request->query('estado'), self::ESTADOS, true) ? (string) $request->query('estado') : '', $request->integer('empresa') ?: null];
    }

    /** @return Builder<Factura> */
    private static function lista(string $estado, ?int $empresa): Builder
    {
        $q = Factura::query()->when($empresa, fn ($q) => $q->where('empresa_id', $empresa));

        return match ($estado) {
            'vencida' => $q->where('estado', 'pendiente')->where('vence_at', '<', now()),
            'pendiente' => $q->where('estado', 'pendiente')->where(fn ($q) => $q->whereNull('vence_at')->orWhere('vence_at', '>=', now())),
            '' => $q,
            default => $q->where('estado', $estado),
        };
    }

    /** Las facturas filtradas en CSV (separado por «;», que es lo que abre bien Excel en español). */
    public function exportar(Request $request): StreamedResponse
    {
        [$estado, $empresa] = self::filtros($request);
        $situaciones = ['pendiente' => 'Por pagar', 'vencida' => 'Vencida', 'pagada' => 'Pagada', 'anulada' => 'Anulada'];

        return response()->streamDownload(function () use ($estado, $empresa, $situaciones) {
            $salida = fopen('php://output', 'w');
            fwrite($salida, "\xEF\xBB\xBF");
            fputcsv($salida, ['Número', 'Empresa', 'Razón social', 'RUT', 'Concepto', 'Neto', 'IVA', 'Total', 'Estado', 'Emitida', 'Vence', 'Pagada', 'Forma de pago', 'Correo'], ';');
            self::lista($estado, $empresa)->with('empresa:id,nombre')->orderBy('numero')->lazy()->each(fn (Factura $f) => fputcsv($salida, [
                $f->folio(),
                $f->empresa?->nombre,
                $f->receptor['razon_social'],
                $f->receptor['rut'],
                $f->concepto,
                $f->neto,
                $f->iva,
                $f->total,
                $situaciones[$f->situacion()] ?? $f->estado,
                $f->emitida_at->format('Y-m-d'),
                $f->vence_at?->format('Y-m-d'),
                $f->pagada_at?->format('Y-m-d'),
                $f->forma_pago,
                $f->receptor['correo'],
            ], ';'));
            fclose($salida);
        }, 'facturas-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return array<string, mixed> */
    public static function fila(Factura $f): array
    {
        return [
            'id' => $f->id,
            'titulo' => $f->titulo(),
            'concepto' => $f->concepto,
            'receptor' => $f->receptor['razon_social'],
            'rut' => $f->receptor['rut'],
            'correo' => $f->receptor['correo'],
            'total' => $f->total,
            'estado' => $f->situacion(),
            'motivo' => $f->motivo_anulacion,
            'fecha' => $f->emitida_at->toIso8601String(),
            'vence' => $f->vence_at?->toIso8601String(),
            'pagada' => $f->pagada_at?->toIso8601String(),
            'forma' => $f->forma_pago,
            'enviada' => $f->enviada_at?->toIso8601String(),
            'recordatorios' => $f->recordatorios,
        ];
    }

    public function pdf(Factura $factura): HttpResponse
    {
        return Facturador::pdf($factura)->stream($factura->archivo());
    }

    /** Una factura suelta: un servicio aparte, un ajuste. Las del plan salen solas. */
    public function emitir(Request $request, Empresa $empresa): RedirectResponse
    {
        $datos = $request->validate([
            'concepto' => ['required', 'string', 'max:200'],
            'total' => ['required', 'integer', 'min:1', 'max:999999999'],
            'dias' => ['nullable', 'integer', 'min:0', 'max:120'],
        ]);
        $vence = isset($datos['dias']) ? now()->addDays((int) $datos['dias']) : null;
        $factura = Facturador::emitir($empresa, $datos['concepto'], (int) $datos['total'], $vence);
        Bitacora::anotar('superadmin.factura', "Emitió la {$factura->titulo()} a {$empresa->nombre}", ['total' => $factura->total], $empresa);

        return back()->with('estado', "Emitiste la {$factura->titulo()}".($factura->enviada_at ? ' y se la mandamos por correo.' : '. No tiene correo: descárgala y mándasela tú.'));
    }

    /** Llegó la transferencia (o el pago por otra vía). */
    public function pagada(Request $request, Factura $factura): RedirectResponse
    {
        abort_if($factura->estado !== 'pendiente', 422, 'Esa factura no está por pagar.');
        $datos = $request->validate(['forma' => ['required', 'string', 'max:60']]);
        Facturador::marcarPagada($factura, $datos['forma']);
        Bitacora::anotar('superadmin.pagada', "Marcó pagada la {$factura->titulo()}", ['forma' => $datos['forma']], $factura->empresa_id);

        return back()->with('estado', "La {$factura->titulo()} quedó pagada.");
    }

    public function reenviar(Factura $factura): RedirectResponse
    {
        $enviada = Facturador::enviar($factura);

        return back()->with('estado', $enviada ? "Reenviaste la {$factura->titulo()} a {$factura->receptor['correo']}." : 'No hay correo al que mandarlo.');
    }

    public function anular(Request $request, Factura $factura): RedirectResponse
    {
        abort_if($factura->estado === 'anulada', 422, 'Ya está anulada.');
        $datos = $request->validate(['motivo' => ['required', 'string', 'max:200']]);
        Facturador::anular($factura, $datos['motivo']);
        Bitacora::anotar('superadmin.anular', "Anuló la {$factura->titulo()}", ['motivo' => $datos['motivo']], $factura->empresa_id);

        return back()->with('estado', "Anulaste la {$factura->titulo()}.");
    }
}
