<?php

namespace App\Http\Controllers\Reservas;

use App\Http\Controllers\Controller;
use App\Models\CategoriaServicio;
use App\Models\Profesional;
use App\Models\Recurso;
use App\Models\Servicio;
use App\Support\EmpresaActual;
use App\Support\Semana;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Reservas › Servicios: lo que se reserva, ordenado por categoría. Como en AgendaPro hay cuatro tipos: el servicio de
 * siempre, el que se vende por sesiones, la clase (horario fijo y cupos) y el paquete (varios servicios juntos).
 */
class ServicioController extends Controller
{
    public const MAX_IMAGENES = 3;

    private const NOMBRES = ['servicio' => 'servicio', 'sesiones' => 'servicio con sesiones', 'clase' => 'clase', 'paquete' => 'paquete'];

    public function index(): Response
    {
        return Inertia::render('reservas/servicios', [
            'categorias' => CategoriaServicio::query()->orderBy('orden')->orderBy('id')->get(['id', 'nombre']),
            'servicios' => Servicio::query()
                ->with(['profesionales:id', 'recursos:id', 'incluidos:id'])
                ->orderBy('orden')
                ->orderBy('nombre')
                ->get()
                ->map(fn (Servicio $s) => [
                    ...$s->only(['id', 'categoria_id', 'tipo', 'nombre', 'precio', 'duracion', 'sesiones', 'capacidad', 'activo', 'en_linea',
                        'mostrar_duracion', 'mostrar_precio', 'descripcion', 'pago', 'abono', 'videollamada', 'a_domicilio', 'simultaneos',
                        'con_iva', 'descanso', 'comision', 'comision_tipo', 'paquete_modo', 'restriccion']),
                    'horario_clase' => $s->horario_clase ?? [],
                    'restriccion_datos' => $s->restriccion_datos ?? (object) [],
                    'imagenes' => array_map(null, $s->imagenes ?? [], $s->imagenes_url),
                    'profesionales' => $s->profesionales->pluck('id'),
                    'recursos' => $s->recursos->pluck('id'),
                    'incluidos' => $s->incluidos->map(fn (Servicio $i) => ['servicio_id' => $i->id, 'precio' => (int) $i->pivot->precio]),
                ]),
            'profesionales' => Profesional::query()->with('usuario')->orderBy('orden')->orderBy('nombre')->get()
                ->map(fn (Profesional $p) => ['id' => $p->id, 'nombre' => $p->nombre, 'foto' => $p->foto_url, 'activo' => $p->activo]),
            'recursos' => Recurso::query()->with('local:id,nombre')->orderBy('nombre')->get()
                ->map(fn (Recurso $r) => ['id' => $r->id, 'nombre' => $r->nombre, 'local' => $r->local?->nombre, 'activo' => $r->activo]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $tipo = $request->validate(['tipo' => ['required', Rule::in(Servicio::TIPOS)]])['tipo'];
        $servicio = DB::transaction(function () use ($request, $tipo) {
            $v = $this->validados($request, $tipo);
            $servicio = Servicio::create([...$v['datos'], 'tipo' => $tipo, 'imagenes' => $this->imagenes($request, null)]);
            $this->relaciones($servicio, $v);

            return $servicio;
        });

        return back()->with('estado', "{$servicio->nombre} quedó en tus servicios.");
    }

    /** El tipo no cambia: un paquete no pasa a ser clase. */
    public function update(Request $request, Servicio $servicio): RedirectResponse
    {
        DB::transaction(function () use ($request, $servicio) {
            $v = $this->validados($request, $servicio->tipo, $servicio);
            $servicio->update([...$v['datos'], 'imagenes' => $this->imagenes($request, $servicio)]);
            $this->relaciones($servicio, $v);
        });

        return back()->with('estado', "{$servicio->nombre} quedó guardado.");
    }

    /** Activa o desactiva: el inactivo no se puede reservar, pero se guarda con todo. */
    public function estado(Request $request, Servicio $servicio): RedirectResponse
    {
        $servicio->update(['activo' => $request->boolean('activo')]);

        return back()->with('estado', $servicio->activo ? "{$servicio->nombre} está activo." : "{$servicio->nombre} quedó inactivo.");
    }

    /** No se borra si está en un paquete: el paquete quedaría con otro precio sin que nadie lo note. */
    public function destroy(Servicio $servicio): RedirectResponse
    {
        $paquete = Servicio::query()->whereHas('incluidos', fn ($q) => $q->whereKey($servicio->id))->value('nombre');
        if ($paquete) {
            throw ValidationException::withMessages(['servicio' => "{$servicio->nombre} está en el paquete {$paquete}: sácalo de ahí antes de eliminarlo."]);
        }
        Storage::disk('public')->delete($servicio->imagenes ?? []);
        $servicio->delete();

        return back()->with('estado', "{$servicio->nombre} salió de tus servicios.");
    }

    /** La lista en CSV, para abrirla en Excel (el «Descargar» de AgendaPro). */
    public function descargar(): StreamedResponse
    {
        $servicios = Servicio::query()->with(['categoria', 'profesionales'])->orderBy('categoria_id')->orderBy('orden')->orderBy('nombre')->get();

        return $this->csv('servicios.csv', ['Categoría', 'Tipo', 'Servicio', 'Precio', 'Duración (min)', 'Estado', 'En línea', 'Profesionales'],
            $servicios->map(fn (Servicio $s) => [$s->categoria->nombre, ucfirst(self::NOMBRES[$s->tipo]), $s->nombre, $s->precio, $s->duracion,
                $s->activo ? 'Activo' : 'Inactivo', $s->en_linea ? 'Sí' : 'No', $s->profesionales->pluck('nombre')->implode(', ')])->all());
    }

    /** La planilla para la carga masiva de precios: se llena «Precio nuevo» y se sube. Los paquetes suman los suyos. */
    public function plantillaDePrecios(): StreamedResponse
    {
        $servicios = Servicio::query()->with('categoria')->where('tipo', '!=', 'paquete')->orderBy('categoria_id')->orderBy('orden')->orderBy('nombre')->get();

        return $this->csv('precios.csv', ['ID', 'Categoría', 'Servicio', 'Precio actual', 'Precio nuevo'],
            $servicios->map(fn (Servicio $s) => [$s->id, $s->categoria->nombre, $s->nombre, $s->precio, ''])->all());
    }

    /** Lee la planilla de precios: cambia los que traen «Precio nuevo» y avisa qué filas no pudo leer. */
    public function cargarPrecios(Request $request): RedirectResponse
    {
        $request->validate(['archivo' => ['required', 'file', 'mimes:csv,txt', 'max:2048']], [
            'archivo.required' => 'Elige la planilla.',
            'archivo.mimes' => 'Sube la planilla en CSV, como la descargaste.',
        ]);
        $lineas = preg_split('/\r\n|\n|\r/', trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $request->file('archivo')->get())));
        $sep = substr_count($lineas[0] ?? '', ';') >= substr_count($lineas[0] ?? '', ',') ? ';' : ',';
        $servicios = Servicio::query()->where('tipo', '!=', 'paquete')->get()->keyBy('id');
        $cambiados = 0;
        $malas = [];
        foreach (array_slice($lineas, 1) as $i => $linea) {
            $col = str_getcsv($linea, $sep);
            $nuevo = trim($col[4] ?? '');
            if ($nuevo === '') {
                continue;
            }
            $precio = preg_replace('/[.\s$]/', '', $nuevo);
            $s = $servicios->get((int) ($col[0] ?? 0));
            if (! $s || ! ctype_digit($precio) || (int) $precio > 99999999) {
                $malas[] = $i + 2;

                continue;
            }
            if ($s->precio !== (int) $precio) {
                $s->update(['precio' => (int) $precio]);
                $cambiados++;
            }
        }
        if ($cambiados === 0 && $malas) {
            throw ValidationException::withMessages(['archivo' => 'No se pudo leer ningún precio. Revisa las filas '.implode(', ', array_slice($malas, 0, 10)).'.']);
        }
        $aviso = $cambiados === 1 ? 'Cambió 1 precio.' : "Cambiaron {$cambiados} precios.";

        return back()->with('estado', $malas ? "{$aviso} No se leyeron las filas ".implode(', ', array_slice($malas, 0, 10)).'.' : $aviso);
    }

    public function categoria(Request $request): RedirectResponse
    {
        $nombre = $this->nombreDeCategoria($request);
        CategoriaServicio::create(['nombre' => $nombre, 'orden' => (int) CategoriaServicio::query()->max('orden') + 1]);

        return back()->with('estado', "Creaste la categoría {$nombre}.");
    }

    public function renombrarCategoria(Request $request, CategoriaServicio $categoria): RedirectResponse
    {
        $categoria->update(['nombre' => $this->nombreDeCategoria($request, $categoria)]);

        return back()->with('estado', "La categoría ahora se llama {$categoria->nombre}.");
    }

    /** Sube o baja la categoría un lugar: así se ve en la lista y en el sitio de reservas. */
    public function moverCategoria(Request $request, CategoriaServicio $categoria): RedirectResponse
    {
        $paso = $request->validate(['direccion' => ['required', Rule::in(['arriba', 'abajo'])]])['direccion'] === 'arriba' ? -1 : 1;
        $orden = CategoriaServicio::query()->orderBy('orden')->orderBy('id')->pluck('id')->all();
        $i = array_search($categoria->id, $orden, true);
        $j = $i + $paso;
        if (isset($orden[$j])) {
            [$orden[$i], $orden[$j]] = [$orden[$j], $orden[$i]];
            foreach ($orden as $n => $id) {
                CategoriaServicio::query()->whereKey($id)->update(['orden' => $n + 1]);
            }
        }

        return back();
    }

    /** El orden completo, al soltar una categoría arrastrada. Las que no vienen quedan al final, como estaban. */
    public function ordenarCategorias(Request $request): RedirectResponse
    {
        $ids = array_map('intval', $request->validate(['ids' => ['required', 'array', 'max:500'], 'ids.*' => ['integer']])['ids']);
        $todas = CategoriaServicio::query()->orderBy('orden')->orderBy('id')->pluck('id')->all();
        $orden = [...array_values(array_intersect($ids, $todas)), ...array_values(array_diff($todas, $ids))];
        foreach (array_values(array_unique($orden)) as $n => $id) {
            CategoriaServicio::query()->whereKey($id)->update(['orden' => $n + 1]);
        }

        return back();
    }

    /** Solo vacía: sus servicios no se borran de rebote. */
    public function quitarCategoria(CategoriaServicio $categoria): RedirectResponse
    {
        if ($categoria->servicios()->exists()) {
            throw ValidationException::withMessages(['categoria' => "{$categoria->nombre} tiene servicios: muévelos a otra categoría o elimínalos antes."]);
        }
        $categoria->delete();

        return back()->with('estado', "Eliminaste la categoría {$categoria->nombre}.");
    }

    /** @param list<array<int, mixed>> $filas */
    private function csv(string $nombre, array $encabezado, array $filas): StreamedResponse
    {
        return response()->streamDownload(function () use ($encabezado, $filas) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM, para que Excel lea las tildes
            fputcsv($out, $encabezado, ';');
            foreach ($filas as $fila) {
                fputcsv($out, $fila, ';');
            }
            fclose($out);
        }, $nombre, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function nombreDeCategoria(Request $request, ?CategoriaServicio $categoria = null): string
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:60', $this->categoriaUnica()->ignore($categoria?->id)],
        ], ['nombre.required' => 'Ponle nombre a la categoría.', 'nombre.unique' => 'Ya tienes una categoría con ese nombre.']);

