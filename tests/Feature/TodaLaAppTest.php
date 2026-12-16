<?php

namespace Tests\Feature;

use App\Enums\Rol;
use App\Models\Agente;
use App\Models\CarpetaDeConocimiento;
use App\Models\Contacto;
use App\Models\Conversacion;
use App\Models\Empresa;
use App\Models\Fuente;
use App\Models\Negocio;
use App\Models\User;
use App\Support\EmpresaActual;
use App\Support\Facturador;
use App\Support\Plan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route as Rutas;
use Illuminate\Testing\TestResponse;
use Illuminate\View\View;
use Tests\TestCase;

/**
 * Recorre TODAS las rutas GET de la app, sacadas del router (una ruta nueva entra sola), con cada tipo de usuario:
 * visitante, administrador, agente y el usuario del panel. Nada puede dar error 500, cada página de Inertia tiene que
 * existir como archivo en resources/js/pages, y cada quien abre lo suyo y no lo ajeno.
 */
class TodaLaAppTest extends TestCase
{
    use RefreshDatabase;

    /** Dependen de Google o de un link firmado: sólo se revisa que no exploten. */
    private const EXTERNAS = ['google.redirect', 'google.callback', 'agenda.google.conectar', 'agenda.google.volver', 'verification.verify'];

    /** Descargas y respuestas que no son pantallas (PDF, CSV, JSON del widget o del probador). */
    private const NO_SON_PANTALLAS = ['facturas.pdf', 'superadmin.facturas.pdf', 'superadmin.facturas.exportar', 'conocimiento.documentos.descargar', 'widget.conversacion', 'probador.estado', 'conversaciones.lista', 'buscar', 'ventas.contactos'];

    private User $admin;

    private User $agente;

    private User $panel;

    /** @var array<string, string|int> */
    private array $valores;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Http::fake();

        // La empresa con el plan más completo, para que ningún límite de plan esconda una pantalla.
        $empresa = Empresa::query()->firstOrFail();
        Plan::asignarAMano('empresa');
        $this->admin = $this->persona(Rol::Admin);
        $this->agente = $this->persona(Rol::Agente);
        $this->panel = app(EmpresaActual::class)->en(null, fn () => tap(User::factory()->create(['empresa_id' => null]), fn (User $u) => $u->forceFill(['super_admin' => true])->save()));

        $contacto = Contacto::factory()->create();
        $conversacion = Conversacion::factory()->create(['contacto_id' => $contacto->id]);
        $negocio = Negocio::factory()->create(['contacto_id' => $contacto->id]);
        $carpeta = CarpetaDeConocimiento::create(['nombre' => 'Políticas']);
        $fuente = Fuente::create(['carpeta_id' => $carpeta->id, 'formato' => 'escrito', 'nombre' => 'Cambios', 'contenido' => 'Hay 30 días.', 'estado' => Fuente::PROCESADA]);
        $factura = Facturador::emitir($empresa, 'Plan Empresa', 150000);
        $agente = Agente::query()->create([...Agente::desdePlantilla('recepcion'), 'nombre' => 'Recepción']);

