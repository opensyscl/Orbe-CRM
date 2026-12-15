<?php

namespace App\Support\Conocimiento;

use App\Models\FichaCampo;
use App\Models\Fuente;
use App\Support\AgenteIa;
use Illuminate\Support\Str;

/**
 * Lee el texto de un documento y llena la ficha del negocio. La IA sólo propone datos; acá se decide: no toca lo
 * confirmado ni lo que escribió la persona, no deja pasar montos y quita lo que este documento había puesto y ya no
 * dice. Lo que no deja pasar queda en `descartados`. Sin IA no hace nada.
 */
class ArmadorDeFicha
{
    public const MAX_DATOS = 12;

    // Lo que el modelo lee de un documento largo.
    private const MAX_LECTURA = 15000;

    private const ORDEN = ['baja' => 0, 'media' => 1, 'alta' => 2];

    public function armar(Fuente $fuente, string $texto): void
    {
        $ficha = FichaCampo::query()->get()->keyBy('clave');
        $propuesta = $this->proponer($texto, $ficha->map(fn (FichaCampo $c) => ['clave' => $c->clave, 'etiqueta' => $c->etiqueta, 'valor' => $c->valor])->values()->all());
        $this->guardar($fuente, $propuesta['datos']);
        $fuente->update(['descartados' => $propuesta['descartados'] ?: null]);
    }

    /**
     * Lo que la IA saca del texto, ya filtrado (sin montos, con clave y confianza), sin tocar la base.
     *
     * @param  list<array{clave: string, etiqueta: string, valor?: ?string}>  $ficha
     * @return array{datos: list<array{clave: string, etiqueta: string, valor: string, confianza: string}>, descartados: list<array{etiqueta: string, valor: string, motivo: string}>}
     */
    public function proponer(string $texto, array $ficha = []): array
    {
        $salida = AgenteIa::json(
            $this->instrucciones(array_map(fn (array $c) => ['clave' => $c['clave'], 'etiqueta' => $c['etiqueta'], 'valor' => $c['valor'] ?? null], $ficha)),
            "Documento:\n\n".Str::limit($texto, self::MAX_LECTURA, ''),
            2500,
        ) ?? [];

        $existentes = array_column($ficha, 'clave');
        $datos = [];
        $descartados = [];
        foreach (array_slice(array_filter((array) ($salida['datos'] ?? []), 'is_array'), 0, self::MAX_DATOS) as $dato) {
            $etiqueta = Str::limit(trim((string) ($dato['etiqueta'] ?? '')), 60, '');
            $valor = Str::limit(trim((string) ($dato['valor'] ?? '')), 500, '');
            if ($etiqueta === '' || $valor === '') {
                continue;
            }
            if (self::esMonto($valor)) {
                $descartados[] = ['etiqueta' => $etiqueta, 'valor' => $valor, 'motivo' => 'Los precios no van en la ficha: el agente no da montos que podrían cambiar.'];

                continue;
            }
            $clave = $this->clave((string) ($dato['clave'] ?? ''), $etiqueta, $existentes);
            if (isset($datos[$clave])) {
                continue;
            }
            $datos[$clave] = [
                'clave' => $clave,
                'etiqueta' => $etiqueta,
                'valor' => $valor,
                'confianza' => isset(self::ORDEN[$dato['confianza'] ?? '']) ? $dato['confianza'] : 'media',
            ];
        }

        return ['datos' => array_values($datos), 'descartados' => $descartados];
    }

    /**
     * Pasa a la ficha lo que propuso la fuente.
     *
     * @param  list<array{clave: string, etiqueta: string, valor: string, confianza: string}>  $datos
     */
    public function guardar(Fuente $fuente, array $datos): void
    {
        $ficha = FichaCampo::query()->get()->keyBy('clave');
        $tocados = [];
        foreach ($datos as $dato) {
            $clave = $dato['clave'];
            $etiqueta = $dato['etiqueta'];
            $valor = $dato['valor'];
            $confianza = isset(self::ORDEN[$dato['confianza']]) ? $dato['confianza'] : 'media';
            $campo = $ficha->get($clave);

            if ($campo && ! $this->puedeCambiar($campo, $fuente, $confianza)) {
                continue;
            }
            $campo = FichaCampo::query()->updateOrCreate(['clave' => $clave], [
                'etiqueta' => $campo->etiqueta ?? $etiqueta,
                'valor' => $valor,
                'fuente_id' => $fuente->id,
                'confianza' => $confianza,
                'confirmado' => false,
            ]);
            $ficha->put($clave, $campo);
            $tocados[] = $clave;
        }

        // Lo que esta fuente había puesto y ya no dice (la persona cambió el texto): fuera, salvo lo confirmado.
        FichaCampo::query()->where('fuente_id', $fuente->id)->where('confirmado', false)->whereNotIn('clave', $tocados)->delete();
    }

    // Vacío o puesto por una fuente con menos o igual confianza, sí; confirmado o escrito por la persona, no.
    private function puedeCambiar(FichaCampo $campo, Fuente $fuente, string $confianza): bool
    {
        if ($campo->confirmado || ($campo->valor !== null && $campo->fuente_id === null)) {
            return false;
        }
        if ($campo->valor === null || $campo->fuente_id === $fuente->id) {
            return true;
        }

        return self::ORDEN[$confianza] >= (self::ORDEN[$campo->confianza ?? 'baja'] ?? 0);
    }

    /** @param list<string> $existentes */
    private function clave(string $propuesta, string $etiqueta, array $existentes): string
    {
        $propuesta = Str::limit(Str::snake(Str::ascii(trim($propuesta))), 60, '');
        if (in_array($propuesta, $existentes, true)) {
            return $propuesta;
        }

        return Str::limit(Str::snake(Str::ascii(preg_replace('/[^\pL\pN ]+/u', ' ', $etiqueta) ?? '')), 60, '') ?: 'dato_'.Str::random(6);
    }

    // Un precio escrito en el documento: «$13.900», «13.900 pesos», «2 UF».
    public static function esMonto(string $texto): bool
    {
        return (bool) preg_match('/\$\s?\d|\b\d[\d.,]*\s?(clp|pesos|uf|usd)\b/iu', $texto);
    }

    /** @param list<array{clave: string, etiqueta: string, valor: ?string}> $ficha */
    private function instrucciones(array $ficha): string
    {
        $max = self::MAX_DATOS;
        $json = (string) json_encode($ficha, JSON_UNESCAPED_UNICODE);

        return <<<TXT
        Lees un documento de un negocio y sacas datos para su ficha: lo que un cliente podría preguntar por chat o correo. Por ejemplo: qué vende, a quién, horario de atención, cobertura o
        zonas, cómo se reserva, formas de pago, mínimos, plazos de entrega, cambios y devoluciones, contacto.
        Reglas:
        - Hasta {$max} datos. Cada valor en una o dos frases, en español de Chile, como lo dice el documento. No inventes ni completes.
        - No saques precios ni montos.
        - Si un dato es uno de los que ya tiene la ficha, usa su misma clave. Si es nuevo, clave en snake_case y una etiqueta corta (1 a 4 palabras).
        - Confianza: alta si el documento lo dice claro, media si hay que interpretarlo, baja si es dudoso.
        - Si el documento no trae nada útil, devuelve la lista vacía.
        Devuelve {"datos": [{"clave", "etiqueta", "valor", "confianza"}]}.
        Ficha de ahora (JSON): {$json}
        TXT;
    }
}
