<?php

namespace App\Modules\Auth\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Answers every API request in the user's own language (users.locale, ProjectPlan.md §21a):
 * validation errors and other messages. Before login it follows the browser's
 * Accept-Language, which the app sends as its current UI language.
 */
final class UseRequestLocale
{
    public const SUPPORTED_LOCALES = ['en', 'tr', 'nl', 'es', 'ro', 'uk'];

    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->user('sanctum')?->locale ?? $request->getPreferredLanguage(self::SUPPORTED_LOCALES);

        if (in_array($locale, self::SUPPORTED_LOCALES, true)) {
            app()->setLocale($locale);
        }

        return $next($request);
    }
}
