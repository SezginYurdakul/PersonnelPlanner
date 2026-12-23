<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * The two endpoints open to anyone, login and completing an invitation, limit how often
 * they can be tried (AuthServiceProvider).
 */
class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        // Sanctum only starts a session for requests from the SPA's own origin.
        $this->withHeader('Referer', 'http://'.config('sanctum.stateful')[0]);
    }

    public function test_guessing_one_accounts_password_is_stopped_after_five_attempts(): void
    {
        User::factory()->create(['email' => 'planner@example.com'])->assignRole('admin');

        for ($i = 0; $i < 5; $i++) {
            $this->login('planner@example.com', 'wrong')->assertUnprocessable();
        }

        // Even the right password, and however the login name is capitalised.
        $this->login('Planner@Example.com', 'wrong')->assertTooManyRequests();
        $this->login('planner@example.com', 'password')->assertTooManyRequests()->assertHeader('Retry-After');
        $this->assertGuest('web');

        $this->travel(61)->seconds();
        $this->login('planner@example.com', 'password')->assertOk();
    }

    public function test_one_blocked_account_leaves_colleagues_at_the_same_address_free(): void
    {
        User::factory()->create(['email' => 'colleague@example.com'])->assignRole('user');

        for ($i = 0; $i < 6; $i++) {
            $this->login('planner@example.com', 'wrong');
        }

        $this->login('colleague@example.com', 'password')->assertOk();
    }

    public function test_trying_many_accounts_from_one_address_is_stopped(): void
    {
        for ($i = 0; $i < 30; $i++) {
            $this->login("user{$i}@example.com", 'wrong')->assertUnprocessable();
        }

        $this->login('user30@example.com', 'wrong')->assertTooManyRequests();
    }

    public function test_a_forged_forwarded_address_does_not_get_around_the_limit(): void
    {
        // Cloudflare appends the visitor's real address after whatever the visitor sent.
        for ($i = 0; $i < 5; $i++) {
            $this->login('planner@example.com', 'wrong', ['X-Forwarded-For' => "10.0.0.{$i}, 203.0.113.7"])->assertUnprocessable();
        }

        $this->login('planner@example.com', 'wrong', ['X-Forwarded-For' => '10.0.0.99, 203.0.113.7'])->assertTooManyRequests();
        $this->login('planner@example.com', 'wrong', ['X-Forwarded-For' => '203.0.113.8'])->assertUnprocessable();
    }

    public function test_the_message_is_in_the_browsers_language(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->login('planner@example.com', 'wrong');
        }

        $response = $this->login('planner@example.com', 'wrong', ['Accept-Language' => 'nl'])->assertTooManyRequests();

        $this->assertSame(
            __('auth.throttle', ['seconds' => $response->headers->get('Retry-After')], 'nl'),
            $response->json('message'),
        );
    }

    public function test_a_login_name_that_is_not_text_is_refused(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => ['x'], 'password' => 'password'])->assertUnprocessable();
    }

    public function test_completing_an_invitation_is_limited(): void
    {
        $attempt = fn (): TestResponse => $this->postJson('/api/v1/auth/complete-invitation', [
            'token' => 'unknown', 'password' => 'a-new-password', 'password_confirmation' => 'a-new-password', 'locale' => 'en',
        ]);

        for ($i = 0; $i < 10; $i++) {
            $attempt()->assertUnprocessable();
        }

        $attempt()->assertTooManyRequests()->assertJsonPath('message', __('passwords.throttled'));
    }

    /**
     * @param  array<string, string>  $headers
     */
    private function login(string $login, string $password, array $headers = []): TestResponse
    {
        return $this->postJson('/api/v1/auth/login', ['email' => $login, 'password' => $password], $headers);
    }
}
