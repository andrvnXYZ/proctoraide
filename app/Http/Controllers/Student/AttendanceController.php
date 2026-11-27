<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\Examination;
use App\Support\ExaminationPresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A read-only attendance history for the signed-in student. Only the proctor
 * records attendance, so this page never writes a record; it lists the
 * completed sessions of the sections the student is enrolled in together with
 * the status the proctor saved, if any.
 */
class AttendanceController extends Controller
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
            ->filter(fn (Examination $examination) => $examination->isCompleted())
            ->values();

        $records = AttendanceRecord::where('student_id', $studentId)
            ->whereIn('examination_id', $examinations->map(fn (Examination $examination) => (string) $examination->getKey())->all())
            ->get()
            ->keyBy(fn (AttendanceRecord $record) => (string) $record->examination_id);

        $history = $examinations->map(function (Examination $examination) use ($records) {
            $presented = ExaminationPresenter::toArray($examination);
            /** @var AttendanceRecord|null $record */
            $record = $records->get((string) $examination->getKey());

            return [
                'examination_id' => $presented['id'],
                'title' => $presented['title'],
                'subject' => $presented['subject'],
                'section' => $presented['section'],
                'date_label' => $presented['date_label'],
                'time_range' => $presented['time_range'],
                'schedule' => $presented['schedule'],
                'scheduled_date' => $presented['scheduled_date'],
                'status' => $presented['status'],
                'status_label' => $presented['status_label'],
                'mode' => $presented['mode'],
                'mode_label' => $presented['mode_label'],
                // Attendance is proctor-owned: the student only ever reads the
                // status the proctor saved in their dashboard.
                'attendance_status' => $record?->status,
                'attendance_status_label' => $record?->statusLabel() ?? 'Not yet checked',
            ];
        })->values();

        $courses = $history->pluck('subject')->filter()->unique()->sort()->values();

        return Inertia::render('student/attendance/index', [
            'records' => $history->all(),
            'courses' => $courses->all(),
        ]);
    }

    private function pair(?string $subject, ?string $section): string
    {
        return trim((string) $subject).'|'.trim((string) $section);
    }
}
