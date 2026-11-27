<?php

namespace App\Support;

use App\Models\Enrollment;
use App\Models\Examination;
use App\Models\Subject;

/**
 * Resolves the sections a proctor handles and the subjects offered in each of
 * them, combining the administrator-maintained subject catalog with subjects
 * already used by the proctor's own enrollments and examinations.
 */
final class SubjectCatalog
{
    /**
     * @return array<int, string>
     */
    public static function sectionsForProctor(string $proctorId): array
    {
        if (blank($proctorId)) {
            return [];
        }

        return Enrollment::where('proctor_id', $proctorId)
            ->pluck('section')
            ->concat(Examination::where('proctor_id', $proctorId)->pluck('section'))
            ->filter(fn ($section) => filled($section))
            ->map(fn ($section) => trim((string) $section))
            ->unique()
            ->sort()
            ->values()
            ->all();
    }

    /**
     * @param  array<int, string>  $sections
     * @return array<string, array<int, string>>
     */
    public static function subjectsBySection(string $proctorId, array $sections): array
    {
        if ($sections === []) {
            return [];
        }

        $grouped = Subject::groupedBySection($sections);

        foreach ($sections as $section) {
            $grouped[$section] ??= [];
        }

        $records = Enrollment::where('proctor_id', $proctorId)->get(['subject', 'section'])
            ->concat(Examination::where('proctor_id', $proctorId)->get(['subject', 'section']));

        foreach ($records as $record) {
            $section = (string) $record->section;
            $subject = (string) $record->subject;

            if (blank($section) || blank($subject) || ! isset($grouped[$section])) {
                continue;
            }

            $grouped[$section][] = $subject;
        }

        return collect($grouped)
            ->map(fn (array $names) => collect($names)
                ->filter(fn ($name) => filled($name))
                ->unique()
                ->sort()
                ->values()
                ->all())
            ->all();
    }

    /**
     * Whether the subject/section pair belongs to the proctor.
     */
    public static function allows(string $proctorId, string $subject, string $section): bool
    {
        if (! in_array($section, self::sectionsForProctor($proctorId), true)) {
            return false;
        }

        return in_array($subject, self::subjectsBySection($proctorId, [$section])[$section] ?? [], true);
    }
}
