<?php

namespace Tests\Feature;

use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdjuntosTest extends TestCase
{
    use RefreshDatabase;

    public function test_se_envian_archivos_y_fotos_sin_texto()
    {
        Storage::fake('public');
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->post("/conversaciones/{$c->id}/mensajes", [
            'archivos' => [UploadedFile::fake()->image('foto.png'), UploadedFile::fake()->create('cotizacion.pdf', 120, 'application/pdf')],
        ])->assertSessionHasNoErrors();

        $m = Mensaje::query()->latest('id')->firstOrFail();
        $this->assertSame('', $m->cuerpo);
        $this->assertSame(['imagen', 'archivo'], array_column($m->adjuntos ?? [], 'tipo'));
        $this->assertSame('cotizacion.pdf', $m->adjuntos[1]['nombre']);
        Storage::disk('public')->assertExists($m->adjuntos[0]['ruta']);
        $this->assertSame('2 archivos', $m->resumen());
    }

    public function test_se_envia_una_nota_de_voz_con_su_onda()
    {
        Storage::fake('public');
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->post("/conversaciones/{$c->id}/mensajes", [
            'cuerpo' => 'Te dejo el audio',
            'audio' => UploadedFile::fake()->create('nota-de-voz.webm', 40, 'audio/webm'),
            'segundos' => 7,
            'muestras' => [0.2, 0.6, 0.4],
        ])->assertSessionHasNoErrors();

        $a = Mensaje::query()->latest('id')->firstOrFail()->adjuntosParaVer()[0];
        $this->assertSame('audio', $a['tipo']);
        $this->assertSame(7, $a['segundos']);
        $this->assertSame([0.2, 0.6, 0.4], $a['muestras']);
        $this->assertStringContainsString('/storage/adjuntos/', $a['url']);
    }

    public function test_sin_texto_ni_adjuntos_no_se_envia()
    {
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $this->post("/conversaciones/{$c->id}/mensajes", ['cuerpo' => ''])->assertSessionHasErrors('cuerpo');
        $this->assertSame(0, Mensaje::query()->count());
    }

    public function test_no_pasan_mas_de_diez_archivos()
    {
        Storage::fake('public');
        $c = Conversacion::factory()->create();
        $this->actingAs(User::factory()->create());

        $archivos = array_map(fn ($i) => UploadedFile::fake()->create("a{$i}.txt", 1), range(1, 11));
        $this->post("/conversaciones/{$c->id}/mensajes", ['archivos' => $archivos])->assertSessionHasErrors('archivos');
    }
}
