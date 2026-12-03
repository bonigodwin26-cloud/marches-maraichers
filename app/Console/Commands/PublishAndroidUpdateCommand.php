<?php

namespace App\Console\Commands;

use App\Http\Controllers\Api\MobileUpdateController;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Publishes an Android APK on the "mobile_updates" disk: the APK first, then the manifest the app
 * and the /application-mobile page read. Run it with MEDIA_S3_* set to publish on Supabase (Render).
 */
class PublishAndroidUpdateCommand extends Command
{
    protected $signature = 'mobile:publish-android
        {apk : Chemin du fichier APK ou lien https du build EAS}
        {--code= : versionCode Android (strictement supérieur à la version publiée)}
        {--name= : Numéro de version affiché, par exemple 1.0.2}
        {--notes= : Nouveautés de la version}
        {--mandatory : Mise à jour obligatoire}';

    protected $description = 'Publie une nouvelle APK Android pour la page Application mobile et la mise à jour dans l’app';

    public function handle(): int
    {
        $apk = (string) $this->argument('apk');
        $code = (int) $this->option('code');
        $name = (string) $this->option('name');

        $remote = (bool) preg_match('#^https://#i', $apk);
        if (! $remote && (! is_file($apk) || strtolower(pathinfo($apk, PATHINFO_EXTENSION)) !== 'apk')) {
            $this->error('Indiquez une APK Android existante ou son lien https (build EAS).');

            return self::FAILURE;
        }
        if ($code < 1 || ! preg_match('/^\d+\.\d+\.\d+$/', $name)) {
            $this->error('Indiquez --code (entier) et --name (format 1.2.3).');

            return self::FAILURE;
        }

        $disk = Storage::disk('mobile_updates');
        if ($disk->exists(MobileUpdateController::MANIFEST_PATH)) {
            $current = json_decode((string) $disk->get(MobileUpdateController::MANIFEST_PATH), true);
            $currentCode = (int) ($current['version_code'] ?? 0);
            if ($code <= $currentCode) {
                $this->error("Le code {$code} doit être supérieur à la version publiée ({$currentCode}).");

                return self::FAILURE;
            }
        }

        if ($remote) {
            // EAS artifact link: kept in memory and sent on, nothing written to the local disk.
            $this->line('Téléchargement de l’APK depuis le lien…');
            $content = \Illuminate\Support\Facades\Http::timeout(600)->get($apk)->throw()->body();
            if (! str_starts_with($content, "PK")) {
                $this->error('Le lien ne renvoie pas une APK.');

                return self::FAILURE;
            }
            $disk->put(MobileUpdateController::APK_PATH, $content);
            $sha256 = hash('sha256', $content);
            $bytes = strlen($content);
        } else {
            $stream = fopen($apk, 'rb');
            $disk->put(MobileUpdateController::APK_PATH, $stream);
            if (is_resource($stream)) {
                fclose($stream);
            }
            $sha256 = hash_file('sha256', $apk);
            $bytes = filesize($apk);
        }

        $disk->put(MobileUpdateController::MANIFEST_PATH, json_encode([
            'version_code' => $code,
            'version_name' => $name,
            'release_notes' => (string) $this->option('notes'),
            'sha256' => $sha256,
            'mandatory' => (bool) $this->option('mandatory'),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));

        $this->info("Mise à jour Android publiée : {$name} (code {$code}), ".round($bytes / 1048576, 1).' Mo.');

        return self::SUCCESS;
    }
}
