<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;

/** "Mot de passe oublié" e-mail, in French (Laravel's default one is in English). */
class ResetPasswordNotification extends ResetPassword
{
    public function toMail($notifiable): MailMessage
    {
        $minutes = config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60);

        return (new MailMessage)
            ->subject('Choisir un nouveau mot de passe — Marchés maraîchers du Bénin')
            ->greeting('Bonjour '.$notifiable->name.',')
            ->line('Vous avez demandé à changer le mot de passe de votre compte. Appuyez sur le bouton ci-dessous pour en choisir un nouveau.')
            ->action('Choisir un nouveau mot de passe', $this->resetUrl($notifiable))
            ->line('Ce lien est valable '.$minutes.' minutes et ne fonctionne qu’une fois.')
            ->line('Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.')
            ->salutation('L’équipe des Marchés maraîchers du Bénin');
    }
}
