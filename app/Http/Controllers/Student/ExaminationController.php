<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\ExaminationParticipant;
use App\Models\User;
use App\Support\ExaminationPresenter;
use App\Support\ExaminationRoomAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The student examinations page: available sessions, the join form entry
 * point and the waiting room for a student who has already joined.
 */
class ExaminationController extends Controller
{
    public function index(Request $request): Response
    {
        $studentId = (string) $request->user()->getKey();

        $pairs = Enrollment::where('student_id', $studentId)
            ->get()
            ->map(fn (Enrollment $enrollment) => $this->pair($enrollment->subject, $enrollment->section))
            ->unique()
            ->values();

        $examinations = Examination::query()
            ->orderByDesc('scheduled_date')
            ->orderByDesc('start_time')
            ->get()
            ->filter(fn (Examination $examination) => $pairs->contains($this->pair($examination->subject, $examination->section)))
            ->values();

        $examinationsById = $examinations->keyBy(fn (Examination $examination) => (string) $examination->getKey());

        $participants = ExaminationParticipant::where('student_id', $studentId)
            ->get()
            ->keyBy(fn (ExaminationParticipant $participant) => (string) $participant->examination_id);

        $attendance = AttendanceRecord::where('student_id', $studentId)
            ->get()
            ->keyBy(fn (AttendanceRecord $record) => (string) $record->examination_id);

        $sessions = $examinations->map(function (Examination $examination) use ($participants) {
            $participant = $participants->get((string) $examination->getKey());
            $joinState = $this->joinState($examination);
            $presented = ExaminationPresenter::toArray($examination);

            // The access code is only shared by the proctor, never listed here.
            unset($presented['access_code']);

            return [
                ...$presented,
                'join_state' => $joinState,
                'join_state_label' => $this->joinStateLabel($joinState),
                'is_joinable' => $joinState === 'open',
                'has_joined' => $participant !== null,
                'participant_status' => $participant?->status,
                'participant_status_label' => $participant?->statusLabel(),
            ];
        })->values();

        $activeParticipant = $participants
            ->filter(fn (ExaminationParticipant $participant) => $examinationsById->has((string) $participant->examination_id))
            ->sortByDesc(fn (ExaminationParticipant $participant) => $participant->joined_at?->timestamp ?? 0)
            ->first();

        $activeJoin = null;

        if ($activeParticipant !== null) {
            /** @var Examination $activeExamination */
            $activeExamination = $examinationsById->get((string) $activeParticipant->examination_id);
            $record = $attendance->get((string) $activeExamination->getKey());
            $joinState = $this->joinState($activeExamination);

            $status = $activeExamination->canonicalStatus();

            $activeJoin = [
                'examination_id' => (string) $activeExamination->getKey(),
                'title' => $activeExamination->title,
                'subject' => $activeExamination->subject,
                'section' => $activeExamination->section,
                'schedule' => ExaminationPresenter::toArray($activeExamination)['schedule'],
                // The stored lifecycle status is the only source of truth for
                // these flags; the clock never invents an ended or started
                // examination.
                'status' => $status,
                'status_label' => $activeExamination->statusLabel(),
                'mode' => $activeExamination->canonicalMode(),
                'mode_label' => $activeExamination->modeLabel(),
                // The link is only shared once the student has joined; the
                // session list on this page never exposes it.
                'external_link' => $activeExamination->externalLink(),
                'join_state' => $joinState,
                'join_state_label' => $this->joinStateLabel($joinState),
                'joined_at' => $activeParticipant->joined_at?->toIso8601String(),
                'participant_status' => $activeParticipant->status,
                'participant_status_label' => $activeParticipant->statusLabel(),
                // Attendance belongs to the proctor: the student only ever
                // sees the status the proctor recorded in their dashboard.
                'attendance_status' => $record?->status,
                'attendance_status_label' => $record?->statusLabel(),
                'is_approved' => $activeParticipant->isApproved(),
                // The waiting room only enables its entry button when the
                // same rule the room endpoint enforces says entry is allowed.
                'can_enter' => ExaminationRoomAccess::allows($activeExamination, $activeParticipant, true),
                'room_url' => route('student.examinations.room', $activeExamination),
                'has_ended' => $status === Examination::STATUS_COMPLETED,
                'is_cancelled' => $status === Examination::STATUS_CANCELLED,
                'timing' => [
                    'server_time' => now()->toIso8601String(),
                    'starts_at' => $status === Examination::STATUS_ONGOING
                        ? $activeExamination->windowStartsAt()?->toIso8601String()
                        : null,
                    'ends_at' => $status === Examination::STATUS_ONGOING
                        ? $activeExamination->windowEndsAt()?->toIso8601String()
                        : null,
                ],
            ];
        }

        return Inertia::render('student/examinations/index', [
            'sessions' => $sessions,
            'activeJoin' => $activeJoin,
        ]);
    }

