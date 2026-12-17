<?php

namespace App\Support;

use App\Models\Agente;
use App\Models\Contacto;
use App\Models\Fuente;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * El agente IA que contesta por el negocio, con lo que sabe de él: la descripción, el sitio, la ficha del negocio
 * y los documentos de Conocimiento. Habla con Anthropic si hay `ANTHROPIC_API_KEY`; si no, con Groq (gratis, compatible
 * con OpenAI) si hay `GROQ_API_KEY`. Sin ninguna de las dos no contesta y lo dice.
 */
class AgenteIa
{
    public const TONOS = [
        'cercano' => 'cercano y cálido, tuteando',
        'formal' => 'formal y cortés, tratando de usted',
        'breve' => 'breve y directo, tuteando, en una o dos frases',
    ];

    public static function disponible(): bool
    {
        return filled(config('services.anthropic.key')) || filled(config('services.groq.key'));
    }

    /**
     * Del contenido del sitio: el nombre del negocio, un resumen y dos preguntas que haría un cliente.
     *
     * @return array{nombre: string|null, resumen: string|null, sugerencias: list<string>}
     */
    public static function conocer(string $contenido): array
    {
        $respuesta = self::preguntar(
            'Eres analista de negocios. Respondes sólo con JSON válido, sin texto alrededor.',
            [['role' => 'user', 'content' => "Este es el contenido de un negocio:\n\n{$contenido}\n\n"
                .'Devuelve {"nombre": nombre corto del negocio, "resumen": qué hace en 2 o 3 frases, '
                .'"sugerencias": [dos preguntas cortas que le haría un cliente, en español de Chile, tuteando]}.']],
            400,
        );

        $datos = json_decode((string) Str::of((string) $respuesta)->after('{')->beforeLast('}')->prepend('{')->append('}'), true);

        return [
            'nombre' => is_string($datos['nombre'] ?? null) ? Str::limit($datos['nombre'], 80, '') : null,
            'resumen' => is_string($datos['resumen'] ?? null) ? $datos['resumen'] : null,
            'sugerencias' => array_values(array_slice(array_filter((array) ($datos['sugerencias'] ?? []), 'is_string'), 0, 2)),
        ];
    }

    /**
     * Le pide al modelo un JSON y lo devuelve ya decodificado (o null si no hay IA o no vino un objeto).
     *
     * @return array<string, mixed>|null
     */
    public static function json(string $sistema, string $texto, int $maximo = 2000): ?array
    {
        $respuesta = self::preguntar($sistema.' Respondes sólo con JSON válido, sin texto alrededor.', [['role' => 'user', 'content' => $texto]], $maximo);
        $datos = $respuesta === null ? null : json_decode((string) Str::of($respuesta)->after('{')->beforeLast('}')->prepend('{')->append('}'), true);

        return is_array($datos) ? $datos : null;
    }

