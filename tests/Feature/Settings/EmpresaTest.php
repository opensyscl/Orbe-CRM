<?php

namespace Tests\Feature\Settings;

use App\Http\Controllers\BienvenidaController;
use App\Models\Empresa;
use App\Models\User;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EmpresaTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
    }

    public function test_el_admin_cambia_la_informacion_basica()
    {
        $this->actingAs($this->admin)->get('/settings/empresa')->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('settings/empresa', shouldExist: false)->has('datos.nombre')->has('empresa.id'));

        $this->patch('/settings/empresa', [
            'nombre' => 'Ferretería Sur', 'slug' => 'ferreteria-sur', 'sitio' => 'ferreteriasur.cl', 'descripcion' => 'Herramientas en Concepción',
            'rubro' => 'retail', 'tamano' => '2-5',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertSame('Ferretería Sur', $this->admin->fresh()?->empresa?->nombre);
        $this->assertSame('ferreteria-sur', $this->admin->fresh()?->empresa?->slug);
        $guardado = BienvenidaController::empresa();
        $this->assertSame('ferreteriasur.cl', $guardado['sitio']);
        $this->assertSame('retail', $guardado['perfil']['rubro'] ?? null);
        $this->assertSame('2-5', $guardado['perfil']['tamano'] ?? null);
    }

    public function test_valida_y_solo_el_admin_la_cambia()
    {
        $this->actingAs($this->admin)->patch('/settings/empresa', ['nombre' => '', 'rubro' => 'nada'])
            ->assertSessionHasErrors(['nombre', 'rubro', 'slug']);
        $otra = Empresa::factory()->create(['nombre' => 'Otra']);
        $this->patch('/settings/empresa', ['nombre' => 'Fynup', 'slug' => $otra->slug])->assertSessionHasErrors('slug');
        $this->patch('/settings/empresa', ['nombre' => 'Fynup', 'slug' => 'Con Espacios'])->assertSessionHasErrors('slug');

        $this->actingAs($this->agente)->get('/settings/empresa')->assertOk();
        $this->patch('/settings/empresa', ['nombre' => 'Otra'])->assertForbidden();
    }

    public function test_sube_y_quita_el_logo()
    {
        Storage::fake('public');
        $this->actingAs($this->admin)->post('/settings/empresa/logo', ['logo' => UploadedFile::fake()->image('logo.png', 200, 200)])
            ->assertRedirect()->assertSessionHasNoErrors();

        $empresa = $this->admin->fresh()?->empresa;
        $this->assertNotNull($empresa?->logo);
        Storage::disk('public')->assertExists((string) $empresa?->logo);

        $this->delete('/settings/empresa/logo')->assertRedirect();
        $this->assertNull($empresa?->fresh()?->logo);
        Storage::disk('public')->assertMissing((string) $empresa?->logo);

        $this->post('/settings/empresa/logo', ['logo' => UploadedFile::fake()->create('nota.pdf', 10)])->assertSessionHasErrors('logo');
    }

    public function test_la_direccion_abre_el_chat_de_la_empresa()
    {
        $empresa = Empresa::factory()->create(['nombre' => 'Panadería La Espiga']);
        $this->assertSame('panaderia-la-espiga', $empresa->slug);
        $this->assertSame('panaderia-la-espiga-2', Empresa::factory()->create(['nombre' => 'Panadería La Espiga'])->slug);

        $this->get('/c/panaderia-la-espiga')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('widget/pagina', shouldExist: false)
            ->where('empresa', 'Panadería La Espiga')
            ->where('clave', $empresa->widget_clave)
        );
        $this->get('/c/no-existe')->assertNotFound();
    }
}
