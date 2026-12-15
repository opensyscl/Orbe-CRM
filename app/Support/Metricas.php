<?php

namespace App\Support;

use App\Enums\AutorMensaje;
use App\Enums\Desenlace;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Los números de la bandeja para Inicio e Informes. Todo sale de conversaciones y mensajes:
 * cuándo empezó cada una, cuándo se respondió por primera vez y cuándo se resolvió.
 */
class Metricas
{
    /** Cuántas barras lleva cada rango: un día por barra en 7 días, tres en 30. */
    private const BARRAS = [7 => 7, 30 => 10, 90 => 9];

    private CarbonImmutable $fin;

    private CarbonImmutable $inicio;

    private CarbonImmutable $inicioPrevio;

    /** @var Collection<int, object{id: int, canal: string, user_id: int|null, etiquetas: string|null, created_at: string, resuelta_at: string|null, primer_contacto: string|null, primera_respuesta: string|null, con_equipo: int}> */
    private Collection $filas;

    /** @var Collection<int, object{monto: int, cerrado_at: string}>|null */
    private ?Collection $ganados = null;

    public function __construct(private readonly int $dias)
    {
        $this->fin = CarbonImmutable::now()->endOfDay();
        $this->inicio = $this->fin->subDays($dias)->addSecond();
        $this->inicioPrevio = $this->inicio->subDays($dias);
        $this->filas = $this->cargar();
    }

    /**
     * Las tarjetas de Inicio (y de Informes, que además lleva Resueltas).
     *
     * @return list<array<string, mixed>>
     */
    public function tarjetas(bool $conResueltas = false): array
    {
        $previo = $this->dias === 7 ? 'la semana pasada' : "los {$this->dias} días anteriores";
        $actual = $this->delRango($this->inicio, $this->fin);
        $antes = $this->delRango($this->inicioPrevio, $this->inicio->subSecond());

        $tiempo = $this->mediana($this->esperas($actual));
        $tiempoAntes = $this->mediana($this->esperas($antes));
        $sinEquipo = $this->sinEquipo($this->resueltasEn($this->inicio, $this->fin));
        $sinEquipoAntes = $this->sinEquipo($this->resueltasEn($this->inicioPrevio, $this->inicio->subSecond()));
        $resueltas = $this->resueltasEn($this->inicio, $this->fin)->count();
        $ganados = $this->ganadosEn($this->inicio, $this->fin);
        $ganadosAntes = $this->ganadosEn($this->inicioPrevio, $this->inicio->subSecond());

        $tarjetas = [
            $this->tarjeta('conversaciones', 'Conversaciones', 'conteo', (string) $actual->count(),
                previo: $antes->count().' '.$previo,
                barras: $this->barras(fn ($a, $b) => $this->delRango($a, $b)->count())),
            $this->tarjeta('respuesta', 'Tiempo de respuesta', 'tiempo', $tiempo === null ? '—' : self::duracion($tiempo),
                sub: 'mediana de la primera respuesta',
                previo: $tiempoAntes === null ? null : self::duracion($tiempoAntes).' '.$previo,
                barras: $this->barras(fn ($a, $b) => $this->mediana($this->esperas($this->delRango($a, $b))))),
            $this->tarjeta('sin-equipo', 'Sin el equipo', 'porcentaje', $sinEquipo === null ? '—' : self::porcentaje($sinEquipo),
                sub: 'resueltas sin que respondiera una persona',
                previo: $sinEquipoAntes === null ? null : self::porcentaje($sinEquipoAntes).' '.$previo,
                barras: $this->barras(fn ($a, $b) => $this->sinEquipo($this->resueltasEn($a, $b)))),
            $this->tarjeta('ganados', 'Ganados', 'dinero', self::pesos((int) $ganados->sum('monto')),
                sub: $ganados->count() === 1 ? '1 negocio' : "{$ganados->count()} negocios",
                previo: self::pesos((int) $ganadosAntes->sum('monto')).' '.$previo,
                barras: $this->barras(fn ($a, $b) => (int) $this->ganadosEn($a, $b)->sum('monto'))),
        ];

        if ($conResueltas) {
            array_splice($tarjetas, 3, 0, [$this->tarjeta('resueltas', 'Resueltas', 'conteo', (string) $resueltas,
                sub: $actual->count() > 0 ? self::porcentaje($resueltas / max($actual->count(), 1)).' de las que entraron' : null,
                previo: $this->resueltasEn($this->inicioPrevio, $this->inicio->subSecond())->count().' '.$previo,
                barras: $this->barras(fn ($a, $b) => $this->resueltasEn($a, $b)->count()))]);
        }

        return $tarjetas;
    }

