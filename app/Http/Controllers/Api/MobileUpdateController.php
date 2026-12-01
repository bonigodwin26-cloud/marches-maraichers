<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MobileUpdateController extends Controller
{
    /** Files on the "mobile_updates" disk (local storage, or Supabase Storage on Render). */
    public const MANIFEST_PATH = 'android.json';

    public const APK_PATH = 'latest.apk';

    public function show(): JsonResponse
    {
        $manifest = $this->manifest();

        return response()->json([
            'version_code' => (int) $manifest['version_code'],
            'version_name' => (string) $manifest['version_name'],
            'release_notes' => (string) ($manifest['release_notes'] ?? ''),
            'sha256' => (string) ($manifest['sha256'] ?? ''),
            'mandatory' => (bool) ($manifest['mandatory'] ?? false),
        ])->header('Cache-Control', 'no-store');
    }

    public function downloadUrl(): JsonResponse
    {
        return response()->json([
            'url' => URL::temporarySignedRoute(
                'api.mobile.app-update.download',
                now()->addMinutes(5),
            ),
        ]);
    }

    public function download(Request $request): StreamedResponse
    {
        $manifest = $this->manifest();
        abort_unless($this->disk()->exists(self::APK_PATH), 404, 'Le fichier de mise à jour est introuvable.');

        $version = preg_replace('/[^0-9.]/', '', (string) $manifest['version_name']) ?: 'latest';

        return $this->disk()->download(
            self::APK_PATH,
            'Marches-Maraichers-'.$version.'.apk',
            [
                'Content-Type' => 'application/vnd.android.package-archive',
                'Cache-Control' => 'private, no-store',
            ],
        );
    }

    private function disk(): Filesystem
    {
        return Storage::disk('mobile_updates');
    }

    /** @return array<string, mixed> */
    private function manifest(): array
    {
        $disk = $this->disk();
        abort_unless($disk->exists(self::MANIFEST_PATH), 503, 'Les mises à jour Android ne sont pas configurées.');

        $manifest = json_decode((string) $disk->get(self::MANIFEST_PATH), true);
        abort_unless(
            is_array($manifest)
                && isset($manifest['version_code'], $manifest['version_name'])
                && is_numeric($manifest['version_code'])
                && (int) $manifest['version_code'] > 0,
            503,
            'Le fichier de mise à jour Android est invalide.',
        );

        return $manifest;
    }
}
