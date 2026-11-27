<?php

namespace Tests\Feature\Student;

use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\ExaminationParticipant;
use App\Models\User;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

class ExaminationsPageTest extends TestCase
{
    use RefreshMongoDatabase;

    public function test_the_page_lists_only_sessions_for_the_students_enrollments(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        Examination::factory()->create([
            'title' => 'Mine',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        Examination::factory()->create([
            'title' => 'Someone else',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3B',
        ]);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('student/examinations/index')
                ->has('sessions', 1)
                ->where('sessions.0.title', 'Mine')
                ->where('sessions.0.join_state', 'open')
                ->where('sessions.0.is_joinable', true)
                ->where('sessions.0.has_joined', false)
                ->missing('sessions.0.access_code')
                ->where('activeJoin', null));
    }

    public function test_an_expired_access_code_closes_joining_but_still_lists_the_session(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        Examination::factory()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'code_expires_at' => now()->subMinute(),
        ]);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('sessions.0.join_state', 'closed')
                ->where('sessions.0.is_joinable', false)
                ->where('sessions.0.join_state_label', 'Code expired'));
    }

    public function test_a_joined_student_sees_the_waiting_room(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $examination = Examination::factory()->create([
            'title' => 'Midterm Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'mode' => Examination::MODE_ONLINE,
            'external_link' => 'https://forms.gle/midterm-link',
        ]);

        ExaminationParticipant::create([
            'examination_id' => (string) $examination->getKey(),
            'proctor_id' => (string) $examination->proctor_id,
            'student_id' => (string) $student->getKey(),
            'student_name' => $student->name,
            'student_id_number' => $student->student_id_number,
            'examination_title' => $examination->title,
            'subject' => $examination->subject,
            'section' => $examination->section,
            'status' => ExaminationParticipant::STATUS_PENDING,
            'joined_at' => now(),
        ]);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('sessions.0.has_joined', true)
                ->where('activeJoin.title', 'Midterm Exam')
                ->where('activeJoin.participant_status', 'pending')
                ->where('activeJoin.participant_status_label', 'Pending approval')
                ->where('activeJoin.mode_label', 'Online exam')
                ->where('activeJoin.external_link', 'https://forms.gle/midterm-link')
                ->where('activeJoin.attendance_status', null));
    }

    public function test_the_waiting_room_opens_entry_only_after_start_and_approval(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $examination = Examination::factory()->ongoing()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'start_time' => '09:00',
            'end_time' => '11:00',
        ]);

        ExaminationParticipant::create([
            'examination_id' => (string) $examination->getKey(),
            'proctor_id' => (string) $examination->proctor_id,
            'student_id' => (string) $student->getKey(),
            'student_name' => $student->name,
            'student_id_number' => $student->student_id_number,
            'examination_title' => $examination->title,
            'subject' => $examination->subject,
            'section' => $examination->section,
            'status' => ExaminationParticipant::STATUS_APPROVED,
            'joined_at' => now()->subMinutes(10),
            'approved_at' => now()->subMinutes(5),
            'approved_by' => (string) $examination->proctor_id,
        ]);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.join_state', 'started')
                ->where('activeJoin.is_approved', true)
                ->where('activeJoin.can_enter', true)
                ->where('activeJoin.has_ended', false)
                ->where('activeJoin.room_url', route('student.examinations.room', $examination)));
    }

    public function test_the_waiting_room_keeps_entry_closed_while_approval_is_pending(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $examination = Examination::factory()->ongoing()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'start_time' => '09:00',
            'end_time' => '11:00',
        ]);

        ExaminationParticipant::create([
            'examination_id' => (string) $examination->getKey(),
            'proctor_id' => (string) $examination->proctor_id,
            'student_id' => (string) $student->getKey(),
            'student_name' => $student->name,
            'student_id_number' => $student->student_id_number,
            'examination_title' => $examination->title,
            'subject' => $examination->subject,
            'section' => $examination->section,
            'status' => ExaminationParticipant::STATUS_PENDING,
            'joined_at' => now()->subMinutes(10),
        ]);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.join_state', 'started')
                ->where('activeJoin.is_approved', false)
                ->where('activeJoin.can_enter', false));
    }

    public function test_proctors_cannot_open_the_student_examinations_page(): void
    {
        $proctor = User::factory()->proctor()->create();

        $this->actingAs($proctor)
            ->get(route('student.examinations.index'))
            ->assertForbidden();
    }
}
