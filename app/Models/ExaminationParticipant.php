<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Model;

/**
 * A student's successful join of an examination session.
 *
 * Joining is recorded separately from proctor-confirmed attendance
 * (AttendanceRecord) and from the session's start/end state (Examination),
 * as required by FR-011.
 */
class ExaminationParticipant extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    protected $connection = 'mongodb';

    protected $table = 'examination_participants';

    protected $fillable = [
        'examination_id',
        'proctor_id',
        'student_id',
        'student_name',
        'student_id_number',
        'examination_title',
        'subject',
        'section',
        'status',
        'joined_at',
        'approved_at',
        'approved_by',
        'entered_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'joined_at' => 'datetime',
            'approved_at' => 'datetime',
            'entered_at' => 'datetime',
        ];
    }

    /**
     * A join is pending until the proctor admits the student and confirms
     * their physical attendance.
     */
    public function isApproved(): bool
    {
        return $this->status === self::STATUS_APPROVED;
    }

    public function statusLabel(): string
    {
        return match ($this->status) {
            self::STATUS_APPROVED => 'Approved',
            default => 'Pending approval',
        };
    }

    public static function hasJoined(string $examinationId, string $studentId): bool
    {
        return self::where('examination_id', $examinationId)
            ->where('student_id', $studentId)
            ->exists();
    }
}
