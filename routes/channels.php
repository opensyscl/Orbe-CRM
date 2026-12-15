<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (string) $user->id === (string) $id;
});

// La bandeja y la agenda son de todo el equipo de la empresa (canal `empresa.{id}.bandeja` / `.agenda`).
Broadcast::channel('empresa.{empresa}.bandeja', fn ($user, $empresa) => (int) $user->empresa_id === (int) $empresa);
Broadcast::channel('empresa.{empresa}.agenda', fn ($user, $empresa) => (int) $user->empresa_id === (int) $empresa);
