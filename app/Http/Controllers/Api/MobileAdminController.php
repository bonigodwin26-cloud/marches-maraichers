<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactRequest;
use App\Models\Market;
use App\Models\PriceObservation;
use App\Models\Producer;
use App\Models\Product;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\MarketReview;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Field admin panel for the mobile app: price sheet entry and validation queues.
 */
class MobileAdminController extends Controller
{
    private const PHONE_RULE = 'regex:/^\\+[1-9][0-9]{7,14}$/';

    public function __construct(private readonly AuditLogger $auditLogger) {}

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

    /** Markets, producers and products, active or not, for the catalogue screen. */
    public function catalog(): JsonResponse
    {
        $image = fn (?string $path) => $path ? Storage::disk('public')->url($path) : null;

        return response()->json([
            'data' => [
                'markets' => Market::withCount('producers')->orderBy('name')->get()->map(fn (Market $item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'subtitle' => collect([$item->commune, $item->department])->filter()->implode(' · '),
                    'detail' => $item->producers_count.' producteur'.($item->producers_count > 1 ? 's' : ''),
                    'is_active' => (bool) $item->is_active,
                    'image_url' => $image($item->image_path),
                ])->values(),
                'producers' => Producer::with('market:id,name')->orderBy('name')->get()->map(fn (Producer $item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'subtitle' => collect([$item->market?->name, $item->commune])->filter()->implode(' · '),
                    'detail' => $item->phone,
                    'is_active' => (bool) $item->is_active,
                    'image_url' => null,
                ])->values(),
                'products' => Product::orderBy('name')->get()->map(fn (Product $item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'subtitle' => collect([$item->category, $item->unit])->filter()->implode(' · '),
                    'detail' => null,
                    'is_active' => (bool) $item->is_active,
                    'image_url' => $image($item->image_path),
                ])->values(),
            ],
        ]);
    }

    public function storeMarket(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'commune' => ['nullable', 'string', 'max:100'],
            'department' => ['nullable', 'string', 'max:100'],
            'opening_hours' => ['nullable', 'string', 'max:160'],
            'contact_phone' => ['nullable', 'string', self::PHONE_RULE],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);
        $data = $this->withImage($request, $data, 'markets');
        $market = Market::create($data);
        $this->auditLogger->record($request, 'market.created', $market);

        return response()->json(['message' => 'Marché ajouté.', 'data' => ['id' => $market->id]], 201);
    }

    public function storeProducer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:140'],
            'organization' => ['nullable', 'string', 'max:160'],
            'phone' => ['required', 'string', self::PHONE_RULE],
            'market_id' => ['required', 'exists:markets,id'],
            'commune' => ['nullable', 'string', 'max:100'],
            'notification_consent' => ['nullable', 'boolean'],
        ], ['phone.regex' => 'Le téléphone doit être au format international, par exemple +22997000000.']);
        $data['notification_consent'] = $request->boolean('notification_consent');
        $producer = Producer::create($data);
        $this->auditLogger->record($request, 'producer.created', $producer);

        return response()->json(['message' => 'Producteur ajouté au répertoire.', 'data' => ['id' => $producer->id]], 201);
    }

    public function storeProduct(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:80'],
            'unit' => ['required', 'string', 'max:100'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);
        $data = $this->withImage($request, $data, 'products');
        $data['slug'] = Str::slug($data['name']).'-'.Str::random(5);
        $product = Product::create($data);
        $this->auditLogger->record($request, 'product.created', $product);

        return response()->json(['message' => 'Produit ajouté au catalogue.', 'data' => ['id' => $product->id]], 201);
    }

    public function toggle(Request $request, string $type, int $id): JsonResponse
    {
        /** @var class-string<Model> $class */
        $class = ['markets' => Market::class, 'producers' => Producer::class, 'products' => Product::class][$type];
        $item = $class::findOrFail($id);
        $item->update(['is_active' => ! $item->is_active]);
        $this->auditLogger->record($request, Str::singular($type).'.status_changed', $item, ['is_active' => $item->is_active]);

        return response()->json([
            'message' => $item->is_active ? 'Réactivé.' : 'Désactivé : il n’apparaît plus dans l’application.',
            'data' => ['is_active' => (bool) $item->is_active],
        ]);
    }

    public function collectors(): JsonResponse
    {
        return response()->json([
            'data' => User::where('is_admin', false)->whereNotNull('email_verified_at')->orderByDesc('is_collector')->orderBy('name')->take(200)
                ->get(['id', 'name', 'email', 'is_collector'])
                ->map(fn (User $user) => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'is_collector' => (bool) $user->is_collector])
                ->values(),
        ]);
    }

    public function toggleCollector(Request $request, User $user): JsonResponse
    {
        abort_if($user->is_admin, 422, 'Le rôle d’un administrateur ne peut pas être modifié ici.');
        $user->forceFill(['is_collector' => ! $user->is_collector])->save();
        $this->auditLogger->record($request, 'collector.role_changed', $user, ['is_collector' => $user->is_collector]);

        return response()->json([
            'message' => $user->is_collector ? 'Rôle collecteur accordé à '.$user->name.'.' : 'Rôle collecteur retiré à '.$user->name.'.',
            'data' => ['is_collector' => (bool) $user->is_collector],
        ]);
    }

    /** @param  array<string, mixed>  $data  @return array<string, mixed> */
    private function withImage(Request $request, array $data, string $folder): array
    {
        if ($request->hasFile('image')) {
            $data['image_path'] = $request->file('image')->store($folder, 'public');
        }
        unset($data['image']);

        return $data;
    }
}
