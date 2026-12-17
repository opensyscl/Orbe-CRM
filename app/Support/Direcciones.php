<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Sugerencias de dirección mientras se escribe (como el buscador de Google en AgendaPro), con Photon: el buscador
 * libre sobre OpenStreetMap, sin clave. Prefiere lo cercano a Santiago. Si no responde, no hay sugerencias y se
 * escribe a mano.
 */
class Direcciones
{
    /** @return list<string> */
    public static function buscar(string $texto): array
    {
        $texto = trim($texto);
        if (mb_strlen($texto) < 4) {
            return [];
        }

        return Cache::remember('direcciones:'.md5(mb_strtolower($texto)), now()->addDay(), function () use ($texto) {
            try {
                $r = Http::timeout(4)->acceptJson()->withUserAgent('OrbeCRM/1.0')
                    ->get('https://photon.komoot.io/api/', ['q' => $texto, 'limit' => 6, 'lat' => -33.45, 'lon' => -70.66]);
            } catch (Throwable) {
                return [];
            }

            return collect($r->json('features') ?? [])
                ->map(fn (array $f) => self::texto($f['properties'] ?? []))
                ->filter()
                ->unique()
                ->values()
                ->all();
        });
    }

    /** «Avenida Providencia 1234, Providencia, Región Metropolitana de Santiago, Chile». */
    private static function texto(array $p): ?string
    {
        $calle = isset($p['street']) ? trim($p['street'].' '.($p['housenumber'] ?? '')) : ($p['name'] ?? null);
        if (! $calle) {
            return null;
        }

        return collect([$calle, $p['city'] ?? $p['district'] ?? null, $p['state'] ?? null, $p['country'] ?? null])
            ->filter()->unique()->implode(', ');
    }
}
