<?php

namespace Database\Seeders;

use App\Enums\AutorMensaje;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Conversaciones de ejemplo de una empresa de eventos y cócteles. Vuelve a empezar cada vez que corre.
 */
class BandejaSeeder extends Seeder
{
    public function run(): void
    {
        $yo = User::where('email', 'ti@wasin.ai')->first() ?? User::query()->orderBy('id')->firstOrFail();
        $camila = User::firstOrCreate(
            ['email' => 'camila@nuevo-crm.test'],
            ['name' => 'Camila Fuentes', 'password' => Str::password(32), 'email_verified_at' => now()],
        );

        DB::transaction(function () use ($yo, $camila) {
            Contacto::query()->delete();

            foreach ($this->conversaciones() as $i => $datos) {
                $contacto = Contacto::create($datos['contacto']);
                $agente = match ($datos['agente']) {
                    'yo' => $yo,
                    'camila' => $camila,
                    default => null,
                };

                $conversacion = Conversacion::create([
                    'contacto_id' => $contacto->id,
                    'canal' => $datos['canal'],
                    'estado' => $datos['estado'] ?? 'abierta',
                    'user_id' => $agente?->id,
                    'equipo' => $datos['equipo'] ?? 'Ventas',
                    'prioridad' => $datos['prioridad'] ?? null,
                    'etiquetas' => $datos['etiquetas'] ?? [],
                    'no_leidos' => $datos['no_leidos'] ?? 0,
                    'resuelta_at' => ($datos['estado'] ?? null) === 'resuelta' ? now()->subMinutes($datos['hace']) : null,
                ]);

                $minutos = count($datos['mensajes']) * 4;
                // La conversación empieza con su primer mensaje, para que Inicio e Informes cuadren.
                $conversacion->created_at = now()->subMinutes($minutos - 4 + ($datos['hace'] ?? $i * 37));
                foreach ($datos['mensajes'] as [$autor, $cuerpo]) {
                    $minutos -= 4;
                    $privado = $autor === 'nota';
                    $esEquipo = $autor === 'agente' || $privado;
                    $cuando = now()->subMinutes($minutos + ($datos['hace'] ?? $i * 37));
                    $conversacion->mensajes()->create([
                        'autor' => $autor === 'bot' ? AutorMensaje::Bot : ($esEquipo ? AutorMensaje::Agente : AutorMensaje::Contacto),
                        'user_id' => $esEquipo ? ($agente ?? $yo)->id : null,
                        'cuerpo' => $cuerpo,
                        'privado' => $privado,
                        'leido_at' => $esEquipo ? $cuando->copy()->addMinutes(2) : null,
                        'created_at' => $cuando,
                        'updated_at' => $cuando,
                    ]);
                    $conversacion->ultimo_mensaje_at = $cuando;
                }
                $conversacion->save();
            }
        });
    }

