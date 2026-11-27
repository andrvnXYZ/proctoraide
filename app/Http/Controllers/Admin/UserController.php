<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $users = User::orderBy('role')
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => $this->present($user))
            ->values();

        return Inertia::render('admin/users/index', [
            'users' => $users,
            'roles' => [User::ROLE_STUDENT, User::ROLE_PROCTOR, User::ROLE_ADMIN],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $password = (string) $data['password'];
        unset($data['password']);

        User::create([
            ...$data,
            ...$this->nameParts($data['name']),
            'email' => Str::lower($data['email']),
            'username' => filled($data['username'] ?? null) ? Str::lower($data['username']) : null,
            'password' => $password,
            'email_verified_at' => now(),
            'terms_accepted_at' => now(),
        ]);

        return back()->with('success', 'User created.');
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $data = $this->validated($request, $user);

        if ($this->isSelf($request, $user) && $data['role'] !== $user->role) {
            return back()->with('error', 'You cannot change your own role.');
        }

        if (blank($data['password'] ?? null)) {
            unset($data['password']);
        }

        $user->fill([
            ...$data,
            ...$this->nameParts($data['name']),
            'email' => Str::lower($data['email']),
            'username' => filled($data['username'] ?? null) ? Str::lower($data['username']) : null,
        ]);

        $user->save();

        return back()->with('success', 'User updated.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($this->isSelf($request, $user)) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        if ($user->role === User::ROLE_ADMIN && User::where('role', User::ROLE_ADMIN)->count() <= 1) {
            return back()->with('error', 'At least one administrator account must remain.');
        }

        $user->delete();

        return back()->with('success', 'User deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?User $user = null): array
    {
        $request->merge([
            'email' => Str::lower(trim((string) $request->input('email'))),
            'username' => Str::lower(trim((string) $request->input('username'))),
            'student_id_number' => trim((string) $request->input('student_id_number')),
        ]);

        $unique = fn (string $column) => Rule::unique(User::class, $column)->ignore($user?->getKey());

        return $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', $unique('email')],
            'username' => ['nullable', 'string', 'min:3', 'max:64', 'alpha_dash', $unique('username')],
            'role' => ['required', 'string', Rule::in([User::ROLE_STUDENT, User::ROLE_PROCTOR, User::ROLE_ADMIN])],
            'password' => [$user === null ? 'required' : 'nullable', 'string', 'min:8', 'max:255'],
            'student_id_number' => ['nullable', 'string', 'max:50', $unique('student_id_number')],
            'year_level' => ['nullable', 'string', 'max:50'],
            'college' => ['nullable', 'string', 'max:150'],
            'department' => ['nullable', 'string', 'max:150'],
        ], [
            'email.unique' => 'An account with this email address already exists.',
            'username.unique' => 'This username is already taken.',
            'student_id_number.unique' => 'An account with this student ID number already exists.',
            'password.required' => 'Enter a password for the new account.',
            'password.min' => 'The password must be at least 8 characters.',
        ]);
    }

    /**
     * @return array{first_name: string, last_name: string}
     */
    private function nameParts(string $name): array
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $firstName = array_shift($parts) ?? $name;
        $lastName = implode(' ', $parts);

        return [
            'first_name' => $firstName,
            'last_name' => $lastName,
        ];
    }

    private function isSelf(Request $request, User $user): bool
    {
        return (string) $request->user()->getKey() === (string) $user->getKey();
    }

    /**
     * @return array<string, mixed>
     */
    private function present(User $user): array
    {
        return [
            'id' => (string) $user->getKey(),
            'name' => $user->name,
            'email' => $user->email,
            'username' => $user->username,
            'role' => $user->role,
            'student_id_number' => $user->student_id_number,
            'year_level' => $user->year_level,
            'college' => $user->college,
            'department' => $user->department,
            'created_at' => $user->created_at?->toIso8601String(),
        ];
    }
}
