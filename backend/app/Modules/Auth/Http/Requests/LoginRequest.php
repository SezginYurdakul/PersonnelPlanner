<?php

namespace App\Modules\Auth\Http\Requests;

use App\Modules\Auth\DTOs\LoginCredentials;
use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        // Not an `email` rule: the field takes the account's login name, which for most
        // users is their email address but can be a plain name (the super admin logs in as
        // "superadmin"). Either way it is looked up in users.email.
        return [
            'email' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ];
    }

    public function credentials(): LoginCredentials
    {
        return new LoginCredentials(
            email: $this->string('email')->toString(),
            password: $this->string('password')->toString(),
        );
    }
}
