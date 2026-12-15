<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as UsuarioGoogle;
use Mockery;
use Tests\TestCase;

class GoogleLoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.google.client_id' => 'id-de-prueba',
            'services.google.client_secret' => 'secreto-de-prueba',
        ]);
    }

    private function simularGoogle(string $id, string $correo, bool $verificado = true): void
    {
        $usuario = (new UsuarioGoogle)
            ->setRaw(['email_verified' => $verificado])
            ->map(['id' => $id, 'name' => 'Ana Pérez', 'email' => $correo]);

        $driver = Mockery::mock();
        $driver->shouldReceive('user')->andReturn($usuario);
        Socialite::shouldReceive('driver')->with('google')->andReturn($driver);
    }

    public function test_redirige_a_google()
    {
        $this->get('/auth/google')->assertRedirectContains('accounts.google.com');
    }

    public function test_sin_configurar_vuelve_al_login_con_error()
    {
        config(['services.google.client_id' => null]);

        $this->get('/auth/google')
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');
    }

    public function test_crea_el_usuario_si_no_existe()
    {
        $this->simularGoogle('g-123', 'ana@ejemplo.com');

        $this->get('/auth/google/callback')->assertRedirect(route('conversaciones.index', absolute: false));

        $usuario = User::where('email', 'ana@ejemplo.com')->firstOrFail();
        $this->assertSame('g-123', $usuario->google_id);
        $this->assertNotNull($usuario->email_verified_at);
        $this->assertAuthenticatedAs($usuario);
    }

    public function test_vincula_un_usuario_existente_por_correo()
    {
        $existente = User::factory()->create(['email' => 'ana@ejemplo.com']);
        $this->simularGoogle('g-123', 'ana@ejemplo.com');

        $this->get('/auth/google/callback');

        $this->assertSame('g-123', $existente->fresh()->google_id);
        $this->assertSame(1, User::count());
        $this->assertAuthenticatedAs($existente);
    }

    public function test_rechaza_correos_no_verificados()
    {
        User::factory()->create(['email' => 'ana@ejemplo.com']);
        $this->simularGoogle('g-123', 'ana@ejemplo.com', verificado: false);

        $this->get('/auth/google/callback')
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('google');

        $this->assertGuest();
    }
}
