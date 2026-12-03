<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuditLogLabelTest extends TestCase
{
    use RefreshDatabase;

    public function test_audit_entries_read_as_sentences_with_the_target_name(): void
    {
        $user = User::factory()->create(['name' => 'Awa']);
        $log = AuditLog::create(['user_id' => $user->id, 'action' => 'collector.role_changed', 'auditable_type' => User::class, 'auditable_id' => $user->id]);

        $this->assertSame('Rôle collecteur modifié', $log->label());
        $this->assertSame('Awa', $log->fresh()->targetLabel());

        $gone = AuditLog::create(['action' => 'unknown.action', 'auditable_type' => User::class, 'auditable_id' => 999]);
        $this->assertSame('unknown.action', $gone->label());
        $this->assertSame('Utilisateur n° 999', $gone->targetLabel());
    }
}