    /** @return Collection<int, object{monto: int, cerrado_at: string}> Los negocios ganados entre $desde y $hasta. */
    private function ganadosEn(CarbonImmutable $desde, CarbonImmutable $hasta): Collection
    {
        $this->ganados ??= DB::table('negocios')
            ->join('etapas', 'etapas.id', '=', 'negocios.etapa_id')
            ->where('negocios.empresa_id', app(EmpresaActual::class)->id())
            ->where('etapas.desenlace', Desenlace::Ganado->value)
            ->where('negocios.cerrado_at', '>=', $this->inicioPrevio)
            ->get(['negocios.monto', 'negocios.cerrado_at']);

        return $this->ganados->filter(fn ($n) => $n->cerrado_at >= $desde->toDateTimeString() && $n->cerrado_at <= $hasta->toDateTimeString());
    }

    /**
     * Lo de Informes: el total, por canal, por persona del equipo y por etiqueta.
     *
     * @param  array<int, string>  $nombres  id => nombre del equipo
     * @return array<string, mixed>
     */
    public function informe(array $nombres): array
    {
        $actual = $this->delRango($this->inicio, $this->fin);
        $resueltas = $this->resueltasEn($this->inicio, $this->fin);

        $fila = fn (Collection $entraron, Collection $cerradas) => [
            'conversaciones' => $entraron->count(),
            'resueltas' => $cerradas->count(),
            'respuesta' => $this->mediana($this->esperas($entraron)),
        ];

        $canales = $actual->groupBy('canal')->map(fn ($grupo, $canal) => ['canal' => $canal]
            + $fila($grupo, $resueltas->where('canal', $canal)))->sortByDesc('conversaciones')->values()->all();

        $personas = collect($nombres)->map(fn ($nombre, $id) => ['id' => $id, 'nombre' => $nombre]
            + $fila($actual->where('user_id', $id), $resueltas->where('user_id', $id)))
            ->push(['id' => null, 'nombre' => 'Sin asignar']
                + $fila($actual->whereNull('user_id'), $resueltas->whereNull('user_id')))
            ->filter(fn ($p) => $p['conversaciones'] > 0 || $p['resueltas'] > 0)
            ->sortByDesc('conversaciones')->values()->all();

        $etiquetas = $actual->flatMap(fn ($c) => json_decode($c->etiquetas ?? '[]', true) ?: [])
            ->countBy()->sortDesc()->take(8)
            ->map(fn ($n, $etiqueta) => ['etiqueta' => $etiqueta, 'conversaciones' => $n])->values()->all();

        return [
            'tarjetas' => $this->tarjetas(conResueltas: true),
            'dias' => $this->serie(),
            'canales' => $canales,
            'personas' => $personas,
            'etiquetas' => $etiquetas,
        ];
    }

    /** @return list<array{fecha: string, entraron: int, resueltas: int}> Un punto por día del rango. */
    private function serie(): array
    {
        $serie = [];
        for ($dia = $this->inicio->startOfDay(); $dia <= $this->fin; $dia = $dia->addDay()) {
            $serie[] = [
                'fecha' => $dia->toDateString(),
                'entraron' => $this->delRango($dia, $dia->endOfDay())->count(),
                'resueltas' => $this->resueltasEn($dia, $dia->endOfDay())->count(),
            ];
        }

        return $serie;
    }

    /** @return Collection<int, object> */
    private function cargar(): Collection
    {
        $publicos = fn ($q, string $autor) => $q->selectRaw('min(created_at)')->from('mensajes')
            ->whereColumn('mensajes.conversacion_id', 'conversaciones.id')->where('privado', false)->where('autor', $autor);

        return DB::table('conversaciones')
            ->where('empresa_id', app(EmpresaActual::class)->id())
            ->select('id', 'canal', 'user_id', 'etiquetas', 'created_at', 'resuelta_at')
            ->selectSub(fn ($q) => $publicos($q, AutorMensaje::Contacto->value), 'primer_contacto')
            ->selectSub(fn ($q) => $q->selectRaw('min(created_at)')->from('mensajes')
                ->whereColumn('mensajes.conversacion_id', 'conversaciones.id')->where('privado', false)
                ->whereIn('autor', [AutorMensaje::Agente->value, AutorMensaje::Bot->value]), 'primera_respuesta')
            ->selectSub(fn ($q) => $q->selectRaw('count(*) > 0')->from('mensajes')
                ->whereColumn('mensajes.conversacion_id', 'conversaciones.id')->where('privado', false)
                ->where('autor', AutorMensaje::Agente->value), 'con_equipo')
            ->where(fn ($q) => $q->where('created_at', '>=', $this->inicioPrevio)
                ->orWhere('resuelta_at', '>=', $this->inicioPrevio))
            ->get();
    }

