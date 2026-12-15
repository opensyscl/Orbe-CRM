<?php

namespace Tests\Feature;

use App\Http\Controllers\BienvenidaController;
use App\Models\Ajuste;
use App\Models\CarpetaDeConocimiento;
use App\Models\FichaCampo;
use App\Models\Fuente;
use App\Models\User;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Pedido;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;
use ZipArchive;

/**
 * Conocimiento: carpetas, documentos que se leen por la cola (sincrónica en las pruebas) y la ficha que llena la IA
 * (falsa: devuelve los datos que se le pasan). Acá se decide: no pasan montos ni se pisa lo confirmado.
 */
class ConocimientoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = User::factory()->create(['email' => 'ti@wasin.ai']);
        $this->agente = User::factory()->create();
        $this->seed(RolesSeeder::class);
        config(['services.anthropic.key' => 'clave-de-prueba']);
    }

    /** La IA contesta con estos datos para la ficha, una vez por lectura. */
    private function iaDevuelve(array ...$lecturas): void
    {
        $secuencia = Http::sequence();
        foreach ($lecturas as $datos) {
            $secuencia->push(['content' => [['type' => 'text', 'text' => json_encode(['datos' => $datos])]]]);
        }
        Http::fake(['api.anthropic.com/*' => $secuencia]);
    }

    private function dato(string $clave, string $etiqueta, string $valor, string $confianza = 'alta'): array
    {
        return compact('clave', 'etiqueta', 'valor', 'confianza');
    }

    private function escrito(string $texto, ?CarpetaDeConocimiento $carpeta = null): Fuente
    {
        $this->actingAs($this->admin)->post('/conocimiento/documentos', [
            'tipo' => 'escrito', 'nombre' => 'Políticas', 'carpeta_id' => $carpeta?->id,
        ])->assertRedirect();
        $fuente = Fuente::latest('id')->first();
        $this->patch("/conocimiento/documentos/{$fuente->id}", ['contenido' => $texto])->assertRedirect();

        return $fuente->fresh();
    }

    public function test_muestra_el_resumen_y_solo_a_quien_gestiona_el_equipo(): void
    {
        $carpeta = CarpetaDeConocimiento::create(['nombre' => 'Políticas']);
        CarpetaDeConocimiento::create(['nombre' => 'Cancelaciones', 'padre_id' => $carpeta->id]);

        $this->actingAs($this->admin)->get('/conocimiento')->assertInertia(fn (Assert $p) => $p
            ->component('conocimiento')
            ->where('vista', 'resumen')
            ->where('ia', true)
            ->has('carpetas', 2)
            ->has('ficha', 0));

        $this->actingAs($this->admin)->get("/conocimiento?carpeta={$carpeta->id}")
            ->assertInertia(fn (Assert $p) => $p->where('vista', 'carpeta')->where('carpetaId', $carpeta->id));
        $this->actingAs($this->admin)->get('/conocimiento?vista=ficha')->assertInertia(fn (Assert $p) => $p->where('vista', 'ficha'));

        $this->actingAs($this->agente)->get('/conocimiento')->assertForbidden();
        $this->actingAs($this->agente)->post('/conocimiento/carpetas', ['nombre' => 'X'])->assertForbidden();
    }

    public function test_un_documento_escrito_va_a_general_y_llena_la_ficha_sin_montos(): void
    {
        $this->iaDevuelve([
            $this->dato('horario', 'Horario', 'De lunes a viernes, de 9 a 18.'),
            $this->dato('precio_base', 'Precio', '$13.900 por persona'),
        ]);

        $fuente = $this->escrito("Horario: de lunes a viernes, de 9 a 18.\nPrecio: \$13.900 por persona");

        $this->assertSame('General', $fuente->carpeta->nombre);
        $this->assertSame(Fuente::PROCESADA, $fuente->estado);
        $this->assertSame(['horario'], FichaCampo::pluck('clave')->all());
        $this->assertSame('Precio', $fuente->descartados[0]['etiqueta']);
        Http::assertSent(fn (Pedido $p) => str_contains((string) $p['messages'][0]['content'], 'Horario: de lunes'));

        $this->get("/conocimiento?documento={$fuente->id}")->assertInertia(fn (Assert $p) => $p
            ->where('vista', 'documento')
            ->where('documento.contenido', "Horario: de lunes a viernes, de 9 a 18.\nPrecio: \$13.900 por persona")
            ->has('documento.campos', 1)
            ->has('documento.descartados', 1));
    }

    public function test_no_pisa_lo_confirmado_y_quita_lo_que_el_documento_ya_no_dice(): void
    {
        $this->iaDevuelve(
            [$this->dato('horario', 'Horario', 'De 9 a 18.'), $this->dato('cobertura', 'Cobertura', 'Santiago.')],
            [$this->dato('horario', 'Horario', 'De 10 a 20.')],
        );
        $fuente = $this->escrito('Horario de 9 a 18. Cubrimos Santiago.');
        FichaCampo::where('clave', 'horario')->update(['confirmado' => true]);

        $this->patch("/conocimiento/documentos/{$fuente->id}", ['contenido' => 'Horario de 10 a 20.']);

        $this->assertSame('De 9 a 18.', FichaCampo::where('clave', 'horario')->value('valor'));
        $this->assertFalse(FichaCampo::where('clave', 'cobertura')->exists());
    }

    public function test_sin_ia_lee_el_documento_y_no_toca_la_ficha(): void
    {
        config(['services.anthropic.key' => null]);
        Http::fake();

        $fuente = $this->escrito('Atendemos de 9 a 18.');

        $this->assertSame(Fuente::PROCESADA, $fuente->estado);
        $this->assertSame(0, FichaCampo::count());
        Http::assertNothingSent();
        $this->assertStringContainsString('Atendemos de 9 a 18.', Fuente::paraElAgente());
    }

    public function test_lee_varios_archivos_subidos_y_avisa_si_un_pdf_no_trae_texto(): void
    {
        $this->iaDevuelve([], []);
        $ruta = tempnam(sys_get_temp_dir(), 'docx');
        $zip = new ZipArchive;
        $zip->open($ruta, ZipArchive::OVERWRITE);
        $zip->addFromString('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>Retiro en tienda &amp; despacho</w:t></w:r></w:p></w:body></w:document>');
        $zip->close();

        $this->actingAs($this->admin)->post('/conocimiento/documentos', [
            'tipo' => 'archivo',
            'carpeta_nueva' => 'Despachos',
            'archivos' => [
                new UploadedFile($ruta, 'Despachos.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true),
                UploadedFile::fake()->createWithContent('Vacío.pdf', "%PDF-1.4\n%%EOF"),
            ],
        ])->assertRedirect();

        $word = Fuente::where('formato', 'word')->sole();
        $this->assertSame('Despachos', $word->nombre);
        $this->assertSame('Despachos', $word->carpeta->nombre);
        $this->assertStringContainsString('Retiro en tienda & despacho', (string) $word->contenido);
        Storage::disk('local')->assertExists((string) $word->archivo);
        $this->get("/conocimiento/documentos/{$word->id}/archivo")->assertDownload('Despachos.docx');

        $pdf = Fuente::where('formato', 'pdf')->sole();
        $this->assertSame(Fuente::FALLIDA, $pdf->estado);
        $this->assertNotNull($pdf->error);
    }

    public function test_rechaza_archivos_que_no_sabe_leer(): void
    {
        $this->actingAs($this->admin)->post('/conocimiento/documentos', [
            'tipo' => 'archivo',
            'archivos' => [UploadedFile::fake()->create('foto.png', 10, 'image/png')],
        ])->assertSessionHasErrors('archivos.0');
    }

    public function test_lee_un_link_y_no_entra_a_direcciones_internas(): void
    {
        Http::fake([
            'api.anthropic.com/*' => Http::response(['content' => [['type' => 'text', 'text' => json_encode(['datos' => [$this->dato('rubro', 'Rubro', 'Reservas para parques.')]])]]]),
            '93.184.216.34*' => Http::response('<title>Bookforce</title><h1>Reservas para parques</h1><script>x()</script><p>Abierto todo el año.</p>'),
        ]);

        $this->actingAs($this->admin)->post('/conocimiento/documentos', ['tipo' => 'link', 'url' => 'https://93.184.216.34/faq'])->assertRedirect();
        $web = Fuente::sole();
        $this->assertSame('web', $web->formato);
        $this->assertSame(Fuente::PROCESADA, $web->estado);
        $this->assertStringContainsString('Abierto todo el año.', (string) $web->contenido);
        $this->assertStringNotContainsString('x()', (string) $web->contenido);
        $this->assertSame('Reservas para parques.', FichaCampo::where('clave', 'rubro')->value('valor'));

        $interno = Fuente::create(['carpeta_id' => $web->carpeta_id, 'formato' => 'web', 'nombre' => 'x', 'url' => 'https://127.0.0.1/']);
        $this->post("/conocimiento/documentos/{$interno->id}/leer")->assertRedirect();
        $this->assertSame(Fuente::FALLIDA, $interno->fresh()->estado);

        $this->post('/conocimiento/documentos', ['tipo' => 'link', 'url' => 'http://sitio.cl'])->assertSessionHasErrors('url');
    }

    public function test_subcarpetas_hasta_tres_niveles_y_mover_sin_meterla_en_si_misma(): void
    {
        $this->actingAs($this->admin);
        $a = CarpetaDeConocimiento::create(['nombre' => 'A']);
        $b = CarpetaDeConocimiento::create(['nombre' => 'B', 'padre_id' => $a->id]);
        $c = CarpetaDeConocimiento::create(['nombre' => 'C', 'padre_id' => $b->id]);
        $d = CarpetaDeConocimiento::create(['nombre' => 'D']);

        $this->post('/conocimiento/carpetas', ['nombre' => 'Muy adentro', 'padre_id' => $c->id])->assertSessionHasErrors('padre_id');
        $this->patch("/conocimiento/carpetas/{$a->id}", ['padre_id' => $c->id])->assertSessionHasErrors('padre_id');
        $this->patch("/conocimiento/carpetas/{$a->id}", ['padre_id' => $d->id])->assertSessionHasErrors('padre_id');
        $this->patch("/conocimiento/carpetas/{$c->id}", ['padre_id' => $d->id, 'nombre' => 'Cambios'])->assertSessionHasNoErrors();

        $this->assertSame($d->id, $c->fresh()->padre_id);
        $this->assertSame('Cambios', $c->fresh()->nombre);
    }

    public function test_borrar_una_carpeta_se_lleva_sus_subcarpetas_sus_documentos_y_lo_que_pusieron_sin_confirmar(): void
    {
        $this->iaDevuelve([$this->dato('horario', 'Horario', 'De 9 a 18.'), $this->dato('cobertura', 'Cobertura', 'Santiago.')]);
        $arriba = CarpetaDeConocimiento::create(['nombre' => 'Arriba']);
        $sub = CarpetaDeConocimiento::create(['nombre' => 'Sub', 'padre_id' => $arriba->id]);
        $fuente = $this->escrito('Horario de 9 a 18. Santiago.', $sub);
        FichaCampo::where('clave', 'horario')->update(['confirmado' => true]);

        $this->delete("/conocimiento/carpetas/{$arriba->id}")->assertRedirect('/conocimiento');

        $this->assertSame(0, CarpetaDeConocimiento::count());
        $this->assertNull(Fuente::find($fuente->id));
        $this->assertSame(['horario'], FichaCampo::pluck('clave')->all());
        $this->assertNull(FichaCampo::sole()->fuente_id);
    }

    public function test_editar_un_dato_lo_deja_como_lo_dijiste_tu_y_confirmar_todos(): void
    {
        $this->actingAs($this->admin);
        $this->post('/conocimiento/ficha', ['etiqueta' => 'Formas de pago'])->assertRedirect();
        $this->post('/conocimiento/ficha', ['etiqueta' => 'Formas de pago'])->assertSessionHasErrors('etiqueta');
        $campo = FichaCampo::sole();
        $this->assertNull($campo->valor);

        $this->patch("/conocimiento/ficha/{$campo->id}", ['valor' => '$5.000 la entrada'])->assertSessionHasErrors('valor');
        $this->patch("/conocimiento/ficha/{$campo->id}", ['valor' => 'Transferencia y tarjeta.'])->assertSessionHasNoErrors();
        $campo->refresh();
        $this->assertSame('Transferencia y tarjeta.', $campo->valor);
        $this->assertTrue($campo->confirmado);
        $this->assertSame('alta', $campo->confianza);

        FichaCampo::create(['clave' => 'horario', 'etiqueta' => 'Horario', 'valor' => 'De 9 a 18.', 'confianza' => 'media']);
        $this->post('/conocimiento/ficha/confirmar')->assertRedirect();
        $this->assertSame(0, FichaCampo::where('confirmado', false)->count());

        $this->delete("/conocimiento/ficha/{$campo->id}")->assertRedirect();
        $this->assertSame(1, FichaCampo::count());
    }

    public function test_el_agente_contesta_con_la_ficha_y_los_documentos(): void
    {
        $carpeta = CarpetaDeConocimiento::create(['nombre' => 'Políticas']);
        Fuente::create(['carpeta_id' => $carpeta->id, 'formato' => 'escrito', 'nombre' => 'Cambios', 'contenido' => 'Hay 30 días para cambios.', 'estado' => Fuente::PROCESADA]);
        FichaCampo::create(['clave' => 'horario', 'etiqueta' => 'Horario', 'valor' => 'De 9 a 18.']);
        FichaCampo::create(['clave' => 'cobertura', 'etiqueta' => 'Cobertura']);
        Http::fake(['api.anthropic.com/*' => Http::response(['content' => [['type' => 'text', 'text' => 'Tienes 30 días.']]])]);

        $this->actingAs($this->admin)->postJson('/bienvenida/agente', ['mensajes' => [['autor' => 'cliente', 'cuerpo' => '¿Puedo cambiarlo?']]])
            ->assertJson(['respuesta' => 'Tienes 30 días.']);

        Http::assertSent(fn (Pedido $p) => str_contains((string) $p['system'], '- Horario: De 9 a 18.')
            && str_contains((string) $p['system'], 'Hay 30 días para cambios.')
            && ! str_contains((string) $p['system'], 'Cobertura'));
    }

    public function test_la_bienvenida_deja_el_sitio_como_documento_web_en_general(): void
    {
        config(['services.anthropic.key' => null]);
        Ajuste::guardar(BienvenidaController::AJUSTE, ['sitio' => 'https://93.184.216.34']);
        Http::fake(['93.184.216.34*' => Http::response('<title>Bookforce</title><h1>Reservas para parques</h1>')]);

        $this->actingAs($this->admin)->postJson('/bienvenida/preparar')->assertOk();
        $this->actingAs($this->admin)->postJson('/bienvenida/preparar')->assertOk();

        $web = Fuente::sole();
        $this->assertSame('General', $web->carpeta->nombre);
        $this->assertSame('93.184.216.34', $web->nombre);
        $this->assertSame(Fuente::PROCESADA, $web->estado);
    }
}
