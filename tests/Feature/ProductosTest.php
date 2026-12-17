<?php

namespace Tests\Feature;

use App\Models\Contacto;
use App\Models\Empresa;
use App\Models\Local;
use App\Models\MovimientoStock;
use App\Models\OpcionProducto;
use App\Models\Producto;
use App\Models\User;
use App\Models\VentaProducto;
use App\Notifications\StockBajo;
use App\Support\EmpresaActual;
use App\Support\Reservas;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductosTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $agente;

    private Local $local;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['name' => 'Josbert Hernández']);
        $this->agente = User::factory()->create(['name' => 'Camila Fuentes']);
        $this->seed(RolesSeeder::class);
        $this->actingAs($this->admin);
        Reservas::activar(true, $this->admin);
        $this->local = Local::query()->sole();
    }

    /** @return array<string, mixed> */
    private function datos(array $cambios = []): array
    {
        return [
            'nombre' => 'Shampoo reparador', 'codigo' => '7801234567890', 'categoria_id' => null, 'marca_id' => null, 'formato_id' => null,
            'precio' => 12990, 'costo' => 6000, 'precio_interno' => 9000, 'comision_tipo' => '%', 'comision' => 10,
            'iva_incluido' => true, 'alarma' => true,
            'stock' => [['local_id' => $this->local->id, 'cantidad' => 12, 'minimo' => 3]],
            ...$cambios,
        ];
    }

    public function test_crea_un_producto_con_su_stock_inicial_y_categoria()
    {
        $this->post('/productos/opciones', ['tipo' => 'categoria', 'nombre' => 'Shampoo'])->assertSessionHasNoErrors();
        $this->post('/productos/opciones', ['tipo' => 'categoria', 'nombre' => 'Shampoo'])->assertSessionHasErrors(['nombre' => 'Ya tienes esa categoría.']);
        $categoria = OpcionProducto::query()->sole();

        $this->post('/productos', $this->datos(['categoria_id' => $categoria->id]))->assertSessionHasNoErrors();
        $producto = Producto::query()->sole();
        $this->assertSame(12, $producto->stock()->sole()->cantidad);
        $this->assertSame(3, $producto->stock()->sole()->minimo);
        $movimiento = MovimientoStock::query()->sole();
        $this->assertSame(['inicial', 12, 12, $this->admin->id], [$movimiento->motivo, $movimiento->cantidad, $movimiento->saldo, $movimiento->user_id]);

        $this->post('/productos', $this->datos())->assertSessionHasErrors(['codigo' => 'Ya tienes un producto con ese código.']);

        $this->get('/productos')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('productos/inventario', shouldExist: false)
            ->where('productos.0.nombre', 'Shampoo reparador')
            ->where('productos.0.categoria_id', $categoria->id)
            ->where('productos.0.stock.0.cantidad', 12)
            ->where('opciones.0.nombre', 'Shampoo'));
    }

    public function test_editar_no_cambia_la_cantidad_pero_si_el_minimo()
    {
        $this->post('/productos', $this->datos());
        $producto = Producto::query()->sole();

        $this->put("/productos/{$producto->id}", $this->datos(['nombre' => 'Shampoo nutritivo', 'stock' => [['local_id' => $this->local->id, 'cantidad' => 99, 'minimo' => 5]]]))
            ->assertSessionHasNoErrors();
        $this->assertSame('Shampoo nutritivo', $producto->fresh()->nombre);
        $this->assertSame([12, 5], [$producto->stock()->sole()->cantidad, $producto->stock()->sole()->minimo]);
        $this->assertSame(1, MovimientoStock::query()->count());
    }

    public function test_entra_sale_y_se_cuenta_el_stock_y_queda_en_el_historial()
    {
        $this->post('/productos', $this->datos(['alarma' => false]));
        $producto = Producto::query()->sole();
        $url = "/productos/{$producto->id}/stock";

        // Cualquiera del equipo mueve stock.
        $this->actingAs($this->agente);
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'entrada', 'cantidad' => 6, 'motivo' => 'compra', 'nota' => 'Factura 123'])->assertSessionHasNoErrors();
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'salida', 'cantidad' => 4, 'motivo' => 'uso'])->assertSessionHasNoErrors();
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'fijar', 'cantidad' => 10, 'motivo' => 'ajuste'])->assertSessionHasNoErrors();
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'salida', 'cantidad' => 0, 'motivo' => 'uso'])->assertSessionHasErrors('cantidad');

        $this->assertSame(10, $producto->stock()->sole()->cantidad);
        $this->assertSame([12, 6, -4, -4], MovimientoStock::query()->orderBy('id')->pluck('cantidad')->all());
        $this->assertSame([12, 18, 14, 10], MovimientoStock::query()->orderBy('id')->pluck('saldo')->all());

        $this->get('/productos/movimientos')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('productos/movimientos', shouldExist: false)
            ->has('movimientos.data', 4)
            ->where('movimientos.data.0.motivo', 'Ajuste de inventario')
            ->where('movimientos.data.0.quien', 'Camila Fuentes')
            ->where('movimientos.data.2.nota', 'Factura 123'));

        // Pero no crea ni borra productos.
        $this->post('/productos', $this->datos(['codigo' => null]))->assertForbidden();
        $this->delete("/productos/{$producto->id}")->assertForbidden();
    }

    public function test_al_bajar_del_minimo_avisa_a_los_correos_del_local_una_sola_vez()
    {
        Notification::fake();
        $this->put('/productos/alarmas', ['locales' => [['id' => $this->local->id, 'correos' => ['Bodega@Fynup.cl', 'mala']]]])
            ->assertSessionHasErrors('locales.0.correos.1');
        $this->put('/productos/alarmas', ['locales' => [['id' => $this->local->id, 'correos' => ['Bodega@Fynup.cl']]]])->assertSessionHasNoErrors();
        $this->assertSame(['bodega@fynup.cl'], $this->local->fresh()->correos_stock);

        $this->post('/productos', $this->datos());
        $producto = Producto::query()->sole();
        $url = "/productos/{$producto->id}/stock";
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'salida', 'cantidad' => 8, 'motivo' => 'venta']); // quedan 4
        Notification::assertNothingSent();

        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'salida', 'cantidad' => 2, 'motivo' => 'venta']); // quedan 2
        $this->post($url, ['local_id' => $this->local->id, 'modo' => 'salida', 'cantidad' => 1, 'motivo' => 'venta']); // ya estaba bajo
        Notification::assertSentOnDemandTimes(StockBajo::class, 1);
        Notification::assertSentOnDemand(StockBajo::class, fn (StockBajo $n, array $c, AnonymousNotifiable $a) => $a->routes['mail'] === 'bodega@fynup.cl'
            && $n->quedan === 2 && $n->toMail($a)->subject === 'Stock bajo: Shampoo reparador en '.$this->local->nombre);
    }

    public function test_sin_correos_en_el_local_avisa_a_quienes_administran()
    {
        Notification::fake();
        $this->post('/productos', $this->datos());
        $producto = Producto::query()->sole();
        $this->post("/productos/{$producto->id}/stock", ['local_id' => $this->local->id, 'modo' => 'fijar', 'cantidad' => 0, 'motivo' => 'ajuste']);

        Notification::assertSentTo($this->admin, StockBajo::class);
        Notification::assertNotSentTo($this->agente, StockBajo::class);
    }

    public function test_otra_empresa_no_ve_los_productos()
    {
        $this->post('/productos', $this->datos());
        $producto = Producto::query()->sole();
        $otra = Empresa::factory()->create();
        app(EmpresaActual::class)->en($otra, function () use ($producto) {
            $this->assertNull(Producto::query()->find($producto->id));
            $this->assertSame(0, MovimientoStock::query()->count());
        });
    }

    public function test_descarga_el_inventario_en_csv()
    {
        $this->post('/productos', $this->datos());
        $csv = $this->get('/productos/descargar')->assertOk()->streamedContent();
        $this->assertStringContainsString("Producto;Código;Categoría;Marca;Formato;Precio;Costo;Estado;\"{$this->local->nombre}\"", $csv);
        $this->assertStringContainsString('"Shampoo reparador";7801234567890;;;;12990;6000;Activo;12', $csv);
    }

    public function test_vender_descuenta_el_stock_y_deja_la_comision()
    {
        $this->post('/productos', $this->datos(['alarma' => false]));
        $producto = Producto::query()->sole();
        $cliente = Contacto::factory()->create(['nombre' => 'Rosa Pérez']);
        $url = "/productos/{$producto->id}/vender";

        // Cualquiera del equipo vende.
        $this->actingAs($this->agente);
        $this->post($url, ['local_id' => $this->local->id, 'cantidad' => 2, 'precio' => 12990, 'contacto_id' => $cliente->id])->assertSessionHasNoErrors();
        $this->post($url, ['local_id' => $this->local->id, 'cantidad' => 11, 'precio' => 12990])->assertSessionHasErrors(['cantidad' => "Solo quedan 10 en {$this->local->nombre}."]);
        $this->post($url, ['local_id' => $this->local->id, 'cantidad' => 1, 'precio' => 9000, 'interna' => true, 'contacto_id' => $cliente->id])->assertSessionHasNoErrors();

        $this->assertSame(9, $producto->stock()->sole()->cantidad);
        [$venta, $interna] = VentaProducto::query()->orderBy('id')->get()->all();
        $this->assertSame([25980, 2598, $cliente->id, $this->agente->id], [$venta->total, $venta->comision, $venta->contacto_id, $venta->vendedor_id]);
        $this->assertSame([9000, 900, null, true], [$interna->total, $interna->comision, $interna->contacto_id, $interna->interna]);
        $this->assertSame(['venta', -2, 'A Rosa Pérez'], [MovimientoStock::query()->where('motivo', 'venta')->first()->motivo, MovimientoStock::query()->where('motivo', 'venta')->first()->cantidad, MovimientoStock::query()->where('motivo', 'venta')->first()->nota]);

        $this->get('/productos/ventas')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('productos/ventas', shouldExist: false)
            ->where('totales.unidades', 3)
            ->where('totales.total', 34980)
            ->where('porVendedor.0.nombre', 'Camila Fuentes')
            ->where('porVendedor.0.comision', 3498)
            ->where('detalle.0.cliente', 'Venta interna'));

        // Anular lo hace quien administra.
        $this->patch("/productos/ventas/{$venta->id}/anular")->assertForbidden();
        $this->actingAs($this->admin);
        $this->patch("/productos/ventas/{$venta->id}/anular")->assertSessionHasNoErrors();
        $this->assertSame(11, $producto->stock()->sole()->cantidad);
        $this->assertNotNull($venta->fresh()->anulada_at);
        $this->patch("/productos/ventas/{$venta->id}/anular")->assertStatus(422);
        $this->get('/productos/ventas')->assertInertia(fn (Assert $p) => $p->where('totales.unidades', 1)->has('detalle', 2));

        $csv = $this->get('/productos/ventas/descargar')->assertOk()->streamedContent();
        $this->assertStringContainsString('Anulada', $csv);
    }

    public function test_la_carga_masiva_crea_y_cambia_productos_con_su_stock()
    {
        $this->post('/productos', $this->datos(['alarma' => false]));
        $producto = Producto::query()->sole();
        $nombre = $this->local->nombre;

        $plantilla = $this->get('/productos/plantilla')->assertOk()->streamedContent();
        $this->assertStringContainsString("ID;Producto;Código;Categoría;Marca;Formato;Precio;Costo;\"Precio interno\";\"Stock {$nombre}\"", $plantilla);

        $csv = implode("\n", [
            "ID;Producto;Código;Categoría;Marca;Formato;Precio;Costo;Precio interno;Stock {$nombre}",
            "{$producto->id};Shampoo reparador;7801234567890;Shampoo;L'Oréal;500 ml;13.990;;;20",
            ';Acondicionador;;Shampoo;;;9990;;;5',
            ';;;;;;;;;',
            '999;Fantasma;;;;;1000;;;1',
            ';Crema;;;;;mucho;;;1',
        ]);
        $archivo = UploadedFile::fake()->createWithContent('productos.csv', "\xEF\xBB\xBF".$csv);

        $this->actingAs($this->agente);
        $this->post('/productos/carga', ['archivo' => $archivo])->assertForbidden();
        $this->actingAs($this->admin);
        $this->post('/productos/carga', ['archivo' => $archivo])->assertSessionHasNoErrors()
            ->assertSessionHas('estado', '1 producto nuevo. 2 cambios. No se leyeron las filas 5, 6.');

        $producto->refresh();
        $this->assertSame([13990, 20], [$producto->precio, $producto->stock()->sole()->cantidad]);
        $this->assertSame(['Shampoo', "L'Oréal"], [OpcionProducto::find($producto->categoria_id)->nombre, OpcionProducto::find($producto->marca_id)->nombre]);
        $nuevo = Producto::query()->where('nombre', 'Acondicionador')->sole();
        $this->assertSame([9990, 5, $producto->categoria_id], [$nuevo->precio, $nuevo->stock()->sole()->cantidad, $nuevo->categoria_id]);
        $this->assertSame(['carga', 'Carga masiva'], [MovimientoStock::query()->where('producto_id', $producto->id)->latest('id')->first()->motivo, MovimientoStock::query()->where('producto_id', $producto->id)->latest('id')->first()->nota]);

        $malo = UploadedFile::fake()->createWithContent('otra.csv', "Nombre;Precio\nAlgo;100");
        $this->post('/productos/carga', ['archivo' => $malo])->assertSessionHasErrors('archivo');
    }

    public function test_sube_cambia_y_quita_la_foto_del_producto()
    {
        Storage::fake('public');
        $this->post('/productos', $this->datos(['alarma' => false, 'foto' => UploadedFile::fake()->image('shampoo.png', 400, 400)]))->assertSessionHasNoErrors();
        $producto = Producto::query()->sole();
        $primera = $producto->foto;
        Storage::disk('public')->assertExists($primera);

        $this->post("/productos/{$producto->id}", [...$this->datos(['alarma' => false]), '_method' => 'put', 'foto' => UploadedFile::fake()->image('otra.png')])->assertSessionHasNoErrors();
        Storage::disk('public')->assertMissing($primera);
        Storage::disk('public')->assertExists($producto->fresh()->foto);
        $this->get('/productos')->assertInertia(fn (Assert $p) => $p->where('productos.0.foto', $producto->fresh()->foto_url));

        // Editar sin foto no la toca; `quitar_foto` la borra.
        $this->put("/productos/{$producto->id}", $this->datos(['alarma' => false]))->assertSessionHasNoErrors();
        $this->assertNotNull($producto->fresh()->foto);
        $this->put("/productos/{$producto->id}", [...$this->datos(['alarma' => false]), 'quitar_foto' => true])->assertSessionHasNoErrors();
        $this->assertNull($producto->fresh()->foto);

        $this->post('/productos', $this->datos(['codigo' => null, 'foto' => UploadedFile::fake()->create('nota.pdf', 10, 'application/pdf')]))->assertSessionHasErrors(['foto' => 'Tiene que ser una imagen.']);
    }
}
