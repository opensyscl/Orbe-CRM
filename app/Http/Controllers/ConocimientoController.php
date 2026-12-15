<?php

namespace App\Http\Controllers;

use App\Jobs\LeerFuente;
use App\Models\CarpetaDeConocimiento;
use App\Models\FichaCampo;
use App\Models\Fuente;
use App\Support\AgenteIa;
use App\Support\Conocimiento\ArmadorDeFicha;
use App\Support\Plan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Conocimiento (en la barra): lo que sabe el agente IA. La ficha del negocio y los documentos en carpetas. Un documento
 * se escribe acá, se sube (PDF, Word, Excel, texto) o es una página web; `LeerFuente` lo lee por la cola y llena la
 * ficha. Sólo quien gestiona el equipo.
 */
class ConocimientoController extends Controller
{
    // Un documento escrito se vuelve a leer este rato después de la última edición (se guarda solo al escribir).
    private const ESPERA_LECTURA_SEG = 20;

    // Cuántos archivos se suben de una vez.
    private const TOPE_ARCHIVOS = 10;

    public const FORMATOS = ['pdf' => 'pdf', 'docx' => 'word', 'xlsx' => 'excel', 'txt' => 'texto', 'csv' => 'texto', 'md' => 'texto'];

    public function index(Request $request): Response
    {
        $carpetas = CarpetaDeConocimiento::query()->orderBy('nombre')->get();
        $fuentes = Fuente::query()->with('autor:id,name')->withCount('campos')->orderByDesc('updated_at')->get();
        $ficha = FichaCampo::query()->with('fuente:id,nombre,formato,url')->orderByRaw('valor is not null')->orderBy('id')->get();

        $documento = $request->query('documento') ? $fuentes->firstWhere('id', (int) $request->query('documento')) : null;
        $carpeta = $carpetas->firstWhere('id', (int) ($documento->carpeta_id ?? $request->query('carpeta')));
        $vista = match (true) {
            $documento !== null => 'documento',
            $carpeta !== null => 'carpeta',
            $request->query('vista') === 'ficha' => 'ficha',
            default => 'resumen',
        };

        return Inertia::render('conocimiento', [
            'vista' => $vista,
            'ia' => AgenteIa::disponible(),
            'carpetas' => $carpetas->map(function (CarpetaDeConocimiento $c) use ($fuentes) {
                $suyas = $fuentes->where('carpeta_id', $c->id);

                return [
                    'id' => $c->id,
                    'padre_id' => $c->padre_id,
                    'nombre' => $c->nombre,
                    'documentos' => $suyas->count(),
                    'datos' => (int) $suyas->sum('campos_count'),
                    'fallidas' => $suyas->where('estado', Fuente::FALLIDA)->count(),
                    'leyendo' => $suyas->where('estado', Fuente::PENDIENTE)->count(),
                    'creada_at' => $c->created_at?->toIso8601String(),
                    'actualizada_at' => ($suyas->max('updated_at') ?? $c->updated_at)?->toIso8601String(),
                ];
            })->values(),
            'documentos' => $carpeta ? $fuentes->where('carpeta_id', $carpeta->id)->map(fn (Fuente $f) => $this->documento($f))->values() : [],
            'documento' => $documento ? [
                ...$this->documento($documento),
                'contenido' => $documento->contenido,
                'descartados' => $documento->descartados ?? [],
                'creada_at' => $documento->created_at?->toIso8601String(),
                'campos' => $ficha->where('fuente_id', $documento->id)->map(fn (FichaCampo $c) => $this->campo($c))->values(),
            ] : null,
            'carpetaId' => $carpeta?->id,
            'ficha' => $ficha->map(fn (FichaCampo $c) => $this->campo($c))->values(),
        ]);
    }

