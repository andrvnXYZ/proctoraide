<?php

namespace App\Models;

use Illuminate\Support\Collection;
use MongoDB\Laravel\Eloquent\Model;

/**
 * A subject/course offered to one section.
 *
 * Subjects are maintained by administrators. A proctor only sees the subjects
 * of the sections they are responsible for, and every examination they create
 * must use one of those subject/section pairs.
 */
class Subject extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'subjects';

    protected $fillable = [
        'name',
        'section',
    ];

    /**
     * @return Collection<int, string>
     */
    public static function sections(): Collection
    {
        return self::query()
            ->pluck('section')
            ->filter(fn ($section) => filled($section))
            ->map(fn ($section) => trim((string) $section))
            ->unique()
            ->sort()
            ->values();
    }

    /**
     * Subject names grouped by section.
     *
     * @param  array<int, string>  $sections
     * @return array<string, array<int, string>>
     */
    public static function groupedBySection(array $sections): array
    {
        if ($sections === []) {
            return [];
        }

        $grouped = [];

        foreach ($sections as $section) {
            $grouped[$section] = [];
        }

        self::query()
            ->whereIn('section', $sections)
            ->get()
            ->each(function (Subject $subject) use (&$grouped): void {
                if (! isset($grouped[$subject->section])) {
                    return;
                }

                $grouped[$subject->section][] = (string) $subject->name;
            });

        return $grouped;
    }
}
