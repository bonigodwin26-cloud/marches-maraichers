<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @php($bulletinPage = str_starts_with($page, 'auth-'))
    @php($legacyPublicPage = in_array($page, ['home', 'prices', 'markets', 'products', 'about', 'detail', 'requests'], true))
    <meta name="theme-color" content="{{ $bulletinPage ? '#f4f6f0' : '#053c2e' }}">
    <title>{{ $title }} — Marchés maraîchers du Bénin</title>
    @if($bulletinPage)
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link rel="stylesheet" href="https://fonts.bunny.net/css?family=bricolage-grotesque:600,700,800|public-sans:400,500,600,700&display=swap">
    <link rel="stylesheet" href="{{ asset('css/bulletin.css') }}?v={{ filemtime(public_path('css/bulletin.css')) }}">
    {{-- Apply the saved theme before the first paint (no white flash in dark mode). --}}
    <script>try { if (localStorage.getItem('market-theme') === 'dark') document.documentElement.dataset.bulletinDark = '1'; } catch (e) {}</script>
    @else
    <link rel="stylesheet" href="{{ asset('css/marketplace.css') }}?v={{ filemtime(public_path('css/marketplace.css')) }}">
    <link rel="stylesheet" href="{{ asset('css/admin-console.css') }}?v={{ filemtime(public_path('css/admin-console.css')) }}">
    <link rel="stylesheet" href="{{ asset('css/user-console.css') }}?v={{ filemtime(public_path('css/user-console.css')) }}">
    @if($legacyPublicPage)
    {{-- The public pages keep their original design: original mobile polish, no bulletin layer. --}}
    <link rel="stylesheet" href="{{ asset('css/legacy/mobile-polish.css') }}?v={{ filemtime(public_path('css/legacy/mobile-polish.css')) }}">
    @else
    <link rel="stylesheet" href="{{ asset('css/mobile-polish.css') }}?v={{ filemtime(public_path('css/mobile-polish.css')) }}">
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link rel="stylesheet" href="https://fonts.bunny.net/css?family=bricolage-grotesque:600,700,800|public-sans:400,500,600,700&display=swap">
    <link rel="stylesheet" href="{{ asset('css/console-bulletin.css') }}?v={{ filemtime(public_path('css/console-bulletin.css')) }}">
    @endif
    @endif
    {{-- Phone readability and touch targets, last so it wins on every page. --}}
    <link rel="stylesheet" href="{{ asset('css/mobile-readability.css') }}?v={{ filemtime(public_path('css/mobile-readability.css')) }}">
</head>
<body class="{{ $bulletinPage ? 'bl-body' : 'market-app' }}" data-page="{{ $page }}">
    @if($bulletinPage)<script>if (document.documentElement.dataset.bulletinDark) document.body.dataset.theme = 'dark';</script>@endif
    <div id="marketplace-root"></div>
    <script>window.marketplaceConfig = {{ Illuminate\Support\Js::from([
        'page' => $page,
        'props' => $props,
        'routes' => [
            'home' => route('home'),
            'prices' => route('prices.index'),
            'markets' => route('markets.index'),
            'products' => route('products.index'),
            'about' => route('about'),
            'privacy' => route('privacy'),
            'mobileApp' => route('mobile.app'),
            'login' => route('login'),
            'register' => route('register'),
            'requests' => auth()->check() ? route('my-requests') : route('login'),
            'buyerDashboard' => auth()->check() ? route('buyer.dashboard') : route('login'),
            'collectorDashboard' => auth()->check() && (auth()->user()->is_collector || auth()->user()->is_admin) ? route('collector.dashboard') : route('login'),
            'collectorPrices' => route('collector.prices.store'),
            'admin' => auth()->check() && auth()->user()->is_admin ? route('admin.index') : route('login'),
            'adminProducts' => route('admin.products.store'),
            'adminProductsPrefix' => url('/admin/produits'),
            'adminMarkets' => route('admin.markets.store'),
            'adminMarketsPrefix' => url('/admin/marches'),
            'adminProducers' => route('admin.producers.store'),
            'adminProducersPrefix' => url('/admin/producteurs'),
            'adminPrices' => route('admin.prices.store'),
            'adminReviewPrefix' => url('/admin/demandes'),
            'adminReviewPricePrefix' => url('/admin/prix'),
            'adminExportsPrefix' => url('/admin/exports'),
            'adminRetryPrefix' => url('/admin/notifications'),
            'adminCollectorsPrefix' => url('/admin/collecteurs'),
            'transactionPrefix' => url('/mes-demandes'),
            'loginStore' => route('login.store'),
            'registerStore' => route('register.store'),
            'passwordRequest' => route('password.request'),
            'passwordEmail' => route('password.email'),
            'passwordUpdate' => route('password.update'),
            'verificationSend' => route('verification.send'),
            'verificationCodeVerify' => route('verification.code.verify'),
            'verificationCodeResend' => route('verification.code.resend'),
            'twoFactorStore' => route('two-factor.login.store'),
            'confirmPasswordStore' => route('password.confirm.store'),
            'logout' => route('logout'),
            'profile' => auth()->check() ? route('profile.edit') : route('login'),
            'priceDetailPrefix' => url('/prix'),
            'contactPrefix' => url('/prix'),
            'priceAlerts' => url('/alertes-prix'),
        ],
        'user' => auth()->check() ? [
            'name' => auth()->user()->name,
            'avatarUrl' => auth()->user()->avatar_path ? \Illuminate\Support\Facades\Storage::disk('public')->url(auth()->user()->avatar_path) : null,
            'isAdmin' => auth()->user()->is_admin,
            'isCollector' => auth()->user()->is_collector || auth()->user()->is_admin,
        ] : null,
        'csrf' => csrf_token(),
        'query' => request()->query(),
    ]) }};</script>
    @vite('resources/js/marketplace.jsx')
</body>
</html>









