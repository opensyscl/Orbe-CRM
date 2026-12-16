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
            'cuerpo' => ['nullable', 'string', 'max:5000', 'required_without_all:archivos,audio'],
            'privado' => ['boolean'],
            // Hasta 10 archivos de 20 MB y una nota de voz de 10 MB (unos 5 minutos).
            'archivos' => ['nullable', 'array', 'max:10'],
            'archivos.*' => ['file', 'max:20480'],
            'audio' => ['nullable', 'file', 'max:10240', 'mimetypes:audio/webm,audio/ogg,audio/mp4,audio/mpeg,audio/x-m4a,video/webm,video/mp4,application/ogg'],
            'segundos' => ['nullable', 'integer', 'min:1', 'max:600'],
            'muestras' => ['nullable', 'array', 'max:64'],
            'muestras.*' => ['numeric', 'between:0,1'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['cuerpo' => 'mensaje', 'archivos' => 'archivos', 'archivos.*' => 'archivo', 'audio' => 'nota de voz'];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'cuerpo.required_without_all' => 'Escribe un mensaje o adjunta algo antes de enviarlo.',
            'archivos.max' => 'Hasta 10 archivos por mensaje.',
            'archivos.*.max' => 'Cada archivo puede pesar hasta 20 MB.',
        ];
    }
}
