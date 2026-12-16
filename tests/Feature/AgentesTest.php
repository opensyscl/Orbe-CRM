<?php

namespace Tests\Feature;

use App\Enums\Canal;
use App\Models\Agente;
use App\Models\CarpetaDeConocimiento;
use App\Models\Fuente;
use App\Models\User;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Pedido;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AgentesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->seed(RolesSeeder::class);
    }

    /** @return array<string, mixed> */
    private function ficha(array $cambios = []): array
    {
        return [
            'nombre' => 'Sofía', 'rol' => 'Recepcionista', 'tono' => 'formal', 'largo' => 'corto', 'emojis' => 'no',
            'instrucciones' => 'Atiendes pacientes.', 'pasos' => ['Saluda', ' '], 'nunca' => ['Dar diagnósticos'],
            'canales' => ['whatsapp'], 'puede_agendar' => true, 'publicado' => true, ...$cambios,
        ];
    }

    public function test_quien_no_administra_no_entra()
    {
        $this->actingAs(User::factory()->create())->get('/agentes')->assertForbidden();
        $this->actingAs(User::factory()->create())->post('/agentes', ['plantilla' => 'ventas'])->assertForbidden();
    }

    public function test_crea_desde_una_plantilla_en_borrador()
    {
        $this->actingAs($this->admin)->post('/agentes', ['plantilla' => 'recepcion'])->assertRedirect();

        $a = Agente::sole();
        $this->assertSame('Recepción de clínica', $a->nombre);
        $this->assertSame('formal', $a->tono);
        $this->assertFalse($a->publicado);
        $this->assertTrue($a->puede_agendar);
        $this->assertContains('Confirma el día, la hora y la dirección.', $a->pasos);

        // Otro con la misma plantilla no repite el nombre.
        $this->actingAs($this->admin)->post('/agentes', ['plantilla' => 'recepcion']);
        $this->assertSame('Recepción de clínica 2', Agente::query()->latest('id')->value('nombre'));

        $this->actingAs($this->admin)->get('/agentes')->assertInertia(fn (Assert $p) => $p->component('agentes/index')
            ->has('agentes', 2)->has('plantillas', 4));
    }

    public function test_guarda_la_ficha_y_un_canal_lo_atiende_un_solo_agente()
    {
        $antes = Agente::query()->create([...Agente::desdePlantilla('ventas'), 'nombre' => 'Ventas', 'publicado' => true, 'canales' => ['whatsapp', 'web']]);
        $nuevo = Agente::query()->create([...Agente::desdePlantilla('recepcion'), 'nombre' => 'Recepción']);

        $this->actingAs($this->admin)->get("/agentes/{$nuevo->id}")->assertInertia(fn (Assert $p) => $p->component('agentes/editar')
            ->where('canales.0.ocupado', 'Ventas'));

        $this->actingAs($this->admin)->put("/agentes/{$nuevo->id}", $this->ficha())->assertSessionHasNoErrors();

        $nuevo->refresh();
        $this->assertSame(['Saluda'], $nuevo->pasos);
        $this->assertSame(['whatsapp'], $nuevo->canales);
        $this->assertSame(['web'], $antes->refresh()->canales);
        $this->assertSame($nuevo->id, Agente::delCanal(Canal::WhatsApp)?->id);
    }

    public function test_valida_tono_y_canales()
    {
        $a = Agente::query()->create([...Agente::desdePlantilla('blanco'), 'nombre' => 'X']);

        $this->actingAs($this->admin)->put("/agentes/{$a->id}", $this->ficha(['tono' => 'grosero', 'canales' => ['fax']]))
            ->assertSessionHasErrors(['tono', 'canales.0']);
    }

    public function test_duplica_en_borrador_y_elimina()
    {
        $a = Agente::query()->create([...Agente::desdePlantilla('soporte'), 'nombre' => 'Soporte', 'publicado' => true, 'canales' => ['web']]);

        $this->actingAs($this->admin)->post("/agentes/{$a->id}/duplicar")->assertRedirect();
        $copia = Agente::query()->latest('id')->first();
        $this->assertSame('Soporte (copia)', $copia->nombre);
        $this->assertFalse($copia->publicado);
        $this->assertSame([], $copia->canales);

        $this->actingAs($this->admin)->delete("/agentes/{$a->id}")->assertRedirect('/agentes');
        $this->assertSame(1, Agente::count());
    }

    public function test_probar_contesta_con_lo_del_formulario_sin_herramientas_si_no_agenda()
    {
        config(['services.anthropic.key' => 'clave-de-prueba']);
        Http::fake(['api.anthropic.com/*' => Http::response(['content' => [['type' => 'text', 'text' => 'Buenas tardes, ¿en qué le ayudo?']]])]);
        $a = Agente::query()->create([...Agente::desdePlantilla('recepcion'), 'nombre' => 'Recepción']);

        $this->actingAs($this->admin)->postJson("/agentes/{$a->id}/probar", [
            'mensajes' => [['autor' => 'cliente', 'cuerpo' => 'Hola']],
            'agente' => ['nombre' => 'Sofía', 'nunca' => ['Dar diagnósticos'], 'puede_agendar' => false],
        ])->assertJson(['respuesta' => 'Buenas tardes, ¿en qué le ayudo?']);

        Http::assertSent(fn (Pedido $p) => str_contains((string) $p['system'], 'Te llamas Sofía')
            && str_contains((string) $p['system'], '- Dar diagnósticos.')
            && ! isset($p['tools']));
        // Lo del formulario no se guarda.
        $this->assertSame('Recepción', $a->refresh()->nombre);
    }

    public function test_probar_sin_ia_avisa()
    {
        config(['services.anthropic.key' => null]);
        $a = Agente::query()->create([...Agente::desdePlantilla('blanco'), 'nombre' => 'X']);

        $this->actingAs($this->admin)->postJson("/agentes/{$a->id}/probar", ['mensajes' => [['autor' => 'cliente', 'cuerpo' => 'Hola']]])
            ->assertStatus(422);
    }

    public function test_elige_las_carpetas_de_conocimiento_que_lee()
    {
        $this->actingAs($this->admin)->get('/agentes');
        $sofia = Agente::query()->create([...Agente::desdePlantilla('recepcion'), 'nombre' => 'Sofía']);
        $otro = Agente::query()->create([...Agente::desdePlantilla('ventas'), 'nombre' => 'Ventas']);
        $precios = CarpetaDeConocimiento::create(['nombre' => 'Precios']);
        $adentro = CarpetaDeConocimiento::create(['nombre' => 'Dental', 'padre_id' => $precios->id]);
        $politicas = CarpetaDeConocimiento::create(['nombre' => 'Políticas']);
        Fuente::create(['carpeta_id' => $adentro->id, 'formato' => 'escrito', 'nombre' => 'Limpieza', 'contenido' => 'Cuesta 30 mil.', 'estado' => Fuente::PROCESADA]);
        Fuente::create(['carpeta_id' => $politicas->id, 'formato' => 'escrito', 'nombre' => 'Cambios', 'contenido' => 'Hay 30 días.', 'estado' => Fuente::PROCESADA]);

        // De entrada las leen todos.
        $this->actingAs($this->admin)->get("/agentes/{$sofia->id}")->assertInertia(fn (Assert $p) => $p
            ->where('carpetas.0.nombre', 'Políticas')->where('carpetas.0.todos', true)->where('carpetas.1.documentos', 1));

        // Al desmarcar la de todos, queda para los demás.
        $this->patch("/agentes/{$sofia->id}/carpetas/{$precios->id}", ['lee' => false])->assertRedirect();
        $this->assertSame([$otro->id], $precios->fresh()->agentes);
        $this->assertStringNotContainsString('Limpieza', Fuente::paraElAgente(agente: $sofia));
        $this->assertStringContainsString('Limpieza', Fuente::paraElAgente(agente: $otro));
        $this->assertStringContainsString('Cambios', Fuente::paraElAgente(agente: $sofia));

        $this->patch("/agentes/{$sofia->id}/carpetas/{$precios->id}", ['lee' => true]);
        $this->assertStringContainsString('Limpieza', Fuente::paraElAgente(agente: $sofia));

        // Sólo las de arriba.
        $this->patch("/agentes/{$sofia->id}/carpetas/{$adentro->id}", ['lee' => false])->assertNotFound();
    }
}
