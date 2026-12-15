<?php

namespace App\Http\Requests\Conversaciones;

use App\Enums\Prioridad;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Prioridad y etiquetas de una conversación: se manda sólo lo que cambia. */
class CambiarDatosRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if (is_array($this->input('etiquetas'))) {
            $limpias = collect($this->input('etiquetas'))
                ->filter(fn ($e) => is_string($e))
                ->map(fn (string $e) => mb_strtolower(trim(preg_replace('/\s+/', ' ', $e) ?? '')))
                ->filter()
                ->unique()
                ->values()
                ->all();
            $this->merge(['etiquetas' => $limpias]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'prioridad' => ['sometimes', 'nullable', Rule::enum(Prioridad::class)],
            'etiquetas' => ['sometimes', 'array', 'max:10'],
            'etiquetas.*' => ['string', 'max:30'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['etiquetas.*' => 'etiqueta'];
    }
}