        $this->valores = [
            'contacto' => $contacto->id,
            'conversacion' => $conversacion->id,
            'negocio' => $negocio->id,
            'fuente' => $fuente->id,
            'factura' => $factura->id,
            'agente' => $agente->id,
            'empresa' => $empresa->id,
            'slug' => $empresa->slug,
            'canal' => 'whatsapp',
            'token' => 'token-de-prueba',
            'id' => $this->admin->id,
            'hash' => sha1($this->admin->email),
        ];
    }

    private function persona(Rol $rol): User
    {
        $u = User::factory()->create();
        $u->assignRole($rol->value);

        return $u;
    }

    /** @return list<Route> las GET de la app (no las de paquetes: debugbar, storage, health…). */
    private function rutas(): array
    {
        return collect(Rutas::getRoutes()->getRoutes())
            ->filter(fn (Route $r) => in_array('GET', $r->methods(), true))
            ->filter(fn (Route $r) => str_starts_with($r->getActionName(), 'App\\') || $r->getActionName() === 'Closure')
            ->reject(fn (Route $r) => preg_match('#^(_|up$|storage/|sanctum/|livewire)#', $r->uri()) === 1)
            ->values()
            ->all();
    }

    private function url(Route $r): string
    {
        $uri = preg_replace_callback('/\{(\w+)\??\}/', function (array $m) use ($r) {
            $this->assertArrayHasKey($m[1], $this->valores, "La ruta /{$r->uri()} usa {{$m[1]}} y no tiene valor de prueba: agrégalo en TodaLaAppTest::setUp().");

            return (string) $this->valores[$m[1]];
        }, $r->uri());

        return '/'.ltrim((string) $uri, '/');
    }

    private function nombre(Route $r): string
    {
        return $r->getName() ?? '/'.$r->uri();
    }

    private function middlewares(Route $r): array
    {
        return $r->gatherMiddleware();
    }

    private function visitar(Route $r, ?User $quien): TestResponse
    {
        app('auth')->forgetGuards();
        if ($quien) {
            $this->actingAs($quien);
        }
        $respuesta = $this->get($this->url($r));
        $this->assertLessThan(500, $respuesta->getStatusCode(), "{$this->nombre($r)} dio {$respuesta->getStatusCode()} a ".($quien?->email ?? 'un visitante').":\n".mb_substr((string) $respuesta->getContent(), 0, 600));
        $this->revisarComponente($r, $respuesta);

        return $respuesta;
    }

    /** Si la respuesta es una página de Inertia, su componente tiene que existir como archivo. */
    private function revisarComponente(Route $r, TestResponse $respuesta): void
    {
        $vista = $respuesta->baseResponse->original ?? null;
        $componente = $vista instanceof View ? ($vista->getData()['page']['component'] ?? null) : null;
        if ($componente) {
            $this->assertFileExists(resource_path("js/pages/{$componente}.tsx"), "{$this->nombre($r)} renderiza «{$componente}», que no existe en resources/js/pages.");
        }
    }

    public function test_hay_rutas_para_recorrer(): void
    {
        $this->assertGreaterThan(40, count($this->rutas()));
    }

    public function test_ninguna_ruta_da_error_a_nadie(): void
    {
        foreach ([null, $this->admin, $this->agente, $this->panel] as $quien) {
            foreach ($this->rutas() as $r) {
                $this->visitar($r, $quien);
            }
        }
    }

    public function test_el_visitante_va_al_login_en_todo_lo_privado(): void
    {
        foreach ($this->rutas() as $r) {
            if (! in_array('auth', $this->middlewares($r), true) || in_array($this->nombre($r), self::EXTERNAS, true)) {
                continue;
            }
            $this->visitar($r, null)->assertRedirect(route('login'));
        }
    }

    public function test_el_administrador_abre_todas_las_pantallas_del_crm(): void
    {
        $abiertas = 0;
        foreach ($this->rutas() as $r) {
            $nombre = $this->nombre($r);
            if (! in_array('empresa', $this->middlewares($r), true) || in_array($nombre, [...self::EXTERNAS, ...self::NO_SON_PANTALLAS], true)) {
                continue;
            }
            $respuesta = $this->visitar($r, $this->admin);
            $this->assertContains($respuesta->getStatusCode(), [200, 302], "{$nombre} le dio {$respuesta->getStatusCode()} al administrador.");
            if ($respuesta->isRedirect()) {
                $this->assertStringNotContainsString('/login', (string) $respuesta->headers->get('Location'), "{$nombre} sacó al administrador al login.");
            } else {
                $abiertas++;
            }
        }
        $this->assertGreaterThanOrEqual(15, $abiertas);
    }

    public function test_las_descargas_del_crm_funcionan(): void
    {
        $this->actingAs($this->admin);
        $this->get("/settings/facturas/{$this->valores['factura']}/pdf")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->get('/conversaciones/lista')->assertOk();
        $this->get('/buscar?q=a')->assertOk();
    }

    public function test_el_agente_no_entra_a_lo_de_administrador_ni_al_panel(): void
    {
        foreach ($this->rutas() as $r) {
            $mw = $this->middlewares($r);
            if (in_array('can:gestionar equipo', $mw, true) || in_array('superadmin', $mw, true)) {
                $this->visitar($r, $this->agente)->assertForbidden();
            }
        }
    }

    public function test_el_usuario_del_panel_abre_todo_el_panel_y_nada_del_crm(): void
    {
        foreach ($this->rutas() as $r) {
            $nombre = $this->nombre($r);
            $mw = $this->middlewares($r);
            if (in_array('superadmin', $mw, true)) {
                $this->visitar($r, $this->panel)->assertOk();
            } elseif (in_array('empresa', $mw, true) && ! in_array($nombre, self::EXTERNAS, true)) {
                $this->visitar($r, $this->panel)->assertRedirect(route('superadmin.resumen'));
            }
        }
    }

    public function test_un_cliente_no_ve_lo_de_otra_empresa_por_url(): void
    {
        $otra = Empresa::factory()->create();
        $ajenos = app(EmpresaActual::class)->en($otra, function () use ($otra) {
            $contacto = Contacto::factory()->create();

            return [
                "/contactos/{$contacto->id}",
                '/conversaciones/'.Conversacion::factory()->create(['contacto_id' => $contacto->id])->id,
                '/ventas/'.Negocio::factory()->create(['contacto_id' => $contacto->id])->id,
                '/settings/facturas/'.Facturador::emitir($otra, 'Plan', 1000)->id.'/pdf',
            ];
        });

        $this->actingAs($this->admin);
        foreach ($ajenos as $url) {
            $this->get($url)->assertNotFound();
        }
    }
}
