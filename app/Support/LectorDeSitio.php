<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Baja una página del sitio del negocio y deja sólo el texto. No sigue direcciones internas ni privadas
 * (ni al pedir ni al redirigir), para que nadie lo use para mirar dentro de la red del servidor.
 */
class LectorDeSitio
{
    /**
     * @return array{url: string, titulo: string|null, encabezado: string|null, descripcion: string|null, texto: string}|null
     */
    public static function leer(string $url, int $largo = 8000): ?array
    {
        if (! self::esPublico($url)) {
            return null;
        }

        $final = $url;
        try {
            $respuesta = Http::timeout(8)
                ->withHeaders(['User-Agent' => 'nuevo-crm/1.0 (+conocimiento)', 'Accept' => 'text/html'])
                ->withOptions(['allow_redirects' => [
                    'max' => 3,
                    'on_redirect' => function ($pedido, $respuesta, $destino) use (&$final) {
                        if (! self::esPublico((string) $destino)) {
                            throw new RuntimeException('Redirección a una dirección no pública.');
                        }
                        $final = (string) $destino;
                    },
                ]])
                ->get($url);
        } catch (ConnectionException|RuntimeException) {
            return null;
        }

        if (! $respuesta->successful()) {
            return null;
        }

        $html = Str::limit($respuesta->body(), 500_000, '');
        $meta = fn (string $nombre) => preg_match('/<meta[^>]+(?:name|property)=["\']'.preg_quote($nombre, '/').'["\'][^>]*content=["\']([^"\']*)["\']/i', $html, $m)
            ? self::limpiar($m[1]) : null;

        $titulo = $meta('og:site_name') ?: (preg_match('/<title[^>]*>(.*?)<\/title>/is', $html, $m) ? self::limpiar($m[1]) : null);
        $cuerpo = preg_replace('/<(script|style|noscript|svg|template)\b.*?<\/\1>/is', ' ', $html) ?? '';

        return [
            'url' => $final,
            'titulo' => $titulo ?: null,
            // El h1: muchos sitios repiten el mismo <title> en todas las páginas.
            'encabezado' => preg_match('/<h1\b[^>]*>(.*?)<\/h1>/is', $cuerpo, $m) ? (self::limpiar((string) preg_replace('/<[^>]+>/', ' ', $m[1])) ?: null) : null,
            'descripcion' => $meta('description') ?: $meta('og:description') ?: null,
            'texto' => Str::limit(self::limpiar(strip_tags($cuerpo)), $largo, ''),
        ];
    }

    public static function esPublico(string $url): bool
    {
        $partes = parse_url($url);
        if (! in_array($partes['scheme'] ?? null, ['http', 'https'], true) || empty($partes['host'])) {
            return false;
        }

        $ips = gethostbynamel($partes['host']) ?: [];

        return $ips !== [] && collect($ips)->every(
            fn (string $ip) => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false,
        );
    }

    private static function limpiar(string $texto): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', html_entity_decode($texto, ENT_QUOTES | ENT_HTML5)));
    }
}
