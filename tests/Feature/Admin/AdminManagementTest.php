<?php

namespace Tests\Feature\Admin;

use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

class AdminManagementTest extends TestCase
{
    use RefreshMongoDatabase;

    private function admin(): User
    {
        return User::factory()->create([
            'name' => 'Administrator',
            'email' => 'admin@proctoraide.test',
            'username' => 'admin',
            'password' => Hash::make('adminproctoraide'),
            'role' => User::ROLE_ADMIN,
        ]);
    }

    public function test_administrator_can_sign_in_with_their_username(): void
    {
        $this->admin();

        $this->post('/login', [
            'identifier' => 'admin',
            'password' => 'adminproctoraide',
            'role' => User::ROLE_STUDENT,
        ])->assertRedirect(route('admin.dashboard'));

        $this->assertAuthenticated();
    }

    public function test_only_administrators_can_open_the_admin_area(): void
    {
        $this->get(route('admin.users.index'))->assertRedirect(route('login'));

        foreach ([User::factory()->create(), User::factory()->proctor()->create()] as $user) {
            $this->actingAs($user)->get(route('admin.users.index'))->assertForbidden();
        }

        $this->actingAs($this->admin())
            ->get(route('admin.users.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('admin/users/index'));
    }

    public function test_admin_can_create_update_and_delete_users(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('admin.users.store'), [
            'name' => 'New Proctor',
            'email' => 'new.proctor@proctoraide.test',
            'username' => 'newproctor',
            'role' => User::ROLE_PROCTOR,
            'password' => 'password123',
        ])->assertSessionHasNoErrors();

        $user = User::where('username', 'newproctor')->firstOrFail();
        $this->assertSame(User::ROLE_PROCTOR, $user->role);
        $this->assertTrue(Hash::check('password123', $user->getAuthPassword()));

        $this->actingAs($admin)->patch(route('admin.users.update', $user), [
            'name' => 'Renamed Proctor',
            'email' => 'new.proctor@proctoraide.test',
            'username' => 'newproctor',
            'role' => User::ROLE_PROCTOR,
            'password' => '',
        ])->assertSessionHasNoErrors();

        $this->assertSame('Renamed Proctor', $user->refresh()->name);

        $this->actingAs($admin)->delete(route('admin.users.destroy', $user))->assertSessionHasNoErrors();

        $this->assertNull(User::find($user->getKey()));
    }

    public function test_admin_cannot_delete_their_own_account(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->delete(route('admin.users.destroy', $admin))
            ->assertSessionHas('error');

        $this->assertNotNull(User::find($admin->getKey()));
    }

    public function test_admin_can_manage_the_subjects_offered_to_each_section(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('admin.subjects.store'), [
            'name' => 'Networking 2',
            'section' => 'BSIT-3B',
        ])->assertSessionHasNoErrors();

        $subject = Subject::where('section', 'BSIT-3B')->firstOrFail();
        $this->assertSame('Networking 2', $subject->name);

        // Duplicate subject/section pairs are rejected.
        $this->actingAs($admin)->post(route('admin.subjects.store'), [
            'name' => 'Networking 2',
            'section' => 'BSIT-3B',
        ])->assertSessionHasErrors('name');

        $this->actingAs($admin)->patch(route('admin.subjects.update', $subject), [
            'name' => 'Advanced Networking',
            'section' => 'BSIT-3B',
        ])->assertSessionHasNoErrors();

        $this->assertSame('Advanced Networking', $subject->refresh()->name);

        $this->actingAs($admin)
            ->get(route('admin.subjects.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/subjects/index')
                ->where('sections', fn ($sections) => $sections->contains('BSIT-3B')));

        $this->actingAs($admin)->delete(route('admin.subjects.destroy', $subject))->assertSessionHasNoErrors();

        $this->assertNull(Subject::find($subject->getKey()));
    }
}
