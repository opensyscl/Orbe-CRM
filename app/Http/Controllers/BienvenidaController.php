<?php

namespace App\Http\Controllers;

use App\Enums\Desenlace;
use App\Enums\Rol;
use App\Models\Ajuste;
use App\Models\DireccionCorreo;
use App\Models\Etapa;
use App\Models\Fuente;
use App\Models\Negocio;
use App\Support\AgenteIa;
use App\Support\EmpresaActual;
use App\Support\LectorDeSitio;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * La bienvenida al crear la cuenta, en tres pasos: el sitio web del negocio (o lo que hace, contado a mano),
 * leerlo para el agente IA y probar al agente con una pregunta de cliente.
 * Se le muestra a quien administra el espacio hasta que la termina u omite.
 */
class BienvenidaController extends Controller
{
    public const AJUSTE = 'empresa';

    /** Las respuestas posibles del perfil (paso de preguntas): el equipo, el rubro, el tamaño y los canales. */
    public const PERFIL = [
        'equipo' => ['ventas', 'atencion', 'reservas', 'marketing', 'toda', 'otro'],
        'rubro' => ['inmobiliaria', 'turismo', 'salud', 'educacion', 'retail', 'gastronomia', 'servicios', 'otro'],
        'tamano' => ['1', '2-5', '6-20', '21-50', '50+'],
        'canales' => ['whatsapp', 'instagram', 'web', 'correo', 'facebook', 'telefono', 'otro'],
        'herramienta' => ['si', 'no'],
    ];

    public const SUGERENCIAS = ['¿Cuál es su horario de atención?', '¿Cómo puedo hacer una reserva?'];

    /**
     * @return array{sitio: string|null, descripcion: string|null, nombre: string|null, resumen: string|null,
     *     contenido: string|null, sugerencias: list<string>, tono: string, bienvenida: bool, perfil: array<string, mixed>|null}
     */
    public static function empresa(): array
    {
        $guardado = (array) Ajuste::leer(self::AJUSTE, []);
        $texto = fn (string $clave) => isset($guardado[$clave]) ? (string) $guardado[$clave] : null;

        return [
            'sitio' => $texto('sitio'),
            'descripcion' => $texto('descripcion'),
            'nombre' => $texto('nombre'),
            'resumen' => $texto('resumen'),
            'contenido' => $texto('contenido'),
            'sugerencias' => array_values(array_filter((array) ($guardado['sugerencias'] ?? []), 'is_string')),
            'tono' => $texto('tono') ?? 'cercano',
            'bienvenida' => (bool) ($guardado['bienvenida'] ?? false),
            'perfil' => isset($guardado['perfil']) && is_array($guardado['perfil']) ? $guardado['perfil'] : null,
        ];
    }

    /** Si a esta persona le toca ver la bienvenida. */
    public static function pendiente(Request $request): bool
    {
        return (bool) $request->user()?->can(Rol::PERMISO_EQUIPO) && ! self::empresa()['bienvenida'];
    }

