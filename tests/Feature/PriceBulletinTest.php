<?php

namespace Tests\Feature;

use App\Models\Market;
use App\Models\PriceObservation;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PriceBulletinTest extends TestCase
{
    use RefreshDatabase;

    private function observe(Product $product, Market $market, int $price, string $when, string $status = 'published'): PriceObservation
    {
        return PriceObservation::create([
            'product_id' => $product->id, 'market_id' => $market->id, 'collected_by' => User::factory()->create()->id,
            'price_xof' => $price, 'unit_snapshot' => 'kg', 'observed_at' => $when, 'status' => $status,
        ]);
    }

    public function test_home_bulletin_shows_latest_price_per_product_and_market_with_its_change(): void
    {
        $tomato = Product::create(['name' => 'Tomate', 'unit' => 'kg', 'slug' => 'tomate']);
        $dantokpa = Market::create(['name' => 'Dantokpa', 'commune' => 'Cotonou']);
        $this->observe($tomato, $dantokpa, 480, now()->subDays(7)->toDateTimeString());
        $this->observe($tomato, $dantokpa, 999, now()->subDays(3)->toDateTimeString(), 'pending'); // ignored: not published
        $this->observe($tomato, $dantokpa, 450, now()->subDay()->toDateTimeString());

        $this->get(route('home'))->assertOk()->assertViewHas('props.observations', function ($rows): bool {
            return $rows->count() === 1
                && $rows[0]['price_xof'] === 450
                && $rows[0]['previous_price_xof'] === 480
                && $rows[0]['change_percent'] === -6.3;
        });
    }

    public function test_first_observation_has_no_change(): void
    {
        $product = Product::create(['name' => 'Piment', 'unit' => 'kg', 'slug' => 'piment']);
        $market = Market::create(['name' => 'Bohicon', 'commune' => 'Bohicon']);
        $this->observe($product, $market, 1200, now()->subDay()->toDateTimeString());

        $this->get(route('prices.index'))->assertOk()->assertViewHas('props.items', fn ($rows): bool => $rows[0]['change_percent'] === null && $rows[0]['previous_price_xof'] === null);
    }
}
