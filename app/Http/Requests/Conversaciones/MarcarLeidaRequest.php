<?php

namespace App\Http\Requests\Conversaciones;

use Illuminate\Foundation\Http\FormRequest;

/** Marca una conversación como leída o no leída. `volver`: a qué pantalla de la bandeja ir después de dejarla sin leer. */
class MarcarLeidaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'leida' => ['required', 'boolean'],
            'volver' => ['nullable', 'string', 'max:500', 'regex:#^/conversaciones(/\d+)?(\?|$)#'],
        ];
    }
}
