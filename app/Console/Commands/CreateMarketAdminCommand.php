<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;

class CreateMarketAdminCommand extends Command
{
    protected $signature = 'market:admin:create
        {--name= : Nom (sinon demandé)}
        {--email= : Adresse e-mail (sinon demandée)}
        {--password= : Mot de passe (sinon demandé)}
        {--if-missing : Ne rien faire si ce compte existe déjà (démarrage automatique)}';

    protected $description = 'Créer le compte de l’équipe qui administre les marchés';

    public function handle(): int
    {
        $name = trim((string) ($this->option('name') ?: $this->ask('Nom de l’administrateur')));
        $email = strtolower(trim((string) ($this->option('email') ?: $this->ask('Adresse e-mail'))));

        if ($this->option('if-missing') && User::where('email', $email)->exists()) {
            $this->info("Compte administrateur déjà présent : {$email}");

            return self::SUCCESS;
        }

        $password = (string) ($this->option('password') ?: $this->secret('Mot de passe (12 caractères minimum)'));

        $validator = Validator::make(
            ['name' => $name, 'email' => $email, 'password' => $password],
            [
                'name' => ['required', 'string', 'max:120'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'password' => ['required', 'string', 'min:12'],
            ],
            // Explicit messages: the app ships no translated validation file for the console.
            [
                'name.required' => 'Le nom est obligatoire.',
                'name.max' => 'Le nom ne doit pas dépasser 120 caractères.',
                'email.required' => 'L’adresse e-mail est obligatoire.',
                'email.email' => 'L’adresse e-mail n’est pas valide.',
                'email.unique' => 'Un compte existe déjà avec cette adresse e-mail.',
                'password.required' => 'Le mot de passe est obligatoire.',
                'password.min' => 'Le mot de passe doit contenir au moins 12 caractères.',
            ],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $admin = new User;
        $admin->name = $name;
        $admin->email = $email;
        $admin->password = $password;
        $admin->email_verified_at = Carbon::now();
        $admin->is_admin = true;
        $admin->save();

        $this->info("Compte administrateur créé : {$email}");

        return self::SUCCESS;
    }
}
