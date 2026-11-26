<?php

namespace App\Modules\Auth\Http\Requests;

use App\Modules\Auth\Http\Middleware\UseRequestLocale;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLocaleRequest extends FormRequest
{
    /**
     * Anyone logged in picks their own language - an admin as well as an employee.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'locale' => ['required', 'string', Rule::in(UseRequestLocale::SUPPORTED_LOCALES)],
        ];
    }
}
