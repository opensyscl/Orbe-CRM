<?php

namespace App\Providers;

use App\Models\User;
use App\Support\EmpresaActual;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Queue\Events\JobProcessed;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(EmpresaActual::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // El super admin pasa todos los permisos.
        Gate::before(fn (User $usuario) => $usuario->super_admin ? true : null);

        // Los jobs corren en la empresa en que se mandaron: va en el payload y se fija al procesarlo.
        Queue::createPayloadUsing(fn () => ['empresa_id' => app(EmpresaActual::class)->id()]);
        $previas = [];
        Event::listen(JobProcessing::class, function (JobProcessing $e) use (&$previas) {
            $actual = app(EmpresaActual::class);
            $previas[] = $actual->id();
            $actual->poner($e->job->payload()['empresa_id'] ?? null);
        });
        $volver = function () use (&$previas) {
            app(EmpresaActual::class)->poner(array_pop($previas));
        };
        Event::listen(JobProcessed::class, $volver);
        Event::listen(JobFailed::class, $volver);
    }
}
