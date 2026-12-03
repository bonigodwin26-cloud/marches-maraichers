<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Notifications\ResetPasswordNotification as ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->skipUnlessFortifyHas(Features::resetPasswords());
    }

    public function test_reset_password_link_screen_can_be_rendered(): void
    {
        $response = $this->get(route('password.request'));

        $response->assertOk();
    }

    public function test_reset_password_link_can_be_requested(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post(route('password.request'), ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class);
    }

    public function test_reset_email_and_messages_are_in_french(): void
    {
        Notification::fake();

        $user = User::factory()->create(['name' => 'Awa']);

        $this->post(route('password.request'), ['email' => $user->email])
            ->assertSessionHas('status', __('passwords.sent'));
        $this->assertStringStartsWith('Si un compte correspond', __('passwords.sent'));

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
            $mail = $notification->toMail($user);
            $this->assertStringStartsWith('Choisir un nouveau mot de passe', $mail->subject);
            $this->assertSame('Bonjour Awa,', $mail->greeting);
            $this->assertStringContainsString('/reset-password/'.$notification->token, $mail->actionUrl);
            $html = (string) $mail->render();
            $this->assertStringContainsString('copiez et collez ce lien', $html);
            $this->assertStringNotContainsString('Reset Password', $html);

            return true;
        });
    }

    public function test_unknown_address_looks_like_a_successful_request(): void
    {
        Notification::fake();

        $this->post(route('password.email'), ['email' => 'personne@example.test'])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('status', __('passwords.sent'));

        Notification::assertNothingSent();
    }

    public function test_weak_password_gets_readable_french_messages_with_production_rules(): void
    {
        \Illuminate\Support\Facades\Http::fake(['api.pwnedpasswords.com/*' => \Illuminate\Support\Facades\Http::response('', 200)]);
        \Illuminate\Validation\Rules\Password::defaults(fn () => \Illuminate\Validation\Rules\Password::min(12)->mixedCase()->letters()->numbers()->symbols()->uncompromised());
        $user = User::factory()->create();
        $token = \Illuminate\Support\Facades\Password::broker()->createToken($user);

        $this->from('/reset-password/'.$token)->post(route('password.update'), [
            'token' => $token, 'email' => $user->email, 'password' => 'Nouveau2026', 'password_confirmation' => 'Nouveau2026',
        ])->assertSessionHasErrors(['password' => 'Au moins 12 caractères.']);

        $errors = session('errors')->get('password');
        $this->assertContains('Au moins un symbole (par exemple ! ? # @ -).', $errors);
        foreach ($errors as $message) {
            $this->assertStringNotContainsString('validation.', $message);
        }
    }

    public function test_reset_password_screen_can_be_rendered(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post(route('password.request'), ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
            $response = $this->get(route('password.reset', $notification->token));

            $response->assertOk();

            return true;
        });
    }

    public function test_password_can_be_reset_with_valid_token(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post(route('password.request'), ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
            $response = $this->post(route('password.update'), [
                'token' => $notification->token,
                'email' => $user->email,
                'password' => 'password',
                'password_confirmation' => 'password',
            ]);

            $response
                ->assertSessionHasNoErrors()
                ->assertRedirect(route('login', absolute: false));

            return true;
        });
    }
}
