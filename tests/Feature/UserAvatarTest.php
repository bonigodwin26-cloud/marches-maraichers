<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UserAvatarTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_header_receives_the_profile_photo_url(): void
    {
        Storage::fake('public');
        $user = User::factory()->create(['avatar_path' => 'avatars/godwin.jpg']);

        $this->actingAs($user)->get(route('buyer.dashboard'))
            ->assertOk()
            ->assertSee('avatarUrl', false)
            ->assertSee('godwin.jpg', false);
    }

    public function test_users_without_photo_get_no_avatar_url(): void
    {
        $this->actingAs(User::factory()->create(['avatar_path' => null]))
            ->get(route('buyer.dashboard'))
            ->assertOk()
            ->assertSee('avatarUrl\u0022:null', false)
            ->assertDontSee('avatars/', false);
    }
}
