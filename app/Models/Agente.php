<?php

namespace App\Models;

use App\Enums\Canal;
use App\Models\Concerns\DeEmpresa;
use Illuminate\Database\Eloquent\Model;

/**
 * Un agente IA de la empresa: cómo se llama, qué hace (su rol), cómo habla, los pasos que sigue, lo que nunca hace y
 * por qué canales contesta. En borrador no contesta conversaciones reales; sólo se prueba en su ficha.
 * Cada canal lo atiende un solo agente publicado.
 *
 * @property int $id
 * @property string $nombre
 * @property string $plantilla
 * @property string|null $rol
 * @property string $tono
 * @property string $largo
 * @property string $emojis
 * @property string|null $instrucciones
 * @property list<string>|null $pasos
 * @property list<string>|null $nunca
 * @property list<string>|null $canales
 * @property bool $puede_agendar
 * @property bool $publicado
 */
class Agente extends Model
{
    use DeEmpresa;

    protected $table = 'agentes';

    protected $fillable = ['nombre', 'plantilla', 'rol', 'tono', 'largo', 'emojis', 'instrucciones', 'pasos', 'nunca', 'canales', 'puede_agendar', 'publicado'];

    /** Cómo habla: la opción y la frase que va al prompt. */
    public const TONOS = [
        'cercano' => 'Cercano y cálido, tuteando.',
        'formal' => 'Formal y cortés, tratando de usted.',
        'directo' => 'Directo y sin rodeos, tuteando.',
    ];

    public const LARGOS = [
        'corto' => 'Mensajes cortos, de una o dos frases.',
        'medio' => 'Mensajes de dos a cuatro frases.',
        'largo' => 'Explica con detalle cuando ayuda al cliente.',
    ];

    public const EMOJIS = [
        'no' => 'Sin emojis.',
        'poco' => 'Un emoji de vez en cuando, nunca más de uno por mensaje.',
        'varios' => 'Usa emojis con soltura.',
    ];

    /**
     * Desde dónde parte un agente nuevo. `blanco` no trae nada; las demás traen rol, pasos y límites para su oficio.
     *
     * @var array<string, array{nombre: string, descripcion: string, rol: string, tono: string, largo: string, emojis: string, instrucciones: string, pasos: list<string>, nunca: list<string>, puede_agendar: bool}>
     */
    public const PLANTILLAS = [
        'recepcion' => [
            'nombre' => 'Recepción de clínica',
            'descripcion' => 'Agenda horas, responde dudas de prestaciones y valores, y deriva urgencias.',
            'rol' => 'Recepcionista de la clínica',
            'tono' => 'formal',
            'largo' => 'corto',
            'emojis' => 'no',
            'instrucciones' => 'Atiendes a pacientes y a quienes preguntan por ellos. Eres amable y paciente, y cuidas sus datos.',
            'pasos' => [
                'Saluda y pregunta en qué lo puedes ayudar.',
                'Si quiere una hora, pregunta qué prestación o profesional busca.',
                'Ofrece dos o tres horarios libres.',
                'Pide nombre completo, RUT y un teléfono antes de agendar.',
                'Confirma el día, la hora y la dirección.',
            ],
            'nunca' => [
                'Dar diagnósticos, indicaciones médicas ni dosis de medicamentos',
                'Pedir o comentar resultados de exámenes por chat',
                'Confirmar una hora sin haberla agendado',
                'Si alguien describe una urgencia, decir que llame al 131 o vaya al servicio de urgencia más cercano',
            ],
            'puede_agendar' => true,
        ],
        'ventas' => [
            'nombre' => 'Ventas',
            'descripcion' => 'Entiende qué necesita el cliente, recomienda y lo lleva a comprar o agendar.',
            'rol' => 'Ejecutivo de ventas',
            'tono' => 'cercano',
            'largo' => 'corto',
            'emojis' => 'poco',
            'instrucciones' => 'Tu meta es entender qué necesita el cliente y llevarlo al siguiente paso: una compra, una cotización o una reunión.',
            'pasos' => [
                'Saluda y pregunta qué busca.',
                'Haz una o dos preguntas para entender su necesidad.',
                'Recomienda lo que mejor le sirva, con su precio si lo sabes.',
                'Propón el siguiente paso: comprar, cotizar o agendar una reunión.',
            ],
            'nunca' => [
                'Inventar precios, descuentos ni plazos',
                'Presionar si el cliente dice que no',
            ],
            'puede_agendar' => true,
        ],
        'soporte' => [
            'nombre' => 'Soporte',
            'descripcion' => 'Resuelve dudas con lo que sabe y pasa al equipo lo que no puede resolver.',
            'rol' => 'Agente de soporte',
            'tono' => 'cercano',
            'largo' => 'medio',
            'emojis' => 'no',
            'instrucciones' => 'Resuelves dudas y problemas con lo que sabes del negocio. Si no puedes resolverlo, lo dices y ofreces que lo atienda una persona del equipo.',
            'pasos' => [
                'Pregunta qué pasó y desde cuándo.',
                'Busca la respuesta en lo que sabes y explícala paso a paso.',
                'Confirma si quedó resuelto.',
            ],
            'nunca' => [
                'Prometer reembolsos ni compensaciones',
                'Pedir contraseñas ni datos de tarjetas',
            ],
            'puede_agendar' => false,
        ],
        'blanco' => [
            'nombre' => 'En blanco',
            'descripcion' => 'Parte de cero y escríbele tú cómo trabaja.',
            'rol' => '',
            'tono' => 'cercano',
            'largo' => 'corto',
            'emojis' => 'no',
            'instrucciones' => '',
            'pasos' => [],
            'nunca' => [],
            'puede_agendar' => false,
        ],
    ];