    /**
     * The examination room. Every entry rule is re-checked here for the
     * authenticated student, so a changed URL cannot open another student's
     * session, an unapproved join, or a session the proctor has not started.
     */
    public function show(Request $request, Examination $examination): Response|RedirectResponse
    {
        $studentId = (string) $request->user()->getKey();
        $examinationId = (string) $examination->getKey();

        $participant = ExaminationParticipant::where('examination_id', $examinationId)
            ->where('student_id', $studentId)
            ->first();

        $enrolled = Enrollment::where('student_id', $studentId)
            ->where('subject', $examination->subject)
            ->where('section', $examination->section)
            ->exists();

        $reason = ExaminationRoomAccess::reason($examination, $participant, $enrolled);

        if ($reason !== null) {
            return redirect()
                ->route('student.examinations.index')
                ->with('error', ExaminationRoomAccess::message($reason));
        }

        /** @var ExaminationParticipant $participant */
        if ($participant->entered_at === null) {
            // The first entry is the only activity time ProctorAide records
            // on its own; it is tied to this student and this session.
            $participant->forceFill(['entered_at' => now()])->save();
        }

        $proctor = User::find($examination->proctor_id);
        $presented = ExaminationPresenter::toArray($examination);
        unset($presented['access_code']);

        return Inertia::render('student/examinations/room', [
            'examination' => $presented,
            'proctor' => [
                'name' => $proctor?->name,
            ],
            'participant' => [
                'student_name' => $participant->student_name,
                'student_id_number' => $participant->student_id_number,
                'joined_at' => $participant->joined_at?->toIso8601String(),
                'approved_at' => $participant->approved_at?->toIso8601String(),
                'entered_at' => $participant->entered_at?->toIso8601String(),
            ],
            'timing' => [
                'server_time' => now()->toIso8601String(),
                'started_at' => $examination->windowStartsAt()?->toIso8601String(),
                'ends_at' => $examination->windowEndsAt()?->toIso8601String(),
            ],
        ]);
    }

    private function pair(?string $subject, ?string $section): string
    {
        return trim((string) $subject).'|'.trim((string) $section);
    }

    /**
     * The waiting room state is derived from the official lifecycle status
     * only. The access-code window can close joining while the session is
     * still scheduled, but time alone never produces a started or ended state.
     */
    private function joinState(Examination $examination): string
    {
        return match ($examination->canonicalStatus()) {
            Examination::STATUS_CANCELLED => 'cancelled',
            Examination::STATUS_COMPLETED => 'ended',
            Examination::STATUS_ONGOING => 'started',
            default => $examination->accessCodeHasExpired() ? 'closed' : 'open',
        };
    }

    private function joinStateLabel(string $state): string
    {
        return match ($state) {
            'started' => 'Examination in progress',
            'closed' => 'Code expired',
            'ended' => 'Examination ended',
            'cancelled' => 'Examination cancelled',
            default => 'Waiting for proctor',
        };
    }
}
