<?php

namespace Tests\Feature;

use App\Enums\AutorMensaje;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BuscarTest extends TestCase
{
    use RefreshDatabase;

    public function test_pide_sesion()
    {
        $this->getJson('/buscar?q=hola')->assertUnauthorized();
    }

    public function test_menos_de_dos_letras_no_busca()
    {
        Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->getJson('/buscar?q=a')->assertOk()->assertExactJson(['resultados' => []]);
    }

    public function test_encuentra_por_contacto_y_por_mensaje()
    {
        $andrea = Conversacion::factory()->for(Contacto::factory()->state(['nombre' => 'Andrea Lagos', 'correo' => 'andrea@lagos.cl']))->create();
        $otra = Conversacion::factory()->create();
        $otra->mensajes()->create(['autor' => AutorMensaje::Contacto, 'cuerpo' => 'Necesito un cóctel para 80 personas en Vitacura', 'privado' => false]);
        $this->actingAs(User::factory()->create());

        $this->getJson('/buscar?q=lagos')->assertJsonPath('resultados.0.id', $andrea->id)->assertJsonCount(1, 'resultados');
        $this->getJson('/buscar?q=vitacura')
            ->assertJsonPath('resultados.0.id', $otra->id)
            ->assertJsonPath('resultados.0.fragmento', fn (string $f) => str_contains($f, 'Vitacura'));
    }

    public function test_los_comodines_se_buscan_literales()
    {
        Conversacion::factory()->for(Contacto::factory()->state(['nombre' => 'Pedro']))->create();
        $this->actingAs(User::factory()->create());

        $this->getJson('/buscar?q=%25%25')->assertJsonCount(0, 'resultados');
    }
}
