<?php

namespace Tests\Feature\Student;

use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

class AttendanceHistoryTest extends TestCase
{
    use RefreshMongoDatabase;

    public function test_the_page_lists_completed_sessions_with_the_proctor_recorded_status(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $exam = Examination::factory()->completed()->create([
            'title' => 'Midterm Examination',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'mode' => Examination::MODE_ONLINE,
        ]);

        AttendanceRecord::create([
            'examination_id' => (string) $exam->getKey(),
            'student_id' => (string) $student->getKey(),
            'student_name' => $student->name,
            'status' => AttendanceRecord::STATUS_PRESENT,
            'recorded_at' => now(),
        ]);

        Examination::factory()->create([
            'title' => 'Scheduled Quiz',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $this->actingAs($student)
            ->get(route('student.attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('student/attendance/index')
                ->has('records', 1)
                ->where('records.0.title', 'Midterm Examination')
                ->where('records.0.mode_label', 'Online exam')
                ->where('records.0.attendance_status', AttendanceRecord::STATUS_PRESENT)
                ->where('records.0.attendance_status_label', 'Present'));
    }

    public function test_a_completed_session_without_a_record_shows_not_yet_checked(): void
    {
        $student = User::factory()->create();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Data Structures',
            'section' => 'BSIT-2B',
        ]);

        Examination::factory()->completed()->create([
            'title' => 'Quiz 2',
            'subject' => 'Data Structures',
            'section' => 'BSIT-2B',
        ]);

        $this->actingAs($student)
            ->get(route('student.attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('records', 1)
                ->where('records.0.attendance_status', null)
                ->where('records.0.attendance_status_label', 'Not yet checked'));
    }

    public function test_another_sections_attendance_is_never_listed(): void
    {
        $student = User::factory()->create();

        Examination::factory()->completed()->create([
            'title' => 'Other Section Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-4D',
        ]);

        $this->actingAs($student)
            ->get(route('student.attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('records', 0));
    }

    public function test_proctors_cannot_open_the_student_attendance_page(): void
    {
        $proctor = User::factory()->proctor()->create();

        $this->actingAs($proctor)
            ->get(route('student.attendance.index'))
            ->assertForbidden();
    }
}