    // Arriba o dentro de otra (`padre_id`), sin pasar de `CarpetaDeConocimiento::TOPE` niveles.
    public function crearCarpeta(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:80'],
            'padre_id' => ['nullable', 'integer', Rule::exists('conocimiento_carpetas', 'id')],
        ], ['nombre.required' => 'Ponle nombre a la carpeta.']);
        $padre = isset($datos['padre_id']) ? CarpetaDeConocimiento::find($datos['padre_id']) : null;
        if ($padre && $padre->nivel() >= CarpetaDeConocimiento::TOPE) {
            throw ValidationException::withMessages(['padre_id' => 'Dentro de ésta ya no caben más subcarpetas: el tope son 3 niveles.']);
        }
        $carpeta = CarpetaDeConocimiento::create(['nombre' => trim($datos['nombre']), 'padre_id' => $padre?->id]);

        return to_route('conocimiento', ['carpeta' => $carpeta->id]);
    }

    // Nombre y dónde está (`padre_id`, null = arriba).
    public function editarCarpeta(Request $request, CarpetaDeConocimiento $carpeta): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:80'],
            'padre_id' => ['sometimes', 'nullable', 'integer', Rule::exists('conocimiento_carpetas', 'id')],
        ], ['nombre.required' => 'Ponle nombre a la carpeta.']);

        DB::transaction(function () use ($carpeta, $datos) {
            if (isset($datos['nombre'])) {
                $carpeta->update(['nombre' => trim($datos['nombre'])]);
            }
            if (array_key_exists('padre_id', $datos)) {
                $this->mover($carpeta, $datos['padre_id'] ? CarpetaDeConocimiento::find($datos['padre_id']) : null);
            }
        });

        return back();
    }

    // Se va con sus subcarpetas, sus documentos y sus archivos; lo que esos documentos pusieron en la ficha sin
    // confirmar, también.
    public function borrarCarpeta(CarpetaDeConocimiento $carpeta): RedirectResponse
    {
        $padre = $carpeta->padre_id;
        DB::transaction(function () use ($carpeta) {
            Fuente::whereIn('carpeta_id', [$carpeta->id, ...$carpeta->descendientes()])->get()->each(fn (Fuente $f) => $this->quitar($f));
            $carpeta->delete();
        });

        return $padre ? to_route('conocimiento', ['carpeta' => $padre]) : to_route('conocimiento');
    }

    // Escrito (sólo el título: el texto se escribe después), uno o varios archivos o un link.
    public function crearDocumento(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'tipo' => ['required', Rule::in(['escrito', 'archivo', 'link'])],
            'carpeta_id' => ['nullable', 'integer', Rule::exists('conocimiento_carpetas', 'id')],
            'carpeta_nueva' => ['nullable', 'string', 'max:80'],
            'nombre' => ['required_if:tipo,escrito', 'nullable', 'string', 'max:120'],
            'archivos' => ['required_if:tipo,archivo', 'nullable', 'array', 'max:'.self::TOPE_ARCHIVOS],
            'archivos.*' => ['file', 'max:20480', 'mimes:pdf,docx,xlsx,txt,csv,md'],
            'url' => ['required_if:tipo,link', 'nullable', 'url:https', 'max:500'],
        ], [
            'nombre.required_if' => 'Ponle un título al documento.',
            'archivos.required_if' => 'Elige un archivo.',
            'archivos.max' => 'Sube hasta '.self::TOPE_ARCHIVOS.' archivos a la vez.',
            'archivos.*.mimes' => ':attribute no es un PDF, un Word (.docx), un Excel (.xlsx) ni un texto. Si es .doc o .xls, guárdalo como .docx o .xlsx.',
            'archivos.*.max' => ':attribute pesa más de 20 MB.',
            'url.required_if' => 'Pega el link.',
            'url.url' => 'Escribe un link que empiece con https://',
        ], collect((array) $request->file('archivos', []))->filter(fn ($a) => $a instanceof UploadedFile)
            ->mapWithKeys(fn (UploadedFile $a, $i) => ["archivos.{$i}" => $a->getClientOriginalName()])->all());

        if (Plan::lleno('documentos', $datos['tipo'] === 'archivo' ? count($datos['archivos'] ?? []) : 1)) {
            throw ValidationException::withMessages([$datos['tipo'] === 'archivo' ? 'archivos' : ($datos['tipo'] === 'link' ? 'url' : 'nombre') => Plan::avisoDeLimite('documentos')]);
        }

        $carpeta = isset($datos['carpeta_id'])
            ? CarpetaDeConocimiento::findOrFail($datos['carpeta_id'])
            : (trim((string) ($datos['carpeta_nueva'] ?? '')) !== ''
                ? CarpetaDeConocimiento::create(['nombre' => trim($datos['carpeta_nueva'])])
                : CarpetaDeConocimiento::general());

        $base = ['carpeta_id' => $carpeta->id, 'creada_por' => $request->user()?->id, 'estado' => Fuente::PENDIENTE];
        if ($datos['tipo'] === 'archivo') {
            foreach ($request->file('archivos') as $archivo) {
                LeerFuente::dispatch($this->subir($archivo, count($datos['archivos']) === 1 ? $request->input('nombre') : null, $base));
            }

            return to_route('conocimiento', ['carpeta' => $carpeta->id]);
        }
        $fuente = $datos['tipo'] === 'escrito'
            ? Fuente::create([...$base, 'formato' => 'escrito', 'nombre' => trim($datos['nombre']), 'contenido' => '', 'estado' => Fuente::PROCESADA])
            : self::crearWeb($datos['url'], $carpeta, $datos['nombre'] ?? null, $request->user()?->id);

        return to_route('conocimiento', $fuente->formato === 'escrito' ? ['documento' => $fuente->id] : ['carpeta' => $carpeta->id]);
    }

    // Título, carpeta y, si es escrito, el texto: se guarda al escribir y se vuelve a leer un rato después.
    public function editarDocumento(Request $request, Fuente $fuente): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:120'],
            'contenido' => ['sometimes', 'nullable', 'string', 'max:60000'],
            'carpeta_id' => ['sometimes', 'integer', Rule::exists('conocimiento_carpetas', 'id')],
        ], ['nombre.required' => 'Ponle un título al documento.']);
        if (array_key_exists('contenido', $datos) && $fuente->formato !== 'escrito') {
            throw ValidationException::withMessages(['contenido' => 'Sólo se edita el texto de un documento escrito.']);
        }

        // El texto va tal cual: se guarda mientras la persona escribe y un espacio al final es parte de lo que sigue.
        $fuente->fill([...$datos, ...(isset($datos['nombre']) ? ['nombre' => trim($datos['nombre'])] : [])]);
        $leer = $fuente->isDirty('contenido');
        if ($leer) {
            $fuente->estado = Fuente::PENDIENTE;
        }
        $fuente->save();
        if ($leer) {
            LeerFuente::dispatch($fuente, $fuente->updated_at?->toIso8601String())->delay(now()->addSeconds(self::ESPERA_LECTURA_SEG));
        }

        return back();
    }

    public function leerDocumento(Fuente $fuente): RedirectResponse
    {
        $fuente->update(['estado' => Fuente::PENDIENTE, 'error' => null]);
        LeerFuente::dispatch($fuente);

        return back();
    }

    public function borrarDocumento(Fuente $fuente): RedirectResponse
    {
        $carpeta = $fuente->carpeta_id;
        DB::transaction(fn () => $this->quitar($fuente));

        return to_route('conocimiento', array_filter(['carpeta' => $carpeta]));
    }

    // El archivo como se subió.
    public function descargar(Fuente $fuente): StreamedResponse
    {
        abort_unless((bool) $fuente->archivo, 404);

        return Storage::disk('local')->download((string) $fuente->archivo, $fuente->nombre.'.'.pathinfo((string) $fuente->archivo, PATHINFO_EXTENSION));
    }

    // Un dato que agrega la persona: queda confirmado y la IA no lo vuelve a cambiar.
    public function crearDato(Request $request): RedirectResponse
    {
        $datos = $request->validate(
            ['etiqueta' => ['required', 'string', 'max:60'], 'valor' => ['nullable', 'string', 'max:500']],
            ['etiqueta.required' => 'Ponle nombre al dato.'],
        );
        $clave = Str::limit(Str::snake(Str::ascii(preg_replace('/[^\pL\pN ]+/u', ' ', $datos['etiqueta']) ?? '')), 60, '') ?: 'dato_'.Str::random(6);
        if (FichaCampo::query()->where('clave', $clave)->exists()) {
            throw ValidationException::withMessages(['etiqueta' => 'La ficha ya tiene ese dato.']);
        }
        $valor = trim((string) ($datos['valor'] ?? ''));
        FichaCampo::create([
            'clave' => $clave,
            'etiqueta' => trim($datos['etiqueta']),
            'valor' => $valor !== '' ? $valor : null,
            'confianza' => $valor !== '' ? 'alta' : null,
            'confirmado' => $valor !== '',
        ]);

        return back();
    }

    // Editar el valor lo deja como «lo dijiste tú» (sin fuente, confirmado); «Confirmar» sólo lo marca.
    public function editarDato(Request $request, FichaCampo $campo): RedirectResponse
    {
        $datos = $request->validate([
            'valor' => ['sometimes', 'nullable', 'string', 'max:500'],
            'confirmado' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('valor', $datos)) {
            $valor = trim((string) $datos['valor']);
            if ($valor !== '' && ArmadorDeFicha::esMonto($valor)) {
                throw ValidationException::withMessages(['valor' => 'Los precios no van en la ficha: el agente no da montos que podrían cambiar.']);
            }
            $campo->fill($valor !== ''
                ? ['valor' => $valor, 'fuente_id' => null, 'confianza' => 'alta', 'confirmado' => true]
                : ['valor' => null, 'fuente_id' => null, 'confianza' => null, 'confirmado' => false]);
        }
        if (array_key_exists('confirmado', $datos) && $campo->valor !== null) {
            $campo->confirmado = $datos['confirmado'];
        }
        $campo->save();

        return back();
    }

    // «Confirmar todos»: de una vez, lo que tiene valor y falta confirmar.
    public function confirmarDatos(): RedirectResponse
    {
        FichaCampo::query()->whereNotNull('valor')->where('confirmado', false)->update(['confirmado' => true]);

        return back();
    }

    public function borrarDato(FichaCampo $campo): RedirectResponse
    {
        $campo->delete();

        return back();
    }

    /** Un link: se lee una sola página. Lo usa también la bienvenida con el sitio del negocio (en «General»). */
    public static function crearWeb(string $url, ?CarpetaDeConocimiento $carpeta = null, ?string $nombre = null, ?int $autor = null): Fuente
    {
        $fuente = Fuente::create([
            'carpeta_id' => ($carpeta ?? CarpetaDeConocimiento::general())->id,
            'formato' => 'web',
            'nombre' => Str::limit(trim((string) $nombre) ?: (string) parse_url($url, PHP_URL_HOST), 120, ''),
            'url' => $url,
            'estado' => Fuente::PENDIENTE,
            'creada_por' => $autor,
        ]);
        LeerFuente::dispatch($fuente);

        return $fuente;
    }

    // No va dentro de sí misma ni de las suyas, ni pasa del tope de niveles.
    private function mover(CarpetaDeConocimiento $carpeta, ?CarpetaDeConocimiento $padre): void
    {
        if ($padre && ($padre->id === $carpeta->id || in_array($padre->id, $carpeta->descendientes(), true))) {
            throw ValidationException::withMessages(['padre_id' => 'Una carpeta no puede ir dentro de sí misma.']);
        }
        if ($padre && $padre->nivel() + $carpeta->alto() > CarpetaDeConocimiento::TOPE) {
            throw ValidationException::withMessages(['padre_id' => 'Ahí pasaría de 3 niveles.']);
        }
        $carpeta->update(['padre_id' => $padre?->id]);
    }

    /** @param array<string, mixed> $base */
    private function subir(UploadedFile $archivo, ?string $nombre, array $base): Fuente
    {
        $extension = Str::lower($archivo->getClientOriginalExtension());

        return Fuente::create([
            ...$base,
            'formato' => self::FORMATOS[$extension] ?? 'texto',
            'nombre' => Str::limit(trim((string) $nombre) ?: pathinfo($archivo->getClientOriginalName(), PATHINFO_FILENAME), 120, ''),
            'archivo' => $archivo->storeAs('conocimiento', Str::uuid().'.'.$extension, 'local'),
            'bytes' => $archivo->getSize(),
        ]);
    }

    // Borra el documento, su archivo y lo que puso en la ficha sin confirmar.
    private function quitar(Fuente $fuente): void
    {
        $fuente->campos()->where('confirmado', false)->delete();
        if ($fuente->archivo) {
            Storage::disk('local')->delete($fuente->archivo);
        }
        $fuente->delete();
    }

    /** @return array<string, mixed> */
    private function documento(Fuente $f): array
    {
        return [
            'id' => $f->id,
            'nombre' => $f->nombre,
            'formato' => $f->formato,
            'url' => $f->url,
            'archivo' => $f->archivo ? route('conocimiento.documentos.descargar', $f) : null,
            'bytes' => $f->bytes,
            'estado' => $f->estado,
            'error' => $f->error,
            'datos' => $f->campos_count ?? $f->campos()->count(),
            'autor' => $f->autor?->name,
            'carpeta_id' => $f->carpeta_id,
            'actualizado_at' => $f->updated_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function campo(FichaCampo $c): array
    {
        return [
            'id' => $c->id,
            'clave' => $c->clave,
            'etiqueta' => $c->etiqueta,
            'valor' => $c->valor,
            'confianza' => $c->confianza,
            'confirmado' => $c->confirmado,
            'fuente' => $c->fuente ? ['id' => $c->fuente->id, 'nombre' => $c->fuente->nombre, 'formato' => $c->fuente->formato, 'url' => $c->fuente->url] : null,
        ];
    }
}