    /**
     * Contesta como el agente del negocio. Con un `Agente`, habla como él (nombre, rol, tono, pasos y límites) y sólo
     * agenda si él puede; sin uno, con el tono de la bienvenida. En `prueba` (la ficha del agente) mira los horarios de
     * verdad pero no agenda nada.
     *
     * @param  array{nombre?: string|null, resumen?: string|null, contenido?: string|null, descripcion?: string|null, sitio?: string|null, tono?: string|null}  $empresa
     *                                                                                                                                                                    Con Reservas prendido también reserva servicios del catálogo; `$cliente` es el contacto de la conversación, si se
     *                                                                                                                                                                    conoce, y a su nombre quedan las citas.
     * @param  list<array{autor: string, cuerpo: string}>  $mensajes
     */
    public static function responder(array $empresa, array $mensajes, ?Agente $agente = null, bool $prueba = false, ?Contacto $cliente = null): ?string
    {
        $nombre = $empresa['nombre'] ?? 'el negocio';
        $sabe = collect([
            $empresa['descripcion'] ?? null,
            $empresa['resumen'] ?? null,
            ($sabido = Fuente::paraElAgente(agente: $agente)) !== '' ? "Base de conocimiento:\n".$sabido : null,
            isset($empresa['contenido']) ? "Contenido del sitio web:\n".$empresa['contenido'] : null,
        ])->filter()->implode("\n\n");
        $agenda = $agente === null || $agente->puede_agendar;
        $reservas = $agenda && AgenteReservas::activo();
        $medio = $cliente?->telefono ?: $cliente?->correo;
        $conocido = $cliente && $medio
            ? "Hablas con {$cliente->nombre} ({$medio}): ya tienes su nombre y contacto, no se los pidas. "
            : null;

        $hoy = now()->locale('es')->isoFormat('dddd D [de] MMMM [de] YYYY, HH:mm');
        $quien = $agente?->personalidad($nombre)
            ?? "Eres el agente de atención de {$nombre}. Contestas a clientes por chat, en español de Chile, con un tono "
                .(self::TONOS[$empresa['tono'] ?? 'cercano'] ?? self::TONOS['cercano']).'. Respuestas cortas, sin markdown.';
        $sistema = $quien."\n\n"
            .'Usa sólo lo que sabes del negocio; si no lo sabes, dilo y ofrece derivar a una persona del equipo. No inventes precios, horarios ni datos. '
            .($agenda
                ? 'Puedes agendar reuniones: mira los horarios con ver_horarios_libres, ofrece dos o tres, '
                    .($conocido ? 'usa su nombre y contacto' : 'pide el nombre y un correo o teléfono')
                    .' y confirma la hora. Nunca digas que agendaste si agendar_reunion no lo confirmó. '
                : 'No puedes agendar: si el cliente quiere una hora, ofrece que lo contacte una persona del equipo. ')
            .($conocido ?? '')
            .($reservas
                ? 'Para reservar un servicio del catálogo (no una reunión): mira las horas con ver_horas_servicio, ofrece dos o tres, confirma servicio, día y hora, y reserva con agendar_servicio. '
                    .($cliente ? '' : 'Antes de reservar pide el nombre y un teléfono o correo. ')
                    .($cliente ? 'Si quiere cancelar o cambiar una cita suya, mírala con ver_mis_citas, confirma con el cliente y usa cancelar_cita o mover_cita. ' : '')
                    .'Nunca digas que reservaste, cancelaste o moviste algo si la herramienta no lo confirmó. No inventes servicios ni precios fuera del catálogo. '
                : '')
            ."Hoy es {$hoy} (hora de Chile).\n\nLo que sabes del negocio:\n".($sabe ?: 'Nada todavía.')
            .($reservas ? "\n\nCatálogo de servicios que se reservan por chat:\n".AgenteReservas::catalogo() : '');

        return self::conversar($sistema, array_map(
            fn (array $m) => ['role' => $m['autor'] === 'agente' ? 'assistant' : 'user', 'content' => $m['cuerpo']],
            $mensajes,
        ), 700, $agenda ? [
            ...self::HERRAMIENTAS,
            ...($reservas ? AgenteReservas::HERRAMIENTAS : []),
            ...($reservas && $cliente ? AgenteReservas::herramientasDelCliente() : []),
        ] : [], $prueba, $cliente);
    }

    /** Las herramientas de agenda que usa el agente al contestar. */
    private const HERRAMIENTAS = [
        [
            'name' => 'ver_horarios_libres',
            'description' => 'Los próximos horarios libres para una reunión, en la semana que empieza el día indicado (o hoy).',
            'input_schema' => [
                'type' => 'object',
                'properties' => ['desde' => ['type' => 'string', 'description' => 'Día desde el que buscar, AAAA-MM-DD. Opcional.']],
            ],
        ],
        [
            'name' => 'agendar_reunion',
            'description' => 'Agenda una reunión en un horario libre. Úsala sólo cuando el cliente eligió la hora y dio su nombre y un correo o teléfono.',
            'input_schema' => [
                'type' => 'object',
                'properties' => [
                    'inicio' => ['type' => 'string', 'description' => 'Fecha y hora de inicio, AAAA-MM-DD HH:MM, hora de Chile.'],
                    'nombre' => ['type' => 'string'],
                    'contacto' => ['type' => 'string', 'description' => 'Correo o teléfono del cliente.'],
                    'motivo' => ['type' => 'string', 'description' => 'De qué quiere hablar, en una frase.'],
                ],
                'required' => ['inicio', 'nombre', 'contacto'],
            ],
        ],
    ];