    /** @return Collection<int, object> Las que empezaron entre $desde y $hasta. */
    private function delRango(CarbonImmutable $desde, CarbonImmutable $hasta): Collection
    {
        return $this->filas->filter(fn ($c) => $c->created_at >= $desde->toDateTimeString() && $c->created_at <= $hasta->toDateTimeString());
    }

    /** @return Collection<int, object> */
    private function resueltasEn(CarbonImmutable $desde, CarbonImmutable $hasta): Collection
    {
        return $this->filas->filter(fn ($c) => $c->resuelta_at !== null
            && $c->resuelta_at >= $desde->toDateTimeString() && $c->resuelta_at <= $hasta->toDateTimeString());
    }

    /**
     * Segundos entre el primer mensaje del contacto y la primera respuesta (del equipo o del bot).
     *
     * @param  Collection<int, object>  $conversaciones
     * @return list<int>
     */
    private function esperas(Collection $conversaciones): array
    {
        return $conversaciones
            ->filter(fn ($c) => $c->primer_contacto !== null && $c->primera_respuesta !== null && $c->primera_respuesta >= $c->primer_contacto)
            ->map(fn ($c) => CarbonImmutable::parse($c->primer_contacto)->diffInSeconds(CarbonImmutable::parse($c->primera_respuesta)))
            ->map(fn ($s) => (int) $s)->values()->all();
    }

    /** @param  list<int>  $valores */
    private function mediana(array $valores): ?float
    {
        if ($valores === []) {
            return null;
        }
        sort($valores);
        $medio = intdiv(count($valores), 2);

        return count($valores) % 2 ? (float) $valores[$medio] : ($valores[$medio - 1] + $valores[$medio]) / 2;
    }

    /** @param  Collection<int, object>  $resueltas  Fracción de 0 a 1, o null si no se resolvió ninguna. */
    private function sinEquipo(Collection $resueltas): ?float
    {
        return $resueltas->isEmpty() ? null : $resueltas->filter(fn ($c) => ! $c->con_equipo)->count() / $resueltas->count();
    }

    /**
     * Las barras de una tarjeta, de 0 a 1 respecto a la más alta. Un tramo sin dato queda en null.
     *
     * @param  callable(CarbonImmutable, CarbonImmutable): (int|float|null)  $valor
     * @return list<float|null>
     */
    private function barras(callable $valor): array
    {
        $cantidad = self::BARRAS[$this->dias] ?? 7;
        $largo = intdiv($this->dias, $cantidad);
        $valores = [];
        for ($i = 0; $i < $cantidad; $i++) {
            $hasta = $this->fin->subDays($largo * ($cantidad - 1 - $i));
            $valores[] = $valor($hasta->subDays($largo)->addSecond(), $hasta);
        }
        $tope = max(array_map(fn ($v) => $v ?? 0, $valores)) ?: 1;

        return array_map(fn ($v) => $v === null ? null : round($v / $tope, 3), $valores);
    }

    /**
     * @param  list<float|null>  $barras
     * @return array<string, mixed>
     */
    private function tarjeta(string $id, string $titulo, string $modo, string $valor, array $barras, ?string $sub = null, ?string $previo = null): array
    {
        return compact('id', 'titulo', 'modo', 'valor', 'sub', 'previo', 'barras');
    }

    public static function duracion(float $segundos): string
    {
        return match (true) {
            $segundos < 60 => self::numero($segundos).' s',
            $segundos < 3600 => self::numero($segundos / 60).' min',
            $segundos < 86400 => self::numero($segundos / 3600).' h',
            default => self::numero($segundos / 86400).' d',
        };
    }

    /** $1.250.000 */
    public static function pesos(int $monto): string
    {
        return '$'.number_format($monto, 0, ',', '.');
    }

    public static function porcentaje(float $fraccion): string
    {
        return round($fraccion * 100).' %';
    }

    private static function numero(float $n): string
    {
        return $n >= 10 ? (string) (int) round($n) : str_replace('.', ',', (string) round($n, 1));
    }
}
