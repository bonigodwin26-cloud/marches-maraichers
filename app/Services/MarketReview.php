<?php

namespace App\Services;

use App\Models\ContactRequest;
use App\Models\PriceObservation;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Admin workflows shared by the web console and the mobile admin API:
 * price sheet entry, price validation and contact request review.
 */
class MarketReview
{
    public function __construct(private MarketMessenger $messenger) {}

    public function validatePrice(Request $request): array
    {
        return $request->validate([
            'product_id' => ['required', 'exists:products,id'],
            'market_id' => ['required', 'exists:markets,id'],
            'producer_id' => ['nullable', 'exists:producers,id'],
            'price_xof' => ['required', 'integer', 'min:1', 'max:100000000'],
            'quality' => ['nullable', 'string', 'max:120'],
            'available_quantity' => ['nullable', 'numeric', 'gt:0', 'max:100000000'],
            'observed_at' => ['required', 'date', 'before_or_equal:now'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);
    }

    public function storePrice(array $data, User $collector): PriceObservation
    {
        $product = Product::findOrFail($data['product_id']);

        return PriceObservation::create($data + [
            'collected_by' => $collector->id,
            'unit_snapshot' => $product->unit,
            'status' => 'pending',
        ]);
    }

    public function validatePriceDecision(Request $request): array
    {
        return $request->validate([
            'decision' => ['required', 'in:published,rejected'],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);
    }

    public function reviewPrice(PriceObservation $observation, array $data, User $reviewer): void
    {
        abort_unless($observation->status === 'pending', 409);

        $observation->update([
            'status' => $data['decision'],
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
            'review_note' => $data['review_note'] ?? null,
        ]);

        if ($data['decision'] === 'published') {
            $this->messenger->pricePublished($observation->fresh(['product', 'market']));
        }
    }

    public function validateRequestDecision(Request $request): array
    {
        $data = $request->validate([
            'decision' => ['required', 'in:approved,rejected'],
            'producer_id' => ['nullable', 'exists:producers,id'],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);
        if ($data['decision'] === 'approved') {
            $request->validate(['producer_id' => ['required', 'exists:producers,id']]);
        }

        return $data;
    }

    public function reviewRequest(ContactRequest $contactRequest, array $data, User $reviewer): void
    {
        abort_unless($contactRequest->status === 'pending', 409);

        $contactRequest->update([
            'status' => $data['decision'],
            'producer_id' => $data['decision'] === 'approved' ? $data['producer_id'] : null,
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
            'admin_note' => $data['admin_note'] ?? null,
        ]);

        if ($data['decision'] === 'approved') {
            $this->messenger->approved($contactRequest->fresh(['buyer', 'product', 'market', 'producer']));
        } else {
            $this->messenger->rejected($contactRequest->fresh(['buyer', 'product', 'market']));
        }
    }
}
