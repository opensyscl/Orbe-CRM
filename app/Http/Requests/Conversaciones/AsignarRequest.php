<?php

namespace App\Http\Requests\Conversaciones;

use Illuminate\Foundation\Http\FormRequest;

class AsignarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'user_id' => ['present', 'nullable', 'integer', 'exists:users,id'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['user_id' => 'agente'];
    }
}
