<?php

namespace App\Http\Controllers;

use App\Enums\Rol;
use App\Models\Ajuste;
use App\Models\Fuente;
use App\Support\AgenteIa;
use App\Support\LectorDeSitio;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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

    public const SUGERENCIAS = ['¿Cuál es su horario de atención?', '¿Cómo puedo hacer una reserva?'];

    /**
     * @return array{sitio: string|null, descripcion: string|null, nombre: string|null, resumen: string|null,
     *     contenido: string|null, sugerencias: list<string>, tono: string, bienvenida: bool}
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
        ];
    }

    /** Si a esta persona le toca ver la bienvenida. */
    public static function pendiente(Request $request): bool
    {
        return (bool) $request->user()?->can(Rol::PERMISO_EQUIPO) && ! self::empresa()['bienvenida'];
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
