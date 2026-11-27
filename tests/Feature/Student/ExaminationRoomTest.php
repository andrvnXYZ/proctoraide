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

class ExaminationRoomTest extends TestCase
{
    use RefreshMongoDatabase;

    public function test_an_approved_student_can_enter_an_ongoing_examination_room(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $proctor = User::factory()->proctor()->create(['name' => 'Prof. Elena Reyes']);
        $student = User::factory()->create();

        $examination = $this->ongoingExamination((string) $proctor->getKey());
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED, (string) $proctor->getKey());

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('student/examinations/room')
                ->where('examination.title', 'Midterm Exam')
                ->where('examination.status', Examination::STATUS_ONGOING)
                ->where('proctor.name', 'Prof. Elena Reyes')
                ->where('participant.student_id_number', $student->student_id_number)
                // The proctor started at 10:00 and the scheduled duration is
                // two hours (09:00-11:00), so the window ends at 12:00.
                ->where('timing.ends_at', Carbon::parse('2026-11-27 12:00:00')->toIso8601String())
                ->where('timing.server_time', Carbon::parse('2026-11-27 10:00:00')->toIso8601String())
                ->missing('examination.access_code')
                ->missing('participant.access_code'));

        $this->assertNotNull(ExaminationParticipant::first()->entered_at);
    }

    public function test_entry_does_not_mark_attendance_or_change_the_session(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertOk();

        $this->assertSame(0, AttendanceRecord::count());

        $examination->refresh();

        $this->assertSame(Examination::STATUS_ONGOING, $examination->status);
        $this->assertNull($examination->ended_at);
    }

    public function test_a_student_who_has_not_joined_cannot_enter(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        $this->enroll($student, $examination);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'Join this examination with the access code before entering the room.');
    }

    public function test_an_unapproved_participant_cannot_enter(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_PENDING);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'Your proctor has not approved your participation yet. Please stay in the waiting room.');
    }

    public function test_a_student_cannot_enter_before_the_proctor_starts(): void
    {
        $student = User::factory()->create();
        $examination = Examination::factory()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'The examination has not started yet. Please stay in the waiting room.');
    }

    public function test_a_student_from_another_section_cannot_enter(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();

        Enrollment::factory()->create([
            'student_id' => (string) $student->getKey(),
            'subject' => 'Networking 2',
            'section' => 'BSIT-3B',
        ]);

        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'You are not enrolled in this examination subject and section.');
    }

    public function test_another_students_participation_cannot_be_used_to_enter(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $approvedStudent = User::factory()->create();
        $otherStudent = User::factory()->create();
        $examination = $this->ongoingExamination();

        $this->enroll($approvedStudent, $examination);
        $this->join($approvedStudent, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->enroll($otherStudent, $examination);

        $this->actingAs($otherStudent)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'Join this examination with the access code before entering the room.');
    }

    public function test_a_completed_examination_cannot_be_entered(): void
    {
        $student = User::factory()->create();
        $examination = Examination::factory()->completed()->create([
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
        ]);

        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'This examination has ended.');
    }

    public function test_an_examination_past_its_official_end_cannot_be_entered(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 12:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        // The session was started at 09:00 with a two-hour window, so it is
        // over by 12:00.
        $examination->forceFill(['started_at' => Carbon::parse('2026-11-27 09:00:00')])->save();
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertRedirect(route('student.examinations.index'))
            ->assertSessionHas('error', 'This examination has ended.');
    }

    public function test_refreshing_the_room_keeps_the_same_official_timing(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $endsAt = null;

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertOk()
            ->assertInertia(function (Assert $page) use (&$endsAt) {
                $endsAt = $page->toArray()['props']['timing']['ends_at'];
            });

        $this->travel(10)->minutes();

        $this->actingAs($student)
            ->get(route('student.examinations.room', $examination))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('timing.ends_at', $endsAt)
                ->where('timing.server_time', Carbon::parse('2026-11-27 10:10:00')->toIso8601String()));
    }

    public function test_the_first_entry_time_is_recorded_once(): void
    {
        $this->travelTo(Carbon::parse('2026-11-27 10:00:00'));

        $student = User::factory()->create();
        $examination = $this->ongoingExamination();
        $this->enroll($student, $examination);
        $this->join($student, $examination, ExaminationParticipant::STATUS_APPROVED);

        $this->actingAs($student)->get(route('student.examinations.room', $examination))->assertOk();

        $firstEntry = ExaminationParticipant::first()->entered_at;
        $this->assertNotNull($firstEntry);

        $this->travel(5)->minutes();

        $this->actingAs($student)->get(route('student.examinations.room', $examination))->assertOk();

        $this->assertTrue(ExaminationParticipant::first()->entered_at->equalTo($firstEntry));
    }

    public function test_proctors_cannot_open_the_student_examination_room(): void
    {
        $proctor = User::factory()->proctor()->create();

        $examination = Examination::factory()->ongoing()->create([
            'proctor_id' => (string) $proctor->getKey(),
        ]);

        $this->actingAs($proctor)
            ->get(route('student.examinations.room', $examination))
            ->assertForbidden();
    }

    private function ongoingExamination(?string $proctorId = null): Examination
    {
        return Examination::factory()->ongoing()->create([
            'proctor_id' => $proctorId ?? (string) User::factory()->proctor()->create()->getKey(),
            'title' => 'Midterm Exam',
            'subject' => 'Networking 2',
            'section' => 'BSIT-3A',
            'start_time' => '09:00',
            'end_time' => '11:00',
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
        string $status,
        ?string $proctorId = null,
    ): ExaminationParticipant {
        return ExaminationParticipant::create([
            'examination_id' => (string) $examination->getKey(),
            'proctor_id' => $proctorId ?? (string) $examination->proctor_id,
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
