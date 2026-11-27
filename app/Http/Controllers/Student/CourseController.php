<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\User;
use App\Support\ExaminationPresenter;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use MongoDB\BSON\ObjectId;

/**
 * Lists the courses a student is enrolled in, with the proctor handling each
 * subject/section and the examinations scheduled for it.
 */
class CourseController extends Controller
{
    public function index(Request $request): Response
    {
        $studentId = (string) $request->user()->getKey();

        $enrollments = Enrollment::where('student_id', $studentId)->get();

        $courses = $enrollments
            ->groupBy(fn (Enrollment $enrollment) => $this->pair($enrollment->subject, $enrollment->section))
            ->map(function (Collection $group) {
                /** @var Enrollment $enrollment */
                $enrollment = $group->first();

                return [
                    'id' => $this->pair($enrollment->subject, $enrollment->section),
                    'subject' => $enrollment->subject,
                    'section' => $enrollment->section,
                    'year_level' => $enrollment->year_level,
                    'instructor' => null,
                    'upcoming_examinations' => [],
                ];
            });

        $proctorIds = $enrollments->pluck('proctor_id')
            ->filter()
            ->unique()
            ->filter(fn ($id) => is_string($id) && preg_match('/^[a-f0-9]{24}$/i', $id) === 1)
            ->map(fn (string $id) => new ObjectId($id))
            ->values()
            ->all();

        $proctors = $proctorIds === []
            ? collect()
            : User::whereIn('_id', $proctorIds)->get()->keyBy(fn (User $user) => (string) $user->getKey());

        $courses = $courses->map(function (array $course) use ($enrollments, $proctors) {
            $enrollment = $enrollments->first(
                fn (Enrollment $enrollment) => $this->pair($enrollment->subject, $enrollment->section) === $course['id'],
            );

            $proctor = $proctors->get((string) $enrollment?->proctor_id);

            $course['instructor'] = $proctor?->name;

            return $course;
        });

        $pairs = $courses->keys();

        $examinations = Examination::query()
            ->orderBy('scheduled_date')
            ->orderBy('start_time')
            ->get()
            ->filter(fn (Examination $examination) => $pairs->contains($this->pair($examination->subject, $examination->section)))
            ->filter(fn (Examination $examination) => ! $examination->isCompleted() && ! $examination->isCancelled())
            ->values();

        $courses = $courses->map(function (array $course) use ($examinations) {
            $course['upcoming_examinations'] = $examinations
                ->filter(fn (Examination $examination) => $this->pair($examination->subject, $examination->section) === $course['id'])
                ->map(function (Examination $examination) {
                    $presented = ExaminationPresenter::toArray($examination);

                    return [
                        'id' => $presented['id'],
                        'title' => $presented['title'],
                        'schedule' => $presented['schedule'],
                        'status' => $presented['status'],
                        'status_label' => $presented['status_label'],
                    ];
                })
                ->values()
                ->all();

            return $course;
        })->values();

        return Inertia::render('student/courses/index', [
            'courses' => $courses,
        ]);
    }

    private function pair(?string $subject, ?string $section): string
    {
        return trim((string) $subject).'|'.trim((string) $section);
    }
}
