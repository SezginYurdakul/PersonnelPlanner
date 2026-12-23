<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The login field takes the account's login name: an email address for most users, or a
 * plain name such as "superadmin". Both are looked up in users.email.
 */
class LoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        // Sanctum only starts a session for requests from the SPA's own origin.
        $this->withHeader('Referer', 'http://'.config('sanctum.stateful')[0]);
    }

    public function test_a_user_signs_in_with_their_email_address(): void
    {
        $user = User::factory()->create(['email' => 'planner@example.com']);
        $user->assignRole('admin');

        $this->postJson('/api/v1/auth/login', ['email' => 'planner@example.com', 'password' => 'password'])
            ->assertOk();

        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_the_super_admin_signs_in_with_a_plain_login_name(): void
    {
        $superAdmin = User::factory()->create(['email' => 'superadmin']);
        $superAdmin->assignRole('super_admin');

        $this->postJson('/api/v1/auth/login', ['email' => 'superadmin', 'password' => 'password'])
            ->assertOk();

        $this->assertAuthenticatedAs($superAdmin, 'web');
    }

    public function test_a_wrong_password_is_refused(): void
    {
        $superAdmin = User::factory()->create(['email' => 'superadmin']);
        $superAdmin->assignRole('super_admin');

        $this->postJson('/api/v1/auth/login', ['email' => 'superadmin', 'password' => 'wrong'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');

        $this->assertGuest('web');
    }

    public function test_an_empty_login_name_is_refused(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => '', 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }
}