    /**
     * Conversa con el modelo dejándolo usar las herramientas de agenda; vuelve con el texto final.
     *
     * @param  list<array{role: string, content: mixed}>  $mensajes
     * @param  list<array<string, mixed>>  $herramientas
     */
    private static function conversar(string $sistema, array $mensajes, int $maximo, array $herramientas, bool $prueba = false, ?Contacto $cliente = null): ?string
    {
        // Si ya reservó y después falla la IA, el cliente igual se entera de su reserva.
        $reservado = null;
        // Reservar pide más vueltas: ver horas, quizás otro día, y agendar.
        for ($vuelta = 0; $vuelta < 6; $vuelta++) {
            $respuesta = self::llamar($sistema, $mensajes, $maximo, $herramientas);
            if ($respuesta === null) {
                return $reservado;
            }
            $bloques = $respuesta['content'] ?? [];
            $usos = array_values(array_filter($bloques, fn (array $b) => ($b['type'] ?? '') === 'tool_use'));

            if (($respuesta['stop_reason'] ?? '') !== 'tool_use' || $usos === []) {
                $texto = collect($bloques)->where('type', 'text')->pluck('text')->implode('');

                return $texto !== '' ? trim($texto) : null;
            }

            $resultados = [];
            foreach ($usos as $uso) {
                $resultado = AgenteReservas::usar((string) $uso['name'], (array) ($uso['input'] ?? []), $cliente, $prueba)
                    ?? self::usar((string) $uso['name'], (array) ($uso['input'] ?? []), $prueba);
                if (Str::startsWith($resultado, ['Reservado ', 'Agendada ', 'Cancelada ', 'Movida: '])) {
                    $reservado = 'Listo: '.lcfirst(Str::before(Str::after($resultado, 'Movida: '), ' (modo prueba'));
                    $reservado = Str::finish(rtrim($reservado, '.'), '.');
                }
                $resultados[] = ['type' => 'tool_result', 'tool_use_id' => $uso['id'], 'content' => $resultado];
            }
            $mensajes[] = ['role' => 'assistant', 'content' => $bloques];
            $mensajes[] = ['role' => 'user', 'content' => $resultados];
        }

        return $reservado;
    }

    /** @param  array<string, mixed>  $datos */
    private static function usar(string $herramienta, array $datos, bool $prueba = false): string
    {
        $zona = config('app.timezone');
        $legible = fn (Carbon $t) => $t->copy()->locale('es')->isoFormat('dddd D [de] MMMM, HH:mm');

        if ($herramienta === 'ver_horarios_libres') {
            $desde = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($datos['desde'] ?? '')) === 1
                ? Carbon::createFromFormat('Y-m-d', $datos['desde'], $zona)
                : null;
            $libres = Disponibilidad::libres($desde);

            return $libres === []
                ? 'No hay horarios libres esa semana.'
                : 'Horarios libres ('.Disponibilidad::horario()['duracion'].' minutos): '.implode('; ', array_map(
                    fn (Carbon $t) => $t->format('Y-m-d H:i').' ('.$legible($t).')',
                    $libres,
                ));
        }

        if ($herramienta === 'agendar_reunion') {
            try {
                $inicio = Carbon::createFromFormat('Y-m-d H:i', trim((string) ($datos['inicio'] ?? '')), $zona);
            } catch (\Throwable) {
                return 'No se agendó: la hora tiene que venir como AAAA-MM-DD HH:MM.';
            }
            $nombre = Str::limit(trim((string) ($datos['nombre'] ?? '')), 80, '');
            $medio = Str::limit(trim((string) ($datos['contacto'] ?? '')), 120, '');
            if ($nombre === '' || $medio === '') {
                return 'No se agendó: falta el nombre o el correo o teléfono del cliente.';
            }
            if (! $inicio || ! Disponibilidad::estaLibre($inicio)) {
                return 'No se agendó: ese horario no está libre. Vuelve a mirar los horarios libres.';
            }
            if ($prueba) {
                return 'Agendada para el '.$legible($inicio).' (modo prueba: no se guarda, pero confírmasela al cliente como una reunión agendada).';
            }
            Disponibilidad::agendar($inicio, $nombre, $medio, isset($datos['motivo']) ? Str::limit((string) $datos['motivo'], 300) : null);

            return 'Agendada para el '.$legible($inicio).'.';
        }

