<?php

namespace Tests\Feature;

use App\Jobs\GenerateScheduleSuggestion;
use App\Models\User;
use App\Modules\Auth\Http\Middleware\UseRequestLocale;
use App\Modules\Scheduling\DTOs\SuggestionRequestData;
use App\Modules\Scheduling\Services\ScheduleSuggestionRuns;
use App\Modules\Staff\Models\Employee;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Tests\Support\BuildsBakery;
use Tests\TestCase;

/**
 * Each user's own language (ProjectPlan.md §21a): picked from the language menu by an admin
 * or an employee alike, and the language the API answers in.
 */
class LocaleTest extends TestCase
{
    use BuildsBakery;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_an_admin_without_an_employee_changes_their_language(): void
    {
        $admin = User::factory()->create(['locale' => 'en']);
        $admin->assignRole('admin');

        $this->actingAs($admin)->putJson('/api/v1/auth/locale', ['locale' => 'nl'])
            ->assertOk()
            ->assertJsonPath('data.locale', 'nl');

        $this->assertSame('nl', $admin->refresh()->locale);
    }

    public function test_a_language_the_app_does_not_have_is_refused(): void
    {
        $user = User::factory()->create(['locale' => 'en']);
        $user->assignRole('user');

        $this->actingAs($user)->putJson('/api/v1/auth/locale', ['locale' => 'de'])->assertUnprocessable();

        $this->assertSame('en', $user->refresh()->locale);
    }

    public function test_the_api_answers_in_the_users_language(): void
    {
        $user = User::factory()->create(['locale' => 'tr']);
        $user->assignRole('user');
        Employee::create(['user_id' => $user->id, 'first_name' => 'Ayse', 'last_name' => 'Test', 'employee_type' => 'vast', 'pay_type' => 'hourly', 'hourly_rate' => 20, 'is_active' => true]);
        $tomorrow = now()->addDay()->toDateString();

        // Annual leave asked for tomorrow is too short notice - the refusal comes in Turkish.
        $this->actingAs($user)->postJson('/api/v1/me/leave-requests', ['start_date' => $tomorrow, 'end_date' => $tomorrow])
            ->assertUnprocessable()
            ->assertJsonPath('errors.start_date.0', trans('leave.insufficient_notice', ['days' => 14], 'tr'));

        // So do validation messages, with the field's own name.
        $this->actingAs($user)->postJson('/api/v1/me/leave-requests', ['end_date' => $tomorrow])
            ->assertUnprocessable()
            ->assertJsonPath('errors.start_date.0', 'başlangıç tarihi alanı zorunludur.');
    }

    public function test_a_failed_generate_run_reports_in_the_language_of_whoever_started_it(): void
    {
        $this->buildBakery();
        $runs = app(ScheduleSuggestionRuns::class);
        $runId = $runs->create();
        $request = new SuggestionRequestData('2027-01-03', collect($this->lines)->pluck('id')->all(), ['day'], null, SuggestionRequestData::RANKING_FAIR, User::factory()->create()->id);

        // The queue worker has no request of its own: it runs in English until told otherwise.
        app()->setLocale('en');
        GenerateScheduleSuggestion::dispatchSync($runId, $request, 'tr');

        // No planner in tests, so the run fails - and says so in Turkish.
        $this->assertSame(
            trans('scheduling.planner_unavailable', ['reason' => trans('scheduling.planner_not_configured', [], 'tr')], 'tr'),
            $runs->find($runId)['message'],
        );
        $this->assertSame('en', app()->getLocale());
    }

    public function test_before_login_the_browsers_language_is_used(): void
    {
        $request = Request::create('/api/v1/auth/login', 'POST', server: ['HTTP_ACCEPT_LANGUAGE' => 'uk-UA,uk;q=0.9,en;q=0.5']);

        (new UseRequestLocale)->handle($request, fn () => new Response);

        $this->assertSame('uk', app()->getLocale());
    }
}
