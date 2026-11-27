<?php

namespace App\Models;

use Database\Factories\ExaminationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use MongoDB\Laravel\Eloquent\Model;

class Examination extends Model
{
    /** @use HasFactory<ExaminationFactory> */
    use HasFactory;

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_ONGOING = 'ongoing';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    public const MODE_ONLINE = 'online';

    public const MODE_PAPER = 'pen_and_paper';

    /**
     * How the examination is delivered.
     *
     * @var list<string>
     */
    public const MODES = [
        self::MODE_ONLINE,
        self::MODE_PAPER,
    ];

    /**
     * Status values written by earlier versions of the application that must
     * keep working without a data migration.
     */
    private const LEGACY_STATUS_ALIASES = [
        'ended' => self::STATUS_COMPLETED,
        'finished' => self::STATUS_COMPLETED,
        'in_progress' => self::STATUS_ONGOING,
        'upcoming' => self::STATUS_SCHEDULED,
    ];

    /**
     * Characters used for access codes. Ambiguous characters (0/O, 1/I) are
     * left out so a code can be read aloud to students reliably.
     */
    private const ACCESS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    /**
     * How long a generated access code can be used for joining after the
     * examination is created.
     */
    public const ACCESS_CODE_TTL_MINUTES = 15;

    protected $connection = 'mongodb';

    protected $table = 'examinations';

    protected $fillable = [
        'proctor_id',
        'title',
        'subject',
        'section',
        'mode',
        'external_link',
        'scheduled_date',
        'start_time',
        'end_time',
        'access_code',
        'code_expires_at',
        'status',
        'started_at',
        'ended_at',
    ];

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
        ];
    }

    /**
     * Generate an access code that is not used by any existing examination.
     */
    public static function generateAccessCode(): string
    {
        do {
            $code = '';

            for ($i = 0; $i < 6; $i++) {
                $code .= self::ACCESS_CODE_ALPHABET[random_int(0, strlen(self::ACCESS_CODE_ALPHABET) - 1)];
            }
        } while (self::where('access_code', $code)->exists());

        return $code;
    }

    public function attendanceRecords(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class, 'examination_id');
    }

    public function incidents(): HasMany
    {
        return $this->hasMany(Incident::class, 'examination_id');
    }

    /**
     * The official lifecycle status, normalised to one of the four values the
     * interface understands. The stored value is the source of truth; a
     * missing or legacy value is only mapped to its closest equivalent and is
     * never inferred from the current time.
     */
    public function canonicalStatus(): string
    {
        $status = is_string($this->status) ? strtolower(trim($this->status)) : '';
        $status = self::LEGACY_STATUS_ALIASES[$status] ?? $status;

        return match ($status) {
            self::STATUS_ONGOING, self::STATUS_COMPLETED, self::STATUS_CANCELLED => $status,
            default => self::STATUS_SCHEDULED,
        };
    }

    public function isScheduled(): bool
    {
        return $this->canonicalStatus() === self::STATUS_SCHEDULED;
    }

    public function isOngoing(): bool
    {
        return $this->canonicalStatus() === self::STATUS_ONGOING;
    }

    /**
     * Students may join while the session is still scheduled and its access
     * code has not expired. Starting the examination closes joining.
     */
    public function isJoinable(): bool
    {
        return $this->isScheduled() && ! $this->accessCodeHasExpired();
    }

    public function accessCodeHasExpired(): bool
    {
        return $this->accessCodeExpiresAt()?->isPast() ?? false;
    }

    public function accessCodeExpiresAt(): ?Carbon
    {
        if ($this->code_expires_at !== null) {
            return $this->code_expires_at;
        }

        // Examinations created before code_expires_at existed fall back to
        // the code window that started when the session was created.
        return ($this->started_at ?? $this->created_at)?->copy()->addMinutes(self::ACCESS_CODE_TTL_MINUTES);
    }

    public function isCompleted(): bool
    {
        return $this->canonicalStatus() === self::STATUS_COMPLETED;
    }

    public function isCancelled(): bool
    {
        return $this->canonicalStatus() === self::STATUS_CANCELLED;
    }

    /**
     * The official start of the examination window: the moment the proctor
     * started the session, or the scheduled start if it has not begun.
     */
    public function windowStartsAt(): ?Carbon
    {
        if ($this->started_at !== null) {
            return $this->started_at->copy();
        }

        return $this->combineDateTime($this->scheduled_date, $this->start_time);
    }

    /**
     * The official end of the examination window.
     *
     * Before the proctor starts the session this is the scheduled end time.
     * Once the proctor starts it, the window runs for the scheduled duration
     * from the actual start, so a late start still gets its full time instead
     * of counting down from a scheduled end that has already passed. The
     * stored start time is used, so refreshing the page never resets it.
     * A window that ends before it starts is treated as ending the next day.
     */
    public function windowEndsAt(): ?Carbon
    {
        $scheduledStart = $this->combineDateTime($this->scheduled_date, $this->start_time);
        $scheduledEnd = $this->combineDateTime($this->scheduled_date, $this->end_time);

        if ($scheduledEnd === null) {
            return null;
        }

        if ($scheduledStart !== null && $scheduledEnd->lessThanOrEqualTo($scheduledStart)) {
            $scheduledEnd->addDay();
        }

        if ($this->started_at === null || $scheduledStart === null) {
            return $scheduledEnd;
        }

        $durationSeconds = $scheduledEnd->getTimestamp() - $scheduledStart->getTimestamp();

        if ($durationSeconds <= 0) {
            return $scheduledEnd;
        }

        return $this->started_at->copy()->addSeconds($durationSeconds);
    }

    public function hasWindowClosed(): bool
    {
        return $this->windowEndsAt()?->isPast() ?? false;
    }

    private function combineDateTime(?string $date, ?string $time): ?Carbon
    {
        if (blank($date) || blank($time)) {
            return null;
        }

        try {
            return Carbon::createFromFormat('!Y-m-d H:i', trim((string) $date).' '.trim((string) $time));
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * The delivery mode, defaulting to online for examinations created before
     * the field existed.
     */
    public function canonicalMode(): string
    {
        $mode = is_string($this->mode) ? strtolower(trim($this->mode)) : '';

        return in_array($mode, self::MODES, true) ? $mode : self::MODE_ONLINE;
    }

    /**
     * The external examination link students open for an online session, or
     * null when none was stored or the stored value is not an http(s) URL.
     */
    public function externalLink(): ?string
    {
        $link = is_string($this->external_link) ? trim($this->external_link) : '';

        if ($link === '' || filter_var($link, FILTER_VALIDATE_URL) === false) {
            return null;
        }

        $scheme = strtolower((string) parse_url($link, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https'], true) ? $link : null;
    }

    public function modeLabel(): string
    {
        return match ($this->canonicalMode()) {
            self::MODE_PAPER => 'Pen-and-paper',
            default => 'Online exam',
        };
    }

    public function statusLabel(): string
    {
        return match ($this->canonicalStatus()) {
            self::STATUS_ONGOING => 'In progress',
            self::STATUS_COMPLETED => 'Ended',
            self::STATUS_CANCELLED => 'Cancelled',
            default => 'Scheduled',
        };
    }
}