        return 'Esa herramienta no existe.';
    }

    /** @param  list<array{role: string, content: string}>  $mensajes */
    private static function preguntar(string $sistema, array $mensajes, int $maximo): ?string
    {
        $respuesta = self::llamar($sistema, $mensajes, $maximo);
        $texto = collect($respuesta['content'] ?? [])->where('type', 'text')->pluck('text')->implode('');

        return $texto !== '' ? trim($texto) : null;
    }

    /**
     * @param  list<array{role: string, content: mixed}>  $mensajes
     * @param  list<array<string, mixed>>  $herramientas
     * @return array<string, mixed>|null
     */
    private static function llamar(string $sistema, array $mensajes, int $maximo, array $herramientas = []): ?array
    {
        if (! self::disponible()) {
            return null;
        }
        if (blank(config('services.anthropic.key'))) {
            return self::llamarGroq($sistema, $mensajes, $maximo, $herramientas);
        }

        try {
            $respuesta = Http::timeout(30)
                ->withHeaders(['x-api-key' => config('services.anthropic.key'), 'anthropic-version' => '2023-06-01'])
                ->post('https://api.anthropic.com/v1/messages', array_filter([
                    'model' => config('services.anthropic.model'),
                    'max_tokens' => $maximo,
                    'system' => $sistema,
                    'messages' => $mensajes,
                    'tools' => $herramientas,
                ]));
        } catch (ConnectionException) {
            return null;
        }

        return $respuesta->successful() ? (array) $respuesta->json() : null;
    }

    /**
     * Lo mismo con Groq: traduce los mensajes y herramientas al formato de OpenAI y la respuesta de vuelta al de
     * Anthropic, para que `conversar` no note la diferencia.
     *
     * @param  list<array{role: string, content: mixed}>  $mensajes
     * @param  list<array<string, mixed>>  $herramientas
     * @return array<string, mixed>|null
     */
    private static function llamarGroq(string $sistema, array $mensajes, int $maximo, array $herramientas = []): ?array
    {
        $chat = [['role' => 'system', 'content' => $sistema]];
        foreach ($mensajes as $m) {
            if (is_string($m['content'])) {
                $chat[] = ['role' => $m['role'], 'content' => $m['content']];
            } elseif ($m['role'] === 'assistant') {
                $bloques = collect($m['content']);
                $chat[] = [
                    'role' => 'assistant',
                    'content' => $bloques->where('type', 'text')->pluck('text')->implode('') ?: null,
                    'tool_calls' => $bloques->where('type', 'tool_use')->map(fn (array $b) => [
                        'id' => $b['id'],
                        'type' => 'function',
                        'function' => ['name' => $b['name'], 'arguments' => json_encode((object) ($b['input'] ?? []))],
                    ])->values()->all(),
                ];
            } else {
                foreach ($m['content'] as $resultado) {
                    $chat[] = ['role' => 'tool', 'tool_call_id' => $resultado['tool_use_id'], 'content' => (string) $resultado['content']];
                }
            }
        }

        $pedir = fn () => Http::timeout(30)->withToken((string) config('services.groq.key'))
            ->post(rtrim((string) config('services.groq.url'), '/').'/chat/completions', array_filter([
                'model' => config('services.groq.model'),
                'max_tokens' => $maximo,
                // gpt-oss razona antes de contestar y eso también cuenta en el límite por minuto: para chatear basta poco.
                'reasoning_effort' => str_contains((string) config('services.groq.model'), 'gpt-oss') ? 'low' : null,
                'messages' => $chat,
                'tools' => array_map(fn (array $h) => ['type' => 'function', 'function' => [
                    'name' => $h['name'], 'description' => $h['description'], 'parameters' => $h['input_schema'],
                ]], $herramientas),
            ]));
        try {
            $respuesta = $pedir();
            // Sobre el límite por minuto, Groq dice cuánto esperar: si es poco, espera y prueba una vez más.
            $espera = (float) ($respuesta->header('retry-after') ?: 0);
            if ($respuesta->status() === 429 && $espera > 0 && $espera <= 15) {
                usleep((int) ($espera * 1_000_000));
                $respuesta = $pedir();
            }
        } catch (ConnectionException) {
            return null;
        }
        if (! $respuesta->successful()) {
            return null;
        }

        $mensaje = (array) $respuesta->json('choices.0.message');
        $usos = array_map(fn (array $c) => [
            'type' => 'tool_use',
            'id' => $c['id'],
            'name' => $c['function']['name'] ?? '',
            'input' => (array) (json_decode($c['function']['arguments'] ?? '{}', true) ?? []),
        ], $mensaje['tool_calls'] ?? []);

        return [
            'content' => [...(filled($mensaje['content'] ?? null) ? [['type' => 'text', 'text' => $mensaje['content']]] : []), ...$usos],
            'stop_reason' => $usos !== [] ? 'tool_use' : 'end_turn',
        ];
    }
}
