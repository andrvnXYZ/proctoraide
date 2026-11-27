<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Creates the administrator account.
 *
 * Run it with: php artisan db:seed --class=AdminSeeder
 * Sign in with the username "admin" and the password "adminproctoraide".
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['username' => 'admin'],
            [
                'name' => 'Administrator',
                'first_name' => 'Administrator',
                'last_name' => '',
                'email' => 'admin@proctoraide.test',
                'password' => Hash::make('adminproctoraide'),
                'role' => User::ROLE_ADMIN,
                'college' => 'ProctorAide',
                'department' => 'Administration',
                'email_verified_at' => now(),
                'terms_accepted_at' => now(),
            ],
        );
    }
}