    /** @return list<array<string, mixed>> */
    private function conversaciones(): array
    {
        return [
            [
                'contacto' => ['nombre' => 'Diego Rojas', 'cargo' => 'Jefe de Personas', 'empresa' => 'Constructora Andes', 'correo' => 'diego.rojas@constructoraandes.cl', 'telefono' => '+56 9 8123 4567', 'ubicacion' => 'Las Condes, Santiago', 'atributos' => ['Tipo de evento' => 'Cóctel de fin de año', 'Invitados' => '20', 'Presupuesto' => '$600.000']],
                'canal' => 'whatsapp', 'agente' => 'yo', 'prioridad' => 'alta', 'etiquetas' => ['cóctel', 'empresa'], 'no_leidos' => 2, 'hace' => 3,
                'mensajes' => [
                    ['contacto', 'Hola, buenas tardes'],
                    ['contacto', 'quiero un cóctel para 20 personas'],
                    ['bot', 'Hola Diego, gracias por escribirnos. ¿Para qué fecha y en qué comuna sería el evento?'],
                    ['contacto', 'Sería el viernes 19 en nuestras oficinas de Las Condes, después de las 18:00'],
                    ['nota', 'Es el mismo cliente del almuerzo de agosto. Ofrecer el menú de cóctel premium.'],
                    ['agente', 'Perfecto, Diego. Te armo una propuesta con cóctel frío y caliente para 20 personas. ¿Tienen alguna restricción alimentaria?'],
                    ['contacto', 'Dos vegetarianos y una persona celíaca'],
                    ['contacto', '¿Me puedes mandar la cotización hoy?'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Javiera Muñoz', 'cargo' => 'Organizadora', 'correo' => 'javi.munoz@gmail.com', 'telefono' => '+56 9 7712 0034', 'ubicacion' => 'Ñuñoa, Santiago', 'atributos' => ['Tipo de evento' => 'Matrimonio', 'Invitados' => '120']],
                'canal' => 'whatsapp', 'agente' => null, 'prioridad' => 'urgente', 'etiquetas' => ['matrimonio'], 'no_leidos' => 3, 'hace' => 12,
                'mensajes' => [
                    ['contacto', 'Hola! Nos casamos en marzo y estamos cotizando banquetería'],
                    ['contacto', 'Somos como 120 invitados, en una parcela en Pirque'],
                    ['contacto', '¿Tienen fecha disponible el sábado 14 de marzo?'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Matías González', 'cargo' => 'Gerente comercial', 'empresa' => 'Viña Santa Elena', 'correo' => 'mgonzalez@vinasantaelena.cl', 'telefono' => '+56 2 2345 6789', 'ubicacion' => 'Providencia, Santiago'],
                'canal' => 'web', 'agente' => 'yo', 'prioridad' => 'media', 'etiquetas' => ['empresa', 'degustación'], 'hace' => 45,
                'mensajes' => [
                    ['contacto', 'Buenas, queremos hacer un lanzamiento de vinos con degustación para 60 clientes.'],
                    ['agente', 'Hola Matías, encantados. ¿Ustedes ponen los vinos y nosotros los maridajes?'],
                    ['contacto', 'Exacto. Algo liviano: quesos, tablas y bocados fríos.'],
                    ['agente', 'Te envío la propuesta durante el día. ¿El lugar tiene cocina?'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Fernanda Soto', 'correo' => 'fer.soto@outlook.com', 'telefono' => '+56 9 6655 2211', 'ubicacion' => 'Viña del Mar'],
                'canal' => 'whatsapp', 'agente' => 'camila', 'etiquetas' => ['cumpleaños'], 'no_leidos' => 1, 'hace' => 80,
                'mensajes' => [
                    ['contacto', 'Hola, ¿hacen eventos en Viña?'],
                    ['agente', 'Hola Fernanda, sí, cubrimos toda la Quinta Región. ¿Qué tienes en mente?'],
                    ['contacto', 'Un cumpleaños de 50 para mi mamá, unas 35 personas, en la casa'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Ignacio Pérez', 'cargo' => 'Coordinador de eventos', 'empresa' => 'Universidad del Pacífico', 'correo' => 'ignacio.perez@udp-eventos.cl', 'telefono' => '+56 9 9001 3344', 'ubicacion' => 'Santiago Centro', 'atributos' => ['Tipo de evento' => 'Seminario', 'Invitados' => '150']],
                'canal' => 'web', 'agente' => null, 'prioridad' => 'alta', 'etiquetas' => ['empresa', 'coffee break'], 'no_leidos' => 1, 'hace' => 130,
                'mensajes' => [
                    ['contacto', 'Necesitamos coffee break para un seminario de 150 personas, dos jornadas.'],
                    ['bot', 'Gracias Ignacio. Un ejecutivo te va a responder en los próximos minutos.'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Catalina Reyes', 'correo' => 'cata.reyes@gmail.com', 'telefono' => '+56 9 5544 8899', 'ubicacion' => 'La Reina, Santiago'],
                'canal' => 'whatsapp', 'agente' => 'yo', 'etiquetas' => ['bautizo'], 'hace' => 240,
                'mensajes' => [
                    ['contacto', 'Hola, quería saber el valor por persona del cóctel para un bautizo'],
                    ['agente', 'Hola Catalina, depende del menú. El cóctel básico parte en $12.900 por persona. ¿Cuántos invitados serían?'],
                    ['contacto', 'Unos 40, con niños incluidos'],
                    ['agente', 'Para los niños tenemos un menú aparte más económico. Te mando las opciones por acá.'],
                    ['contacto', 'Buenísimo, gracias!'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Rodrigo Fuentealba', 'cargo' => 'Socio', 'empresa' => 'Fuentealba & Asociados', 'correo' => 'rfuentealba@fyasociados.cl', 'telefono' => '+56 9 4433 1122', 'ubicacion' => 'Vitacura, Santiago'],
                'canal' => 'whatsapp', 'agente' => 'camila', 'prioridad' => 'media', 'etiquetas' => ['empresa', 'cena'], 'hace' => 380,
                'mensajes' => [
                    ['contacto', 'Buenas tardes, necesito una cena para el directorio, 12 personas, en la oficina'],
                    ['agente', 'Hola Rodrigo, ¿sería con garzón y vajilla incluida?'],
                    ['contacto', 'Sí, todo incluido. Y vino.'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Valentina Araya', 'correo' => 'vale.araya@hotmail.com', 'telefono' => '+56 9 3322 7766', 'ubicacion' => 'Puente Alto, Santiago'],
                'canal' => 'web', 'agente' => null, 'etiquetas' => ['graduación'], 'no_leidos' => 2, 'hace' => 520,
                'mensajes' => [
                    ['contacto', 'hola, hacen fiestas de graduación de cuarto medio?'],
                    ['contacto', 'seríamos 80 personas aprox, en diciembre'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Sebastián Morales', 'cargo' => 'Product manager', 'empresa' => 'Fintual', 'correo' => 'smorales@ejemplo-fintech.cl', 'telefono' => '+56 9 2211 5566', 'ubicacion' => 'Providencia, Santiago'],
                'canal' => 'whatsapp', 'agente' => 'yo', 'estado' => 'pendiente', 'etiquetas' => ['empresa', 'after office'], 'hace' => 900,
                'mensajes' => [
                    ['contacto', 'Hola! Queremos un after office para el equipo, 30 personas, jueves'],
                    ['agente', 'Hola Sebastián, te mandé la cotización al correo. Quedo atento a la confirmación.'],
                    ['nota', 'Esperando que aprueben presupuesto. Hacer seguimiento el lunes.'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Antonia Vergara', 'correo' => 'antonia.vergara@gmail.com', 'telefono' => '+56 9 1188 4422', 'ubicacion' => 'Concepción'],
                'canal' => 'whatsapp', 'agente' => 'camila', 'estado' => 'resuelta', 'etiquetas' => ['matrimonio'], 'hace' => 2900,
                'mensajes' => [
                    ['contacto', 'Hola, ¿llegan a Concepción?'],
                    ['agente', 'Hola Antonia, por ahora solo trabajamos en Santiago y la Quinta Región. ¡Lo siento!'],
                    ['contacto', 'Ah ok, gracias igual'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Tomás Herrera', 'cargo' => 'Encargado de bienestar', 'empresa' => 'Clínica Los Robles', 'correo' => 'therrera@clinicalosrobles.cl', 'telefono' => '+56 2 2987 6543', 'ubicacion' => 'Las Condes, Santiago'],
                'canal' => 'web', 'agente' => 'yo', 'prioridad' => 'baja', 'etiquetas' => ['empresa', 'fiestas patrias'], 'hace' => 1500,
                'mensajes' => [
                    ['contacto', 'Estamos viendo opciones para la fonda interna de septiembre, 200 funcionarios'],
                    ['agente', 'Hola Tomás, hacemos empanadas, anticuchos y mote con huesillo en el lugar. ¿Les acomoda?'],
                    ['contacto', 'Me encanta. ¿Tienen fotos de eventos anteriores?'],
                ],
            ],
            [
                'contacto' => ['nombre' => 'Paula Castillo', 'correo' => 'paulacastillo@gmail.com', 'telefono' => '+56 9 9876 5432', 'ubicacion' => 'Maipú, Santiago'],
                'canal' => 'whatsapp', 'agente' => null, 'estado' => 'pospuesta', 'etiquetas' => ['cumpleaños'], 'hace' => 4300,
                'mensajes' => [
                    ['contacto', 'Hola, para un cumpleaños infantil hacen algo?'],
                    ['agente', 'Hola Paula, sí. ¿Para cuándo sería?'],
                    ['contacto', 'Todavía no tenemos fecha, te escribo en enero'],
                ],
            ],
        ];
    }
}