        return trim($datos['nombre']);
    }

    private function categoriaUnica(): Unique
    {
        return Rule::unique('categorias_servicios', 'nombre')->where('empresa_id', app(EmpresaActual::class)->id());
    }

    /** @param array{profesionales: list<int>, recursos: list<int>, incluidos: list<array{servicio_id: int, precio: int}>} $v */
    private function relaciones(Servicio $servicio, array $v): void
    {
        $servicio->profesionales()->sync($v['profesionales']);
        $servicio->recursos()->sync($v['recursos']);
        $servicio->incluidos()->detach();
        foreach ($v['incluidos'] as $n => $i) {
            $servicio->incluidos()->attach($i['servicio_id'], ['precio' => $i['precio'], 'orden' => $n]);
        }
    }

    /**
     * `categoria_id` = `nueva` crea la categoría con `categoria_nombre`, como el «+ Nueva categoría» del editor.
     *
     * @return array{datos: array<string, mixed>, profesionales: list<int>, recursos: list<int>, incluidos: list<array{servicio_id: int, precio: int}>}
     */
    private function validados(Request $request, string $tipo, ?Servicio $servicio = null): array
    {
        $empresa = app(EmpresaActual::class)->id();
        $nueva = $request->input('categoria_id') === 'nueva';
        $paquete = $tipo === 'paquete';
        $hora = ['required', 'date_format:H:i'];
        // La clase ya tiene su horario y el paquete toma el de sus servicios: ninguno lleva horario especial.
        $especial = $paquete || $tipo === 'clase' ? 'ninguna' : $request->input('restriccion');
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'precio' => $paquete ? ['nullable'] : ['required', 'integer', 'min:0', 'max:99999999'],
            'duracion' => $paquete ? ['nullable'] : ['required', 'integer', 'min:5', 'max:1440'],
            'sesiones' => $tipo === 'sesiones' ? ['required', 'integer', 'min:2', 'max:100'] : ['nullable'],
            'capacidad' => $tipo === 'clase' ? ['required', 'integer', 'min:2', 'max:500'] : ['nullable'],
            'categoria_id' => $nueva ? ['required'] : ['required', 'integer', Rule::exists('categorias_servicios', 'id')->where('empresa_id', $empresa)],
            'categoria_nombre' => $nueva ? ['required', 'string', 'max:60', $this->categoriaUnica()] : ['nullable'],
            'profesionales' => ['array'],
            'profesionales.*' => ['integer'],
            'recursos' => ['array'],
            'recursos.*' => ['integer'],
            'horario_clase' => ['array', 'max:60'],
            'horario_clase.*.dia' => ['required', 'integer', 'between:1,7'],
            'horario_clase.*.hora' => $hora,
            'horario_clase.*.profesional_id' => ['nullable', 'integer'],
            'incluidos' => $paquete ? ['required', 'array', 'min:2', 'max:20'] : ['array', 'max:0'],
            'incluidos.*.servicio_id' => ['required', 'integer', 'distinct',
                Rule::exists('servicios', 'id')->where('empresa_id', $empresa)->where('tipo', 'servicio')],
            'incluidos.*.precio' => ['required', 'integer', 'min:0', 'max:99999999'],
            'paquete_modo' => $paquete ? ['required', Rule::in(['secuencial', 'paralelo'])] : ['nullable'],
            'restriccion' => ['nullable', Rule::in(['ninguna', 'rango', 'horas'])],
            // Por día, como AgendaPro: en `rango` cada día con sus horas; en `horas`, las horas y los días en que van.
            'restriccion_datos.semana' => $especial === 'rango' ? ['required', 'array', 'size:7'] : ['nullable'],
            'restriccion_datos.semana.*.dia' => ['required', 'integer', 'between:1,7', 'distinct'],
            'restriccion_datos.semana.*.activo' => ['required', 'boolean'],
            'restriccion_datos.semana.*.desde' => $hora,
            'restriccion_datos.semana.*.hasta' => $hora,
            'restriccion_datos.horas' => $especial === 'horas' ? ['required', 'array', 'min:1', 'max:48'] : ['nullable'],
            'restriccion_datos.horas.*' => ['date_format:H:i'],
            'restriccion_datos.dias' => $especial === 'horas' ? ['required', 'array', 'min:1'] : ['nullable'],
            'restriccion_datos.dias.*' => ['integer', 'between:1,7'],
            'en_linea' => ['boolean'],
            'mostrar_duracion' => ['boolean'],
            'mostrar_precio' => ['boolean'],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'pago' => ['required', Rule::in(Servicio::PAGOS)],
            'abono' => ['nullable', 'required_if:pago,abono', 'integer', 'min:1', ...($paquete ? [] : ['lte:precio'])],
            'imagenes' => ['array', 'max:'.self::MAX_IMAGENES],
            'imagenes.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'mantener' => ['array'],
            'mantener.*' => ['string'],
            'videollamada' => ['boolean'],
            'a_domicilio' => ['boolean'],
            'simultaneos' => ['nullable', 'integer', 'min:2', 'max:500'],
            'con_iva' => ['boolean'],
            'descanso' => ['nullable', 'integer', 'min:0', 'max:240'],
            'comision' => ['nullable', 'integer', 'min:0', $request->input('comision_tipo') === '%' ? 'max:100' : 'max:99999999'],
            'comision_tipo' => ['required', Rule::in(['%', '$'])],
        ], [
            'nombre.required' => 'Ponle nombre.',
            'precio.required' => 'Pon el precio (0 si es gratis).',
            'precio.integer' => 'Escribe el precio sin puntos ni decimales.',
            'duracion.required' => 'Pon cuántos minutos dura.',
            'duracion.min' => 'Dura al menos 5 minutos.',
            'duracion.max' => 'Dura como mucho un día (1.440 minutos).',
            'sesiones.required' => 'Pon cuántas sesiones incluye.',
            'sesiones.min' => 'Son al menos 2 sesiones; si es una, créalo como servicio.',
            'capacidad.required' => 'Pon cuántas personas caben en la clase.',
            'capacidad.min' => 'Una clase es para 2 personas o más.',
            'categoria_id.required' => 'Elige una categoría.',
            'categoria_nombre.required' => 'Ponle nombre a la categoría nueva.',
            'categoria_nombre.unique' => 'Ya tienes una categoría con ese nombre: elígela de la lista.',
            'horario_clase.*.hora.date_format' => 'Escribe la hora como 19:30.',
            'incluidos.required' => 'Agrega los servicios del paquete.',
            'incluidos.min' => 'Un paquete junta al menos 2 servicios.',
            'incluidos.*.servicio_id.distinct' => 'Ese servicio ya está en el paquete.',
            'incluidos.*.servicio_id.exists' => 'Solo van servicios normales: ni clases, ni con sesiones, ni otros paquetes.',
            'paquete_modo.required' => 'Elige si se hacen uno tras otro o a la vez.',
            'restriccion_datos.horas.required' => 'Agrega al menos una hora.',
            'restriccion_datos.dias.required' => 'Elige al menos un día.',
            'abono.required_if' => 'Pon cuánto se abona al reservar.',
            'abono.lte' => 'El abono no puede pasar del precio.',
            'imagenes.max' => 'Hasta 3 imágenes.',
            'imagenes.*.image' => 'Tiene que ser una imagen.',
            'imagenes.*.mimes' => 'Sube un JPG, PNG o WebP.',
            'imagenes.*.max' => 'Una imagen pesa más de 3 MB.',
            'simultaneos.min' => 'Pon 2 o más clientes a la vez.',
            'comision.max' => 'La comisión en % va de 0 a 100.',
        ]);

        // Solo los de esta empresa: un id ajeno se ignora.
        $profesionales = $paquete ? [] : Profesional::query()->whereKey($datos['profesionales'] ?? [])->pluck('id')->all();
        $recursos = $paquete ? [] : Recurso::query()->whereKey($datos['recursos'] ?? [])->pluck('id')->all();
        $incluidos = array_map(fn (array $i) => ['servicio_id' => (int) $i['servicio_id'], 'precio' => (int) $i['precio']], $datos['incluidos'] ?? []);
        if ($servicio && in_array($servicio->id, array_column($incluidos, 'servicio_id'), true)) {
            throw ValidationException::withMessages(['incluidos' => 'Un paquete no se incluye a sí mismo.']);
        }

        // El paquete cuesta la suma de sus precios y dura la suma (uno tras otro) o lo del más largo (a la vez).
        $precio = (int) ($datos['precio'] ?? 0);
        $duracion = (int) ($datos['duracion'] ?? 0);
        if ($paquete) {
            $duraciones = Servicio::query()->whereKey(array_column($incluidos, 'servicio_id'))->pluck('duracion')->all();
            $precio = array_sum(array_column($incluidos, 'precio'));
            $duracion = $datos['paquete_modo'] === 'paralelo' ? (int) max($duraciones) : (int) array_sum($duraciones);
            if (($datos['pago'] ?? 'no') === 'abono' && (int) ($datos['abono'] ?? 0) > $precio) {
                throw ValidationException::withMessages(['abono' => 'El abono no puede pasar del precio.']);
            }
        }

        $horarioClase = $tipo === 'clase'
            ? collect($datos['horario_clase'] ?? [])
                ->map(fn (array $h) => ['dia' => (int) $h['dia'], 'hora' => $h['hora'],
                    'profesional_id' => in_array((int) ($h['profesional_id'] ?? 0), $profesionales, true) ? (int) $h['profesional_id'] : null])
                ->unique(fn (array $h) => "{$h['dia']} {$h['hora']}")->sortBy(fn (array $h) => "{$h['dia']} {$h['hora']}")->values()->all()
            : null;
        $restriccion = $paquete || $tipo === 'clase' ? 'ninguna' : ($datos['restriccion'] ?? 'ninguna');
        $restriccionDatos = match ($restriccion) {
            'rango' => ['semana' => $this->semanaEspecial($datos['restriccion_datos']['semana'])],
            'horas' => [
                'horas' => collect($datos['restriccion_datos']['horas'])->unique()->sort()->values()->all(),
                'dias' => collect($datos['restriccion_datos']['dias'])->map(fn ($d) => (int) $d)->unique()->sort()->values()->all(),
            ],
            default => null,
        };

        $categoria = $nueva
            ? CategoriaServicio::create(['nombre' => trim($datos['categoria_nombre']), 'orden' => (int) CategoriaServicio::query()->max('orden') + 1])->id
            : (int) $datos['categoria_id'];
        $pago = $datos['pago'];

        return [
            'datos' => [
                'categoria_id' => $categoria,
                'nombre' => trim($datos['nombre']),
                'precio' => $precio,
                'duracion' => $duracion,
                'sesiones' => $tipo === 'sesiones' ? (int) $datos['sesiones'] : null,
                'capacidad' => $tipo === 'clase' ? (int) $datos['capacidad'] : null,
                'horario_clase' => $horarioClase,
                'paquete_modo' => $paquete ? $datos['paquete_modo'] : null,
                'restriccion' => $restriccion,
                'restriccion_datos' => $restriccionDatos,
                'en_linea' => $datos['en_linea'] ?? true,
                'mostrar_duracion' => $datos['mostrar_duracion'] ?? true,
                'mostrar_precio' => $datos['mostrar_precio'] ?? true,
                'descripcion' => filled($datos['descripcion'] ?? null) ? trim($datos['descripcion']) : null,
                'pago' => $pago,
                'abono' => $pago === 'abono' ? (int) $datos['abono'] : null,
                'videollamada' => ! $paquete && ($datos['videollamada'] ?? false),
                'a_domicilio' => ! $paquete && ($datos['a_domicilio'] ?? false),
                'simultaneos' => $tipo === 'servicio' ? ($datos['simultaneos'] ?? null) : null,
                'con_iva' => $datos['con_iva'] ?? false,
                'descanso' => $paquete ? 0 : (int) ($datos['descanso'] ?? 0),
                'comision' => $paquete ? 0 : (int) ($datos['comision'] ?? 0),
                'comision_tipo' => $datos['comision_tipo'],
            ],
            'profesionales' => $profesionales,
            'recursos' => $recursos,
            'incluidos' => $paquete ? $incluidos : [],
        ];
    }

    /**
     * La semana del horario especial: cada día abierto termina después de empezar y al menos uno queda abierto.
     *
     * @param  array<int, array<string, mixed>>  $semana
     * @return list<array{dia: int, activo: bool, desde: string, hasta: string}>
     */
    private function semanaEspecial(array $semana): array
    {
        try {
            $limpia = Semana::limpia($semana);
        } catch (ValidationException $e) {
            throw ValidationException::withMessages(collect($e->errors())
                ->mapWithKeys(fn ($m, $k) => ['restriccion_datos.semana.'.substr($k, strlen('horario.')) => $m])->all());
        }
        if (! collect($limpia)->contains('activo', true)) {
            throw ValidationException::withMessages(['restriccion_datos.semana' => 'Deja al menos un día con horario.']);
        }

        return $limpia;
    }

    /**
     * Las imágenes que quedan: las que ya tenía y siguen en `mantener`, más las nuevas, hasta 3. Las que salen se borran.
     *
     * @return list<string>
     */
    private function imagenes(Request $request, ?Servicio $servicio): array
    {
        $antes = $servicio->imagenes ?? [];
        $quedan = array_values(array_intersect($antes, (array) $request->input('mantener', [])));
        if (count($quedan) + count($request->file('imagenes', [])) > self::MAX_IMAGENES) {
            throw ValidationException::withMessages(['imagenes' => 'Hasta 3 imágenes: quita una antes de subir otra.']);
        }
        Storage::disk('public')->delete(array_values(array_diff($antes, $quedan)));
        foreach ($request->file('imagenes', []) as $archivo) {
            $quedan[] = $archivo->store('servicios', 'public');
        }

        return $quedan;
    }
}