    /** Paso de preguntas: con qué equipo, en qué rubro, cuántos son, por dónde les escriben y si ya usan otra herramienta. Todas se pueden omitir. */
    public function perfil(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'equipo' => ['nullable', Rule::in(self::PERFIL['equipo'])],
            'rubro' => ['nullable', Rule::in(self::PERFIL['rubro'])],
            'tamano' => ['nullable', Rule::in(self::PERFIL['tamano'])],
            'herramienta' => ['nullable', Rule::in(self::PERFIL['herramienta'])],
            'canales' => ['nullable', 'array'],
            'canales.*' => [Rule::in(self::PERFIL['canales'])],
        ]);

        $perfil = [];
        foreach (['equipo', 'rubro', 'tamano', 'herramienta'] as $clave) {
            $perfil[$clave] = $datos[$clave] ?? null;
        }
        $perfil['canales'] = array_values(array_unique($datos['canales'] ?? []));

        Ajuste::guardar(self::AJUSTE, [...self::empresa(), 'perfil' => $perfil]);

        return back();
    }

    /**
     * Paso del embudo: reemplaza las etapas abiertas del pipeline por las que eligió (Ganado y Perdido se quedan al final).
     * Si ya hay negocios no toca nada, para no moverlos de etapa.
     */
    public function etapas(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'etapas' => ['required', 'array', 'min:1', 'max:8'],
            'etapas.*' => ['required', 'string', 'max:40', 'distinct:ignore_case'],
        ], [
            'etapas.required' => 'Deja al menos una etapa.',
            'etapas.*.required' => 'Ponle nombre a cada etapa.',
            'etapas.*.distinct' => 'Hay dos etapas con el mismo nombre.',
            'etapas.*.max' => 'Usa nombres más cortos, de hasta 40 letras.',
        ]);

        if (Negocio::query()->exists()) {
            return back();
        }

        DB::transaction(function () use ($datos) {
            Etapa::query()->where('desenlace', Desenlace::Normal)->delete();
            $nombres = array_map('trim', $datos['etapas']);
            foreach ($nombres as $i => $nombre) {
                Etapa::query()->create(['nombre' => $nombre, 'posicion' => $i, 'desenlace' => Desenlace::Normal]);
            }
            Etapa::query()->where('desenlace', '!=', Desenlace::Normal)->orderByRaw("desenlace = 'perdido'")->get()
                ->each(fn (Etapa $e, int $i) => $e->update(['posicion' => count($nombres) + $i]));
        });

        return back();
    }

    /** Paso de conectar un canal: el código del chat en vivo y las casillas de correo que ya reenvían a Orbe. */
    public function canales(): JsonResponse
    {
        $empresa = app(EmpresaActual::class)->empresa();

        return response()->json([
            'widget' => $empresa ? ['script' => url('/widget.js'), 'empresa' => $empresa->nombre, 'clave' => $empresa->widget_clave] : null,
            'direcciones' => DireccionCorreo::query()->orderBy('id')->get()
                ->map(fn (DireccionCorreo $d) => ['direccion' => $d->direccion, 'entrada' => $d->entrada()])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'sitio' => ['nullable', 'required_without:descripcion', 'string', 'max:255', 'regex:/^(https?:\/\/)?([\pL\pN-]+\.)+[\pL]{2,}(\/\S*)?$/u'],
            'descripcion' => ['nullable', 'required_without:sitio', 'string', 'max:1000'],
        ], [
            'sitio.required_without' => 'Escribe el sitio web de tu negocio, o cuéntanos qué hace.',
            'descripcion.required_without' => 'Cuéntanos qué hace tu negocio, o escribe su sitio web.',
            'sitio.regex' => 'Escribe un sitio web válido, por ejemplo tunegocio.cl.',
        ]);

        $sitio = isset($datos['sitio']) ? trim((string) $datos['sitio']) : null;
        if ($sitio && ! preg_match('/^https?:\/\//i', $sitio)) {
            $sitio = 'https://'.$sitio;
        }

        Ajuste::guardar(self::AJUSTE, [
            ...self::empresa(),
            'sitio' => $sitio ?: null,
            'descripcion' => isset($datos['descripcion']) ? trim((string) $datos['descripcion']) : null,
        ]);

        return back();
    }

    /** Paso 2: lee el sitio (o lo que contaron) y saca el nombre, un resumen y preguntas de ejemplo. */
    public function preparar(): JsonResponse
    {
        $empresa = self::empresa();
        $sitio = $empresa['sitio'] ? LectorDeSitio::leer($empresa['sitio']) : null;
        $contenido = collect([$sitio['titulo'] ?? null, $sitio['descripcion'] ?? null, $sitio['texto'] ?? null, $empresa['descripcion']])
            ->filter()->implode("\n");
        $conocido = $contenido !== '' && AgenteIa::disponible() ? AgenteIa::conocer($contenido) : null;

        $empresa = [
            ...$empresa,
            'nombre' => $conocido['nombre'] ?? self::nombreDe($sitio['titulo'] ?? null, $empresa['sitio']),
            'resumen' => $conocido['resumen'] ?? $sitio['descripcion'] ?? null,
            'contenido' => $contenido !== '' ? $contenido : null,
            'sugerencias' => ($conocido['sugerencias'] ?? []) ?: self::SUGERENCIAS,
        ];
        Ajuste::guardar(self::AJUSTE, $empresa);

        // Conocimiento parte con el mismo sitio, como documento web en «General»; se lee por la cola y llena la ficha.
        if ($sitio !== null && $empresa['sitio'] && ! Fuente::query()->where('url', $empresa['sitio'])->exists()) {
            ConocimientoController::crearWeb($empresa['sitio']);
        }

        return response()->json([
            'nombre' => $empresa['nombre'],
            'sugerencias' => $empresa['sugerencias'],
            'tono' => $empresa['tono'],
            'leido' => $sitio !== null,
            'ia' => AgenteIa::disponible(),
        ]);
    }

    /** Paso 3: el agente contesta como lo haría con un cliente. */
    public function agente(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'mensajes' => ['required', 'array', 'min:1', 'max:20'],
            'mensajes.*.autor' => ['required', Rule::in(['cliente', 'agente'])],
            'mensajes.*.cuerpo' => ['required', 'string', 'max:1000'],
        ], ['mensajes.*.cuerpo.max' => 'La pregunta no puede pasar de 1000 caracteres.']);

        if (! AgenteIa::disponible()) {
            return response()->json(['respuesta' => null, 'motivo' => 'sin_ia']);
        }

        $respuesta = AgenteIa::responder(self::empresa(), $datos['mensajes']);

        return response()->json(['respuesta' => $respuesta, 'motivo' => $respuesta === null ? 'error' : null]);
    }

    public function tono(Request $request): JsonResponse
    {
        $datos = $request->validate(['tono' => ['required', Rule::in(array_keys(AgenteIa::TONOS))]]);
        Ajuste::guardar(self::AJUSTE, [...self::empresa(), 'tono' => $datos['tono']]);

        return response()->json(['tono' => $datos['tono']]);
    }

    public function terminar(): RedirectResponse
    {
        Ajuste::guardar(self::AJUSTE, [...self::empresa(), 'bienvenida' => true]);

        return back();
    }

    /** Sin IA, el nombre sale del título del sitio («Bookforce | Reservas…» → «Bookforce») o del dominio. */
    private static function nombreDe(?string $titulo, ?string $sitio): ?string
    {
        $corto = $titulo ? trim((string) preg_split('/\s[|·–—-]\s/u', $titulo)[0]) : '';
        if ($corto !== '') {
            return Str::limit($corto, 80, '');
        }
        $host = $sitio ? parse_url($sitio, PHP_URL_HOST) : null;

        return $host ? Str::ucfirst(Str::before(Str::after($host, 'www.'), '.')) : null;
    }

    public function omitir(): RedirectResponse
    {
        Ajuste::guardar(self::AJUSTE, [...self::empresa(), 'bienvenida' => true]);

        return back();
    }
}
