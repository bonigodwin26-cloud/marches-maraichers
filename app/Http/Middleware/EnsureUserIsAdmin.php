<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user?->is_admin, 403);

        if (! $user->two_factor_confirmed_at) {
            // The mobile app cannot follow a redirect to the web security page: explain instead.
            if ($request->expectsJson() || $request->is('api/*')) {
                return response()->json([
                    'message' => 'Activez la double authentification depuis la page Sécurité du site pour accéder à l’administration.',
                    'code' => 'two_factor_required',
                ], 403);
            }

            return redirect()->route('security.edit');
        }

        return $next($request);
    }
}
