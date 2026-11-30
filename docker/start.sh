#!/usr/bin/env bash
# Container entrypoint on Render: configure Apache, prepare Laravel, then serve.
set -euo pipefail
cd /var/www/html

# Render routes traffic to $PORT (10000 by default).
PORT="${PORT:-10000}"
sed -ri "s/^Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# bootstrap/app.php reads TRUSTED_PROXIES on every request: hand it to Apache's PHP workers.
if [ -n "${TRUSTED_PROXIES:-}" ]; then
    echo "PassEnv TRUSTED_PROXIES" > /etc/apache2/conf-enabled/trusted-proxies.conf
fi

# Render's generated secret is plain base64; Laravel expects the "base64:" prefix.
if [ -n "${APP_KEY:-}" ] && [[ "${APP_KEY}" != base64:* ]]; then
    export APP_KEY="base64:${APP_KEY}"
fi
# Render exposes the public https URL of the service.
export APP_URL="${APP_URL:-${RENDER_EXTERNAL_URL:-http://localhost}}"

php artisan migrate --force

# Uploaded photos (avatars, products, markets) live in storage/app/public and are served from /storage.
mkdir -p storage/app/public
php artisan storage:link --force

# Optional first admin account, created once from environment variables.
if [ -n "${MARKET_ADMIN_EMAIL:-}" ] && [ -n "${MARKET_ADMIN_PASSWORD:-}" ]; then
    # A bad value must not take the whole site down: report it and keep serving.
    php artisan market:admin:create --no-interaction --if-missing \
        --name="${MARKET_ADMIN_NAME:-Équipe marchés}" \
        --email="${MARKET_ADMIN_EMAIL}" \
        --password="${MARKET_ADMIN_PASSWORD}" \
        || echo "ATTENTION : compte admin non créé. Corrigez MARKET_ADMIN_EMAIL / MARKET_ADMIN_PASSWORD dans Render puis redéployez."
fi

# Optional demonstration prices (the seeder skips itself when demo data already exists).
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
    php artisan db:seed --class=DemoMarketSeeder --force
fi

# Bake env values into the config cache: Apache's PHP workers then never read the environment.
php artisan config:cache
php artisan route:cache
php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache

exec apache2-foreground
