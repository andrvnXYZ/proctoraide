<?php

namespace Tests\Feature\Student;

use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\ExaminationParticipant;
use App\Models\User;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshMongoDatabase;
use Tests\TestCase;

/**
 * The student waiting room must reflect the official examination status and
 * never infer a started or ended session from the clock.
 */
class ExaminationStatusTest extends TestCase
{
    use RefreshMongoDatabase;

    public function test_a_scheduled_examination_displays_scheduled_and_never_started(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 09:30:00'));

        $student = User::factory()->create();
        $examination = $this->scheduledExamination();

        $this->enroll($student, $examination);
        $this->join($student, $examination);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('sessions.0.status', Examination::STATUS_SCHEDULED)
                ->where('activeJoin.status', Examination::STATUS_SCHEDULED)
                ->where('activeJoin.status_label', 'Scheduled')
                ->where('activeJoin.join_state', 'open')
                ->where('activeJoin.join_state_label', 'Waiting for proctor')
                ->where('activeJoin.has_ended', false)
                ->where('activeJoin.can_enter', false));
    }

    public function test_a_scheduled_examination_whose_scheduled_time_passed_is_not_reported_as_ended(): void
    {
        // The proctor never started the 09:00–10:00 session and it is now
        // 12:00. The stored status is still the only thing that decides.
        $this->travelTo(Carbon::parse('2026-11-27 12:00:00'));

        $student = User::factory()->create();
        $examination = $this->scheduledExamination();

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.status', Examination::STATUS_SCHEDULED)
                ->where('activeJoin.has_ended', false)
                ->where('activeJoin.join_state', 'open'));

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'The examination has not started yet. Please stay in the waiting room.');
    }

    public function test_a_scheduled_examination_has_no_active_countdown(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 09:30:00'));

        $student = User::factory()->create();
        $examination = $this->scheduledExamination();

        $this->enroll($student, $examination);
        $this->join($student, $examination);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.timing.starts_at', null)
                ->where('activeJoin.timing.ends_at', null));
    }

    public function test_only_the_proctor_start_action_moves_the_session_to_ongoing(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $proctor = User::factory()->proctor()->create();
        $student = User::factory()->create();
        $examination = $this->scheduledExamination((string) $proctor->getKey());

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        // The scheduled start time has been reached, but nobody started it.
        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('activeJoin.status', Examination::STATUS_SCHEDULED));

        $this->actingAs($proctor)
            ->patch(route('proctor.examinations.start', $examination))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(Examination::STATUS_ONGOING, $examination->refresh()->canonicalStatus());

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.status', Examination::STATUS_ONGOING)
                ->where('activeJoin.status_label', 'In progress')
                ->where('activeJoin.join_state', 'started')
                ->where('activeJoin.has_ended', false)
                ->where('activeJoin.can_enter', true));
    }

    public function test_an_ongoing_examination_displays_in_progress_with_the_official_end_time(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->scheduledExamination();
        $examination->forceFill([
            'status' => Examination::STATUS_ONGOING,
            'started_at' => Carbon::parse('2026-11-27 10:00:00'),
            'end_time' => '11:00',
        ])->save();

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.join_state', 'started')
                ->where('activeJoin.join_state_label', 'Examination in progress')
                // Two-hour scheduled duration counted from the 10:00 start.
                ->where('activeJoin.timing.ends_at', Carbon::parse('2026-11-27 12:00:00')->toIso8601String()));
    }

    public function test_a_late_proctor_start_runs_the_full_scheduled_duration(): void
    {
        // Scheduled 09:00-10:00, but the proctor only starts at 18:30. The
        // student must get the full hour instead of a dead 00:00 timer.
        $this->travelTo(Carbon::parse('2026-11-27 18:30:00'));

        $student = User::factory()->create();
        $examination = $this->scheduledExamination();
        $examination->forceFill([
            'status' => Examination::STATUS_ONGOING,
            'started_at' => Carbon::parse('2026-11-27 18:30:00'),
        ])->save();

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.status', Examination::STATUS_ONGOING)
                ->where('activeJoin.can_enter', true)
                ->where('activeJoin.timing.ends_at', Carbon::parse('2026-11-27 19:30:00')->toIso8601String()));

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('timing.ends_at', Carbon::parse('2026-11-27 19:30:00')->toIso8601String()));
    }

    public function test_students_cannot_confirm_their_own_attendance(): void
    {
        $student = User::factory()->create();
        $examination = $this->scheduledExamination();

        $this->enroll($student, $examination);
        $this->join($student, $examination);

        // Attendance is a proctor action; there is no student endpoint.
        $this->actingAs($student)
            ->post('/student/examinations/'.(string) $examination->getKey().'/attendance')
            ->assertNotFound();

        $this->assertSame(0, AttendanceRecord::count());

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->missing('activeJoin.attendance_confirmed')
                ->where('activeJoin.attendance_status', null));
    }

    public function test_a_completed_examination_displays_ended_and_blocks_entry(): void
    {
        $student = User::factory()->create();
        $examination = Examination::factory()->completed()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.status', Examination::STATUS_COMPLETED)
                ->where('activeJoin.status_label', 'Ended')
                ->where('activeJoin.join_state', 'ended')
                ->where('activeJoin.has_ended', true)
                ->where('activeJoin.can_enter', false));

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'This examination has ended.');
    }

    public function test_a_cancelled_examination_displays_cancelled_and_blocks_entry(): void
    {
        $student = User::factory()->create();
        $examination = Examination::factory()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'status' => Examination::STATUS_CANCELLED,
        ]);

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeJoin.status', Examination::STATUS_CANCELLED)
                ->where('activeJoin.status_label', 'Cancelled')
                ->where('activeJoin.join_state', 'cancelled')
                ->where('activeJoin.is_cancelled', true)
                ->where('activeJoin.can_enter', false));

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'This examination has been cancelled.');
    }

    public function test_a_legacy_ended_status_is_read_as_completed(): void
    {
        $examination = Examination::factory()->create(['status' => 'ended']);

        $this->assertSame(Examination::STATUS_COMPLETED, $examination->canonicalStatus());
        $this->assertTrue($examination->isCompleted());
        $this->assertFalse($examination->isScheduled());
        $this->assertFalse($examination->isOngoing());
    }

    private function scheduledExamination(?string $proctorId = null): Examination
    {
        return Examination::factory()->create([
            'proctor_id' => $proctorId ?? (string) User::factory()->proctor()->create()->getKey(),
            'title' => 'Midterm Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'scheduled_date' => '2026-11-27',
            'start_time' => '09:00',
            'end_time' => '10:00',
        ]);
    }

    private function enroll(User $student, Examination $examination): Enrollment
    {
        return Enrollment::factory()->create([
            'proctor_id' => (string) $examination->proctor_id,
            'student_id' => (string) $student->getKey(),
            'subject' => $examination->subject,
            'section' => $examination->section,
        ]);
    }

    private function join(
        User $student,
        Examination $examination,
        string $status = ExaminationParticipant::STATUS_PENDING,
    ): ExaminationParticipant {
        return ExaminationParticipant::create([
            'examination_id' => (string) $examination->getKey(),
            'proctor_id' => (string) $examination->proctor_id,
            'student_id' => (string) $student->getKey(),
            'student_name' => $student->name,
            'student_id_number' => $student->student_id_number,
            'examination_title' => $examination->title,
            'subject' => $examination->subject,
            'section' => $examination->section,
            'status' => $status,
            'joined_at' => now()->subMinutes(10),
            'approved_at' => $status === ExaminationParticipant::STATUS_APPROVED ? now()->subMinutes(5) : null,
            'approved_by' => $status === ExaminationParticipant::STATUS_APPROVED ? (string) $examination->proctor_id : null,
        ]);
    }
}
