<?php

namespace App\Support;

use App\Models\Examination;
use App\Models\ExaminationParticipant;

/**
 * Decides whether a student may enter an examination room.
 *
 * Both the waiting room (to enable the entry button) and the room page
 * (which enforces the rule on the server) use this class so the browser is
 * never the only thing guarding entry.
 */
final class ExaminationRoomAccess
{
    public const NOT_ENROLLED = 'not_enrolled';

    public const NOT_JOINED = 'not_joined';

    public const NOT_APPROVED = 'not_approved';

    public const NOT_STARTED = 'not_started';

    public const ENDED = 'ended';

    public const CANCELLED = 'cancelled';

    /**
     * @return string|null Null when entry is allowed, otherwise a reason code.
     */
    public static function reason(Examination $examination, ?ExaminationParticipant $participant, bool $enrolled): ?string
    {
        if (! $enrolled) {
            return self::NOT_ENROLLED;
        }

        if ($participant === null) {
            return self::NOT_JOINED;
        }

        // Only the official lifecycle status decides whether the session is
        // over. A scheduled examination whose scheduled time has passed is
        // still waiting for the proctor, not ended.
        if ($examination->isCancelled()) {
            return self::CANCELLED;
        }

        if ($examination->isCompleted()) {
            return self::ENDED;
        }

        if (! $participant->isApproved()) {
            return self::NOT_APPROVED;
        }

        if (! $examination->isOngoing()) {
            return self::NOT_STARTED;
        }

        // The proctor has started the session but its official time is over.
        if ($examination->hasWindowClosed()) {
            return self::ENDED;
        }

        return null;
    }

    public static function allows(Examination $examination, ?ExaminationParticipant $participant, bool $enrolled): bool
    {
        return self::reason($examination, $participant, $enrolled) === null;
    }

    public static function message(string $reason): string
    {
        return match ($reason) {
            self::NOT_ENROLLED => 'You are not enrolled in this examination subject and section.',
            self::NOT_JOINED => 'Join this examination with the access code before entering the room.',
            self::NOT_APPROVED => 'Your proctor has not approved your participation yet. Please stay in the waiting room.',
            self::NOT_STARTED => 'The examination has not started yet. Please stay in the waiting room.',
            self::CANCELLED => 'This examination has been cancelled.',
            default => 'This examination has ended.',
        };
    }
}
