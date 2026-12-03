<?php

namespace App\Http\Responses;

use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;

/**
 * "Mot de passe oublié" with an address that has no account: answer exactly like a successful send
 * (same message, no error banner), so the page does not reveal which addresses are registered.
 * Other failures (too many requests) stay errors on the e-mail field.
 */
class PasswordResetLinkFailedResponse implements FailedPasswordResetLinkRequestResponse
{
    public function __construct(protected string $status) {}

    public function toResponse($request)
    {
        if ($this->status === Password::INVALID_USER) {
            return $request->wantsJson()
                ? response()->json(['message' => trans(Password::RESET_LINK_SENT)])
                : back()->with('status', trans(Password::RESET_LINK_SENT));
        }

        if ($request->wantsJson()) {
            throw ValidationException::withMessages(['email' => [trans($this->status)]]);
        }

        return back()->withInput($request->only('email'))->withErrors(['email' => trans($this->status)]);
    }
}
