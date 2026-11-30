<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactRequest;
use App\Models\Market;
use App\Models\PriceObservation;
use App\Models\Producer;
use App\Models\Product;
use App\Services\MarketReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Field admin panel for the mobile app: price sheet entry and validation queues.
 */
class MobileAdminController extends Controller
{
    public function dashboard(): JsonResponse
    {
        $pendingRequests = ContactRequest::with(['buyer', 'product', 'market'])
            ->where('status', 'pending')->latest()->take(50)->get();
        $pendingPrices = PriceObservation::with(['product', 'market', 'producer', 'collector'])
            ->where('status', 'pending')->latest('observed_at')->take(50)->get();

        return response()->json([
            'data' => [
                'pending_request_count' => ContactRequest::where('status', 'pending')->count(),
                'pending_price_count' => PriceObservation::where('status', 'pending')->count(),
                'transaction_count' => ContactRequest::whereNotNull('transaction_declared_at')->count(),
                'pending_requests' => $pendingRequests->map(fn (ContactRequest $item) => [
                    'id' => $item->id,
                    'created_at' => $item->created_at?->toIso8601String(),
                    'buyer' => $item->buyer?->name,
                    'organization' => $item->organization,
                    'phone' => $item->phone,
                    'product' => $item->product?->name,
                    'market' => $item->market?->name,
                    'market_id' => $item->market_id,
                    'requested_volume' => $item->requested_volume,
                    'message' => $item->message,
                ])->values(),
                'pending_prices' => $pendingPrices->map(fn (PriceObservation $item) => [
                    'id' => $item->id,
                    'product' => $item->product?->name,
                    'market' => $item->market?->name,
                    'producer' => $item->producer?->name,
                    'price_xof' => (int) $item->price_xof,
                    'unit_snapshot' => $item->unit_snapshot,
                    'available_quantity' => $item->available_quantity === null ? null : (float) $item->available_quantity,
                    'quality' => $item->quality,
                    'observed_at' => $item->observed_at?->toIso8601String(),
                    'collector' => $item->collector?->name,
                ])->values(),
            ],
        ]);
    }

    public function options(): JsonResponse
    {
        return response()->json([
            'data' => [
                'products' => Product::where('is_active', true)->orderBy('name')->get(['id', 'name', 'category', 'unit']),
                'markets' => Market::where('is_active', true)->orderBy('name')->get(['id', 'name', 'commune', 'department']),
                'producers' => Producer::with('market:id,name')->where('is_active', true)->orderBy('name')->get()
                    ->map(fn (Producer $item) => [
                        'id' => $item->id,
                        'name' => $item->name,
                        'phone' => $item->phone,
                        'market_id' => $item->market_id,
                        'market' => $item->market?->name,
                        'commune' => $item->commune,
                    ])->values(),
            ],
        ]);
    }

    public function storePrice(Request $request, MarketReview $review): JsonResponse
    {
        $observation = $review->storePrice($review->validatePrice($request), $request->user());

        return response()->json([
            'message' => 'Fiche prix enregistrée. Elle sera publiée après validation.',
            'data' => ['id' => $observation->id, 'status' => $observation->status],
        ], 201);
    }

    public function reviewPrice(Request $request, PriceObservation $priceObservation, MarketReview $review): JsonResponse
    {
        abort_unless($priceObservation->status === 'pending', 409, 'Cette fiche a déjà été traitée.');
        $data = $review->validatePriceDecision($request);
        $review->reviewPrice($priceObservation, $data, $request->user());

        return response()->json([
            'message' => $data['decision'] === 'published' ? 'Prix validé et publié.' : 'Fiche prix refusée.',
        ]);
    }

    public function reviewRequest(Request $request, ContactRequest $contactRequest, MarketReview $review): JsonResponse
    {
        abort_unless($contactRequest->status === 'pending', 409, 'Cette demande a déjà été traitée.');
        $data = $review->validateRequestDecision($request, $contactRequest);
        $review->reviewRequest($contactRequest, $data, $request->user());

        return response()->json([
            'message' => $data['decision'] === 'approved' ? 'Demande approuvée. Les notifications sont envoyées.' : 'Demande rejetée.',
        ]);
    }
}
