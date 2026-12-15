<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Canal;
use App\Enums\Rol;
use App\Http\Controllers\Controller;
use App\Models\Conversacion;
use App\Models\User;
use App\Support\EmpresaActual;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

// Ajustes > Canales: por dónde te escriben los clientes. El chat en vivo ya funciona; el resto
// se muestra con lo que hace falta para conectarlo, sin formularios que no lleven a nada.
class CanalesController extends Controller
{
    /** Los canales en el orden del menú. Los que tienen par en App\Enums\Canal ya reciben conversaciones. */
    public const SLUGS = ['chat-en-vivo', 'correo', 'telefono', 'whatsapp', 'instagram', 'facebook', 'sms', 'slack', 'discord', 'telegram', 'teams'];

    /** Los que ya funcionan de punta a punta. */
    private const ACTIVOS = ['chat-en-vivo'];

    /** El canal de la bandeja que corresponde a cada uno, si existe. */
    private const EN_LA_BANDEJA = ['chat-en-vivo' => Canal::Web, 'whatsapp' => Canal::WhatsApp];

    public function index(): Response
    {
        return Inertia::render('settings/canales/index', ['canales' => $this->resumen()]);
    }

    public function show(Request $request, string $canal): Response
    {
        $datos = collect($this->resumen())->firstWhere('slug', $canal);

        return Inertia::render('settings/canales/canal', [
            'canal' => $datos,
            // El chat en vivo trae su código para pegar.
            'widget' => $canal === 'chat-en-vivo' && ($empresa = app(EmpresaActual::class)->empresa())
                ? ['script' => url('/widget.js'), 'empresa' => $empresa->nombre, 'clave' => $empresa->widget_clave]
                : null,
            // El correo trae sus direcciones, el remitente y tus avisos; y si puedes cambiar lo que es de todos.
            'correo' => $canal === 'correo' && $request->user() instanceof User ? [
                ...CorreoController::datos($request->user()),
                'puedeEditar' => $request->user()->can(Rol::PERMISO_EQUIPO),
            ] : null,
        ]);
    }

    /** @return list<array{slug: string, activo: bool, conversaciones: int}> */
    private function resumen(): array
    {
        $desde = Carbon::now()->subDays(30);
        $porCanal = Conversacion::query()
            ->where('created_at', '>=', $desde)
            ->selectRaw('canal, count(*) as total')
            ->groupBy('canal')
            ->pluck('total', 'canal');

        return array_map(fn (string $slug) => [
            'slug' => $slug,
            'activo' => in_array($slug, self::ACTIVOS, true),
            // Conversaciones de los últimos 30 días.
            'conversaciones' => isset(self::EN_LA_BANDEJA[$slug]) ? (int) ($porCanal[self::EN_LA_BANDEJA[$slug]->value] ?? 0) : 0,
        ], self::SLUGS);
    }
}
