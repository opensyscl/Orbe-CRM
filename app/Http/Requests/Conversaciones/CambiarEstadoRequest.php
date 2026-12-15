<?php

namespace App\Http\Requests\Conversaciones;

use App\Enums\EstadoConversacion;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class CambiarEstadoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, list<string|Enum>> */
    public function rules(): array
    {
        return [
            'estado' => ['required', Rule::enum(EstadoConversacion::class)],
        ];
    }
}
