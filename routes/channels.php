<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (string) $user->id === (string) $id;
});

// Por ahora todo el equipo ve la misma bandeja.
Broadcast::channel('bandeja', fn ($user) => $user !== null);
