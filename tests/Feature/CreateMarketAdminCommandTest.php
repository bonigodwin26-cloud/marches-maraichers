<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreateMarketAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_creates_a_verified_admin_from_options_and_is_idempotent(): void
    {
        $options = ['--name' => 'Équipe', '--email' => 'Admin@Example.test', '--password' => 'motdepasse-long-123', '--if-missing' => true, '--no-interaction' => true];

        $this->artisan('market:admin:create', $options)->assertSuccessful();
        $this->artisan('market:admin:create', $options)->assertSuccessful();

        $this->assertSame(1, User::count());
        $admin = User::first();
        $this->assertSame('admin@example.test', $admin->email);
        $this->assertTrue($admin->is_admin);
        $this->assertNotNull($admin->email_verified_at);
    }

    public function test_a_short_password_fails_with_a_readable_message(): void
    {
        $this->artisan('market:admin:create', ['--name' => 'Équipe', '--email' => 'admin@example.test', '--password' => 'court', '--no-interaction' => true])
            ->expectsOutputToContain('au moins 12 caractères')
            ->assertFailed();

        $this->assertSame(0, User::count());
    }
}
