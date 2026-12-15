<?php

namespace App\Http\Requests\Conversaciones;

use Illuminate\Foundation\Http\FormRequest;

class EnviarMensajeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'cuerpo' => ['required', 'string', 'max:5000'],
            'privado' => ['boolean'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['cuerpo' => 'mensaje'];
    }
}