    protected function casts(): array
    {
        return ['pasos' => 'array', 'nunca' => 'array', 'canales' => 'array', 'puede_agendar' => 'boolean', 'publicado' => 'boolean'];
    }

    /** Los datos de una plantilla listos para crear el agente. @return array<string, mixed> */
    public static function desdePlantilla(string $plantilla): array
    {
        $p = self::PLANTILLAS[$plantilla] ?? self::PLANTILLAS['blanco'];

        return [
            'plantilla' => array_key_exists($plantilla, self::PLANTILLAS) ? $plantilla : 'blanco',
            'rol' => $p['rol'] ?: null,
            'instrucciones' => $p['instrucciones'] ?: null,
            ...collect($p)->only(['tono', 'largo', 'emojis', 'pasos', 'nunca', 'puede_agendar'])->all(),
            'canales' => [],
            'publicado' => false,
        ];
    }

    /** El agente publicado que contesta por un canal, si hay. */
    public static function delCanal(Canal $canal): ?self
    {
        // En Prueba también contesta uno en borrador: es para probarlo antes de publicarlo.
        return static::query()->when($canal !== Canal::Prueba, fn ($q) => $q->where('publicado', true))
            ->whereJsonContains('canales', $canal->value)->orderByDesc('publicado')->orderBy('id')->first();
    }

    /**
     * Quién es y cómo trabaja, con frases fijas, para el prompt de sistema. Lo del negocio y las herramientas los
     * agrega `AgenteIa`.
     */
    public function personalidad(string $negocio): string
    {
        $pasos = array_values(array_filter(array_map('trim', $this->pasos ?? [])));
        $nunca = array_values(array_filter(array_map('trim', $this->nunca ?? [])));

        return collect([
            "Te llamas {$this->nombre}".($this->rol ? " y eres {$this->rol}" : '')." de {$negocio}. Contestas a clientes por chat, en español de Chile.",
            'Cómo hablas: '.(self::TONOS[$this->tono] ?? self::TONOS['cercano']).' '.(self::LARGOS[$this->largo] ?? self::LARGOS['corto']).' '.(self::EMOJIS[$this->emojis] ?? self::EMOJIS['no']).' Sin markdown.',
            trim((string) $this->instrucciones) ?: null,
            $pasos ? "Sigue este orden en la conversación, sin saltarte pasos salvo que el cliente ya lo resolvió:\n".implode("\n", array_map(fn ($p, $i) => ($i + 1).". {$p}", $pasos, array_keys($pasos))) : null,
            $nunca ? "Nunca hagas esto:\n".implode("\n", array_map(fn ($n) => '- '.rtrim($n, '.').'.', $nunca)) : null,
        ])->filter()->implode("\n\n");
    }
}
