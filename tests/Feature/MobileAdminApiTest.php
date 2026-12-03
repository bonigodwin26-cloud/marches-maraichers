<?php

namespace Tests\Feature;

use App\Models\ContactRequest;
use App\Models\Market;
use App\Models\PriceObservation;
use App\Models\Producer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MobileAdminApiTest extends TestCase
{
    use RefreshDatabase;

    private Market $market;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->market = Market::create(['name' => 'Dantokpa', 'commune' => 'Cotonou']);
        $this->product = Product::create(['name' => 'Tomate', 'unit' => 'kg', 'slug' => 'tomate']);
    }

    private function actingAsAdmin(): User
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($admin, ['mobile']);

        return $admin;
    }

    private function pendingPrice(User $collector): PriceObservation
    {
        return PriceObservation::create([
            'product_id' => $this->product->id, 'market_id' => $this->market->id,
            'collected_by' => $collector->id, 'price_xof' => 450, 'unit_snapshot' => 'kg',
            'observed_at' => now(), 'status' => 'pending',
        ]);
    }

    public function test_buyers_cannot_use_the_admin_api(): void
    {
        Sanctum::actingAs(User::factory()->create(), ['mobile']);

        $this->getJson('/api/mobile/v1/admin/dashboard')->assertForbidden();
        $this->postJson('/api/mobile/v1/admin/prices', [])->assertForbidden();
    }

    public function test_admins_without_two_factor_get_an_explicit_error(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true])->save();
        Sanctum::actingAs($admin, ['mobile']);

        $this->getJson('/api/mobile/v1/admin/dashboard')
            ->assertForbidden()
            ->assertJsonPath('code', 'two_factor_required');
    }

    public function test_login_payload_flags_admins(): void
    {
        $this->actingAsAdmin();

        $this->getJson('/api/mobile/v1/me')->assertOk()->assertJsonPath('data.user.is_admin', true);
    }

    public function test_admin_can_enter_a_price_sheet_which_stays_pending(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/mobile/v1/admin/prices', [
            'product_id' => $this->product->id,
            'market_id' => $this->market->id,
            'price_xof' => 450,
            'available_quantity' => 120,
            'observed_at' => now()->subMinute()->toIso8601String(),
        ])->assertCreated()->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('price_observations', ['price_xof' => 450, 'unit_snapshot' => 'kg', 'status' => 'pending']);
        $this->getJson('/api/mobile/v1/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.pending_price_count', 1)
            ->assertJsonPath('data.pending_prices.0.available_quantity', 120);
    }

    public function test_price_sheet_requires_product_market_and_price(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/mobile/v1/admin/prices', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['product_id', 'market_id', 'price_xof', 'observed_at']);
    }

    public function test_admin_can_publish_a_pending_price_once(): void
    {
        $admin = $this->actingAsAdmin();
        $price = $this->pendingPrice($admin);

        $this->patchJson('/api/mobile/v1/admin/prices/'.$price->id, ['decision' => 'published'])->assertOk();
        $this->assertSame('published', $price->fresh()->status);

        $this->patchJson('/api/mobile/v1/admin/prices/'.$price->id, ['decision' => 'rejected'])->assertStatus(409);
    }

    public function test_approving_a_request_requires_a_producer_and_shares_contact(): void
    {
        $admin = $this->actingAsAdmin();
        $buyer = User::factory()->create();
        $producer = Producer::create(['name' => 'Coop Adjovi', 'phone' => '+22901000000', 'market_id' => $this->market->id]);
        $request = ContactRequest::create([
            'buyer_id' => $buyer->id, 'product_id' => $this->product->id, 'market_id' => $this->market->id,
            'price_observation_id' => $this->pendingPrice($admin)->id, 'phone' => '+22902000000', 'status' => 'pending',
        ]);

        $this->patchJson('/api/mobile/v1/admin/requests/'.$request->id, ['decision' => 'approved'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['producer_id']);

        $this->patchJson('/api/mobile/v1/admin/requests/'.$request->id, ['decision' => 'approved', 'producer_id' => $producer->id])
            ->assertOk();

        $this->assertDatabaseHas('contact_requests', ['id' => $request->id, 'status' => 'approved', 'producer_id' => $producer->id, 'reviewed_by' => $admin->id]);
    }

    public function test_admin_can_add_markets_producers_and_products_from_the_phone(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();

        $this->postJson('/api/mobile/v1/admin/markets', ['name' => 'Marché de Glazoué', 'commune' => 'Glazoué'])->assertCreated();
        $market = Market::where('name', 'Marché de Glazoué')->firstOrFail();
        $this->post('/api/mobile/v1/admin/products', [
            'name' => 'Carotte', 'unit' => 'kg', 'image' => UploadedFile::fake()->image('carotte.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated();
        $this->postJson('/api/mobile/v1/admin/producers', ['name' => 'Coop Glazoué', 'phone' => '0197', 'market_id' => $market->id])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');
        $this->postJson('/api/mobile/v1/admin/producers', ['name' => 'Coop Glazoué', 'phone' => '+22997000001', 'market_id' => $market->id])->assertCreated();

        $this->assertNotNull(Product::where('name', 'Carotte')->value('image_path'));
        $this->getJson('/api/mobile/v1/admin/catalog')->assertOk()
            ->assertJsonFragment(['name' => 'Coop Glazoué'])
            ->assertJsonFragment(['detail' => '1 producteur']);

        $this->patchJson('/api/mobile/v1/admin/markets/'.$market->id.'/toggle')->assertOk()->assertJsonPath('data.is_active', false);
        $this->assertDatabaseHas('audit_logs', ['action' => 'market.status_changed']);
    }

    public function test_catalog_endpoints_are_reserved_to_admins(): void
    {
        Sanctum::actingAs(User::factory()->create(), ['mobile']);

        $this->postJson('/api/mobile/v1/admin/markets', ['name' => 'X'])->assertForbidden();
        $this->getJson('/api/mobile/v1/admin/catalog')->assertForbidden();
    }

    public function test_admin_can_grant_the_collector_role(): void
    {
        $this->actingAsAdmin();
        $user = User::factory()->create();

        $this->getJson('/api/mobile/v1/admin/collectors')->assertOk()->assertJsonFragment(['email' => $user->email]);
        $this->patchJson('/api/mobile/v1/admin/collectors/'.$user->id)->assertOk()->assertJsonPath('data.is_collector', true);
    }

    public function test_user_can_change_the_profile_photo_from_the_phone(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($user = User::factory()->create(), ['mobile']);

        $this->post('/api/mobile/v1/me/avatar', ['avatar' => UploadedFile::fake()->image('moi.jpg')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('data.user.name', $user->name);

        $this->assertNotNull($user->fresh()->avatar_path);
        $this->getJson('/api/mobile/v1/me')->assertJsonPath('data.user.avatar_url', fn ($url) => is_string($url) && $url !== '');
    }
}
