<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MobileAppPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_download_page_is_public_and_explains_installation(): void
    {
        $this->get(route('mobile.app'))
            ->assertOk()
            ->assertSee('Application mobile')
            ->assertSee('Télécharger l’APK')
            ->assertSee('même réseau Wi-Fi');
    }

    public function test_unknown_page_uses_the_localized_404_view(): void
    {
        $this->get('/cette-page-nexiste-pas')
            ->assertNotFound()
            ->assertSee('Page introuvable')
            ->assertSee('Retour à l’accueil');
    }

    public function test_download_returns_503_when_no_release_is_published(): void
    {
        Storage::fake('mobile_updates');

        $this->get(route('mobile.app.download'))->assertStatus(503);
    }

    public function test_signed_download_link_is_available_without_login(): void
    {
        $this->getJson('/api/mobile/v1/app-update/download-url')
            ->assertOk()
            ->assertJsonStructure(['url']);
    }

    public function test_publish_command_stores_apk_and_refuses_older_codes(): void
    {
        Storage::fake('mobile_updates');
        $apk = tempnam(sys_get_temp_dir(), 'apk').'.apk';
        file_put_contents($apk, 'apk-factice');

        $this->artisan('mobile:publish-android', ['apk' => $apk, '--code' => 3, '--name' => '1.0.2', '--notes' => 'Nouveautés'])
            ->assertSuccessful();
        $this->artisan('mobile:publish-android', ['apk' => $apk, '--code' => 3, '--name' => '1.0.2'])
            ->assertFailed();
        @unlink($apk);

        $manifest = json_decode(Storage::disk('mobile_updates')->get('android.json'), true);
        $this->assertSame(3, $manifest['version_code']);
        $this->assertSame(hash('sha256', 'apk-factice'), $manifest['sha256']);
        $this->getJson('/api/mobile/v1/app-update')->assertOk()->assertJsonPath('version_name', '1.0.2');
        $this->get(route('mobile.app.download'))->assertOk();
    }

    public function test_publish_command_accepts_an_eas_link_without_a_local_file(): void
    {
        Storage::fake('mobile_updates');
        \Illuminate\Support\Facades\Http::fake([
            'expo.dev/artifacts/*' => \Illuminate\Support\Facades\Http::response('PK-apk-distante', 200),
            'example.test/*' => \Illuminate\Support\Facades\Http::response('<html>', 200),
        ]);

        $this->artisan('mobile:publish-android', ['apk' => 'https://example.test/page', '--code' => 4, '--name' => '1.0.3'])->assertFailed();
        $this->artisan('mobile:publish-android', ['apk' => 'https://expo.dev/artifacts/eas/x.apk', '--code' => 4, '--name' => '1.0.3'])->assertSuccessful();

        $this->assertSame('PK-apk-distante', Storage::disk('mobile_updates')->get('latest.apk'));
        $manifest = json_decode(Storage::disk('mobile_updates')->get('android.json'), true);
        $this->assertSame(hash('sha256', 'PK-apk-distante'), $manifest['sha256']);
    }

    public function test_published_apk_can_be_downloaded_without_login(): void
    {
        Storage::fake('mobile_updates');
        Storage::disk('mobile_updates')->put('android.json', json_encode([
            'version_code' => 3,
            'version_name' => '1.0.2',
            'sha256' => 'empreinte-factice',
        ], JSON_THROW_ON_ERROR));
        Storage::disk('mobile_updates')->put('latest.apk', 'apk-factice');

        $this->get(route('mobile.app'))
            ->assertOk()
            ->assertSee('Version publiée : 1.0.2');

        $response = $this->get(route('mobile.app.download'));
        $response->assertOk();
        $this->assertStringContainsString(
            'Marches-Maraichers-1.0.2.apk',
            (string) $response->headers->get('Content-Disposition'),
        );
    }
}
