<?php

namespace App\Modules\Auth;

use App\Modules\Auth\Contracts\AuthServiceContract;
use App\Modules\Auth\Http\Middleware\UseRequestLocale;
use App\Modules\Auth\Services\AuthService;
use Closure;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AuthServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(AuthServiceContract::class, AuthService::class);
    }

    public function boot(): void
    {
        // Per account and address against guessing one password, and per address against
        // trying many accounts. The second is wide because the whole bakery shares one
        // address and signs in around the same shift change.
        RateLimiter::for('login', function (Request $request): array {
            $login = $request->input('email');
            $account = is_string($login) ? Str::lower($login) : '';

            return [
                Limit::perMinute(5)->by('account:'.$account.'|'.$request->ip())->response($this->tooManyAttempts('auth.throttle')),
                Limit::perMinute(30)->by('ip:'.$request->ip())->response($this->tooManyAttempts('auth.throttle')),
            ];
        });

        RateLimiter::for('complete-invitation', fn (Request $request): Limit => Limit::perMinute(10)
            ->by($request->ip())
            ->response($this->tooManyAttempts('passwords.throttled')));
    }

    /**
     * Throttling runs before UseRequestLocale, so the message picks the language itself.
     */
    private function tooManyAttempts(string $messageKey): Closure
    {
        return function (Request $request, array $headers) use ($messageKey): JsonResponse {
            $locale = $request->getPreferredLanguage(UseRequestLocale::SUPPORTED_LOCALES);

            return response()->json([
                'message' => __($messageKey, ['seconds' => $headers['Retry-After']], $locale),
            ], 429, $headers);
        };
    }
}
