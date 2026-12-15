<?php

namespace App\Support\Conocimiento;

use App\Models\Fuente;
use App\Support\LectorDeSitio;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Smalot\PdfParser\Parser;
use Throwable;
use ZipArchive;

// Saca el texto de una fuente para que lo lean el agente y el armador de la ficha: lo escrito tal cual, el PDF
// con smalot/pdfparser, Word y Excel (.docx, .xlsx) abriendo su XML y la web bajando una sola página. Si no se
// puede, lanza `NoSePudoLeer` con un mensaje para la persona: qué pasó y qué hacer.
class LectorDeFuentes
{
    // Lo que se guarda de un documento largo: el agente lee después sólo un pedazo por turno.
    public const MAX_TEXTO = 60000;

    public function leer(Fuente $fuente): string
    {
        $texto = match (true) {
            $fuente->formato === 'escrito' => (string) $fuente->contenido,
            $fuente->formato === 'web' => $this->web((string) $fuente->url),
            $fuente->archivo !== null => $this->archivo($fuente),
            default => (string) $fuente->contenido,
        };
        $texto = trim(preg_replace("/[ \t]+/u", ' ', preg_replace("/\n{3,}/u", "\n\n", str_replace("\r", '', $texto)) ?? '') ?? '');

        return Str::limit($texto, self::MAX_TEXTO, '');
    }

    private function archivo(Fuente $fuente): string
    {
        $ruta = Storage::disk('local')->path((string) $fuente->archivo);
        if (! is_file($ruta)) {
            throw new NoSePudoLeer('No encontramos el archivo. Súbelo otra vez.');
        }

        $texto = match ($fuente->formato) {
            'pdf' => $this->pdf($ruta),
            'word' => $this->xmlDelZip($ruta, ['word/document.xml'], '</w:p>'),
            'excel' => $this->excel($ruta),
            default => (string) file_get_contents($ruta),
        };
        if (trim($texto) === '') {
            throw new NoSePudoLeer($fuente->formato === 'pdf'
                ? 'El PDF no trae texto: parece escaneado. Súbelo con texto o pega lo importante en un documento escrito.'
                : 'El archivo no trae texto que leer.');
        }

        return $texto;
    }

    private function pdf(string $ruta): string
    {
        try {
            return (new Parser)->parseFile($ruta)->getText();
        } catch (Throwable $e) {
            throw new NoSePudoLeer(Str::contains(Str::lower($e->getMessage()), ['secured', 'encrypt', 'password'])
                ? 'El PDF tiene clave. Súbelo sin clave o pega el texto en un documento escrito.'
                : 'No pudimos abrir el PDF. Súbelo otra vez o pega el texto en un documento escrito.');
        }
    }

    // Excel: los textos compartidos en orden de celda bastan para que el agente lea la planilla.
    private function excel(string $ruta): string
    {
        $zip = $this->zip($ruta);
        $compartidos = [];
        if (($xml = $zip->getFromName('xl/sharedStrings.xml')) !== false) {
            preg_match_all('/<si>(.*?)<\/si>/su', $xml, $m);
            $compartidos = array_map(fn ($si) => html_entity_decode(strip_tags($si), ENT_QUOTES | ENT_XML1), $m[1]);
        }
        $filas = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $nombre = (string) $zip->getNameIndex($i);
            if (! preg_match('#^xl/worksheets/sheet\d+\.xml$#', $nombre)) {
                continue;
            }
            preg_match_all('/<row[^>]*>(.*?)<\/row>/su', (string) $zip->getFromName($nombre), $rows);
            foreach ($rows[1] as $row) {
                preg_match_all('/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/su', $row, $celdas, PREG_SET_ORDER);
                $valores = array_map(function (array $c) use ($compartidos) {
                    $dentro = $c[2] ?? '';
                    // Con <v> manda el valor (una fórmula trae el resultado ahí); sin él, el texto en línea.
                    if (preg_match('/<v>(.*?)<\/v>/su', $dentro, $v)) {
                        return str_contains($c[1], 't="s"') ? ($compartidos[(int) $v[1]] ?? '') : html_entity_decode($v[1], ENT_QUOTES | ENT_XML1);
                    }

                    return html_entity_decode(strip_tags($dentro), ENT_QUOTES | ENT_XML1);
                }, $celdas);
                $filas[] = implode(' | ', array_filter($valores, fn ($v) => trim($v) !== ''));
            }
        }
        $zip->close();

        return implode("\n", array_filter($filas));
    }

    /** @param list<string> $partes */
    private function xmlDelZip(string $ruta, array $partes, string $finDeParrafo): string
    {
        $zip = $this->zip($ruta);
        $texto = '';
        foreach ($partes as $parte) {
            $xml = (string) $zip->getFromName($parte);
            $texto .= html_entity_decode(strip_tags(str_replace($finDeParrafo, "\n", $xml)), ENT_QUOTES | ENT_XML1);
        }
        $zip->close();

        return $texto;
    }

    private function zip(string $ruta): ZipArchive
    {
        $zip = new ZipArchive;
        if ($zip->open($ruta) !== true) {
            throw new NoSePudoLeer('No pudimos abrir el archivo. Si es .doc o .xls, guárdalo como .docx o .xlsx y súbelo otra vez.');
        }

        return $zip;
    }

    // Una sola página, con `LectorDeSitio`: no entra a direcciones internas ni privadas.
    private function web(string $url): string
    {
        $pagina = LectorDeSitio::leer($url, self::MAX_TEXTO);
        if ($pagina === null) {
            throw new NoSePudoLeer('No pudimos entrar a la página. Revisa que el link abra en tu navegador y que sea público.');
        }
        $texto = collect([$pagina['encabezado'] ?? $pagina['titulo'], $pagina['descripcion'], $pagina['texto']])->filter()->implode("\n\n");
        if (trim($pagina['texto']) === '') {
            throw new NoSePudoLeer('La página no trae texto que leer: puede que se arme con JavaScript. Pega lo importante en un documento escrito.');
        }

        return $texto;
    }
}
