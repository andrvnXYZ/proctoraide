<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subject;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('admin/dashboard', [
            'stats' => [
                'students' => User::where('role', User::ROLE_STUDENT)->count(),
                'proctors' => User::where('role', User::ROLE_PROCTOR)->count(),
                'admins' => User::where('role', User::ROLE_ADMIN)->count(),
                'subjects' => Subject::count(),
                'sections' => Subject::sections()->count(),
            ],
        ]);
    }
}
