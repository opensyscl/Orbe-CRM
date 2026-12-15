<?php

namespace Tests\Feature;

use App\Enums\Canal;
use App\Models\Conversacion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CanalesTest extends TestCase
{
    use RefreshDatabase;

    public function test_canales_pide_sesion()
    {
        $this->get('/settings/canales')->assertRedirect('/login');
        $this->get('/settings/canales/whatsapp')->assertRedirect('/login');
    }

    public function test_todos_los_canales_con_su_estado_y_conversaciones_de_30_dias()
    {
        Conversacion::factory()->count(2)->create(['canal' => Canal::Web]);
        Conversacion::factory()->create(['canal' => Canal::Web, 'created_at' => now()->subDays(40)]);
        Conversacion::factory()->create(['canal' => Canal::WhatsApp]);

        $this->actingAs(User::factory()->create())
            ->get('/settings/canales')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/canales/index', shouldExist: false)
                ->has('canales', 11)
                ->where('canales.0', ['slug' => 'chat-en-vivo', 'activo' => true, 'conversaciones' => 2])
                ->where('canales.3', ['slug' => 'whatsapp', 'activo' => false, 'conversaciones' => 1])
                ->where('canales.4.slug', 'instagram'));
    }

    public function test_un_canal_sin_conectar_no_trae_el_codigo_del_widget()
    {
        $this->actingAs(User::factory()->create())
            ->get('/settings/canales/telegram')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/canales/canal', shouldExist: false)
                ->where('canal.slug', 'telegram')
                ->where('canal.activo', false)
                ->where('widget', null));
    }

    public function test_un_canal_que_no_existe_da_404()
    {
        $this->actingAs(User::factory()->create())->get('/settings/canales/fax')->assertNotFound();
    }
}
