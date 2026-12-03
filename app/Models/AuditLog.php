<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class AuditLog extends Model
{
    /** Readable labels for the admin audit log (the raw keys such as "collector.role_changed" were shown). */
    public const LABELS = [
        'collector.role_changed' => 'Rôle collecteur modifié',
        'market.created' => 'Marché ajouté',
        'market.updated' => 'Marché modifié',
        'market.status_changed' => 'Marché activé ou désactivé',
        'producer.created' => 'Producteur ajouté',
        'producer.updated' => 'Producteur modifié',
        'producer.status_changed' => 'Producteur activé ou désactivé',
        'product.created' => 'Produit ajouté',
        'product.updated' => 'Produit modifié',
        'product.status_changed' => 'Produit activé ou désactivé',
    ];

    protected $fillable = ['user_id', 'action', 'auditable_type', 'auditable_id', 'metadata', 'ip_address'];

    protected function casts(): array
    {
        return ['metadata' => 'array'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return MorphTo<Model, $this> */
    public function auditable(): MorphTo
    {
        return $this->morphTo();
    }

    public function label(): string
    {
        return self::LABELS[$this->action] ?? $this->action;
    }

    /** The target's name when it still exists ("Godwin", "Marché Dantokpa"), else its type and number. */
    public function targetLabel(): string
    {
        $type = ['User' => 'Utilisateur', 'Market' => 'Marché', 'Product' => 'Produit', 'Producer' => 'Producteur'][class_basename((string) $this->auditable_type)] ?? class_basename((string) $this->auditable_type);
        $name = $this->auditable?->name ?? null;

        return $name ? $name : $type.' n° '.$this->auditable_id;
    }
}
