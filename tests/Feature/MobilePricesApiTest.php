<?php

namespace Tests\Feature;

use App\Models\Market;
use App\Models\PriceObservation;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MobilePricesApiTest extends TestCase
{
    use RefreshDatabase;

    private function observation(?string $quantity): PriceObservation
    {
        $collector = User::factory()->create();
        $market = Market::create(['name' => 'Grand-Popo', 'commune' => 'Grand-Popo']);
        $product = Product::create(['name' => 'Tomate', 'unit' => 'kg', 'slug' => 'tomate-'.uniqid()]);

        return PriceObservation::create([
            'product_id' => $product->id,
            'market_id' => $market->id,
            'collected_by' => $collector->id,
            'price_xof' => 450,
            'unit_snapshot' => 'kg',
            'available_quantity' => $quantity,
            'observed_at' => now(),
            'status' => 'published',
        ]);
    }

    public function test_price_list_and_detail_expose_available_quantity(): void
    {
        $observation = $this->observation('120.500');

        $this->getJson('/api/mobile/v1/prices')
            ->assertOk()
            ->assertJsonPath('data.0.available_quantity', 120.5);

        $this->getJson('/api/mobile/v1/prices/'.$observation->id)
            ->assertOk()
            ->assertJsonPath('data.available_quantity', 120.5);
    }

    public function test_missing_quantity_is_null(): void
    {
        $this->observation(null);

        $this->getJson('/api/mobile/v1/prices')
            ->assertOk()
            ->assertJsonPath('data.0.available_quantity', null);
    }
}
