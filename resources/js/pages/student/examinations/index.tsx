import ExaminationStatusBadge from '@/components/student/examination-status-badge';
import MonitoringNotice from '@/components/student/monitoring-notice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import StudentLayout from '@/layouts/student-layout';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type ActiveSessionJoin, type StudentExaminationSession } from '@/types/student';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, CalendarClock, Check, CheckCircle2, ClipboardList, Clock, Info, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FlashProps {
    success?: string | null;
    error?: string | null;
}

interface ExaminationsPageProps {
    sessions: StudentExaminationSession[];
    activeJoin: ActiveSessionJoin | null;
}

type StepState = 'complete' | 'current' | 'upcoming';

function formatDateTime(value: string | null): string {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function Step({ number, title, description, state }: { number: number; title: string; description: string; state: StepState }) {
    return (
        <li className="flex gap-3">
            <span
                className={cn(
                    'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                    state === 'complete' && 'border-[#1b7a52] bg-[#1b7a52] text-white',
                    state === 'current' && 'border-[#2d8a7b] bg-[#e7f2ef] text-[#1c6b5e]',
                    state === 'upcoming' && 'border-[#dbe7e3] bg-[#f7faf9] text-[#9baba7]',
                )}
            >
                {state === 'complete' ? <Check className="size-4" aria-hidden="true" /> : number}
            </span>
            <div className="min-w-0">
                <p className={cn('text-sm font-semibold', state === 'upcoming' ? 'text-[#93a5a1]' : 'text-[#1e3834]')}>{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#7b8f8a]">{description}</p>
            </div>
        </li>
    );
}

function formatCountdown(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;
    const pad = (value: number) => value.toString().padStart(2, '0');

    return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}` : `${pad(minutes)}:${pad(remainder)}`;
}

function joinActionLabel(session: StudentExaminationSession): string {
    if (session.has_joined) {
        return session.participant_status === 'approved' ? 'Approved by proctor' : 'Joined — pending approval';
    }

    return session.join_state_label;
}

export default function StudentExaminations({ sessions, activeJoin }: ExaminationsPageProps) {
    const { flash } = usePage<SharedData & { flash?: FlashProps }>().props;
    const form = useForm({ access_code: '' });
    const [now, setNow] = useState(() => new Date());
    const [clockOffset, setClockOffset] = useState(0);

    useEffect(() => {
        form.reset();
        form.clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeJoin?.examination_id]);

    useEffect(() => {
        const tick = setInterval(() => setNow(new Date()), 1000);
        const poll = setInterval(() => {
            router.reload({ only: ['sessions', 'activeJoin'] });
        }, 5000);

        return () => {
            clearInterval(tick);
            clearInterval(poll);
        };
    }, []);

    const submit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.post(route('student.examinations.join'), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    // The official backend status decides what the waiting room shows. Time
    // only drives the countdown once the proctor has started the session.
    useEffect(() => {
        if (activeJoin) {
            setClockOffset(new Date(activeJoin.timing.server_time).getTime() - Date.now());
        }
    }, [activeJoin?.timing.server_time]);

    const status = activeJoin?.status ?? 'scheduled';
    const isOngoing = status === 'ongoing';
    const isCompleted = status === 'completed';
    const isCancelled = status === 'cancelled';

    // Only the proctor records attendance; the student just sees the status.
    const attendanceRecorded = activeJoin?.attendance_status != null;
    const endsAt = activeJoin?.timing.ends_at ? new Date(activeJoin.timing.ends_at).getTime() : null;
    const remainingSeconds = isOngoing && endsAt !== null ? Math.max(0, Math.ceil((endsAt - (now.getTime() + clockOffset)) / 1000)) : null;

    return (
        <StudentLayout title="Examinations">
            <Head title="Examinations" />

            <div>
                <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">Examinations</h2>
                <p className="mt-1.5 text-sm text-[#6b7f7b]">
                    Join a scheduled session with the code from your proctor, then wait here until your attendance is confirmed.
                </p>
            </div>

            <div className="mt-5 space-y-4">
                {flash?.success && (
                    <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
                    >
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <p>{flash.success}</p>
                    </div>
                )}

                {flash?.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{flash.error}</div>}

                <section className="overflow-hidden rounded-2xl border border-[#e2ebe7] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                    <div className="border-b border-[#eef3f1] px-5 py-4 sm:px-6">
                        <h3 className="text-[15px] font-semibold tracking-tight text-[#102b28]">Join an examination</h3>
                        <p className="mt-0.5 text-xs text-[#93a5a1]">Enter the 6-character access code provided by your proctor.</p>
                    </div>

                    <form onSubmit={submit} className="space-y-4 px-5 py-5 sm:px-6">
                        <div className="max-w-sm space-y-2">
                            <Label htmlFor="access_code">Access code</Label>
                            <Input
                                id="access_code"
                                name="access_code"
                                value={form.data.access_code}
                                onChange={(event) => form.setData('access_code', event.target.value.toUpperCase())}
                                className="h-12 text-center text-lg font-semibold tracking-[0.4em] uppercase"
                                placeholder="ABC123"
                                maxLength={6}
                                autoComplete="off"
                                aria-invalid={form.errors.access_code ? true : undefined}
                            />
                            {form.errors.access_code && (
                                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#a44037]">
                                    {form.errors.access_code}
                                </p>
                            )}
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl border border-[#d8e7e2] bg-[#f4faf8] px-4 py-3 text-xs leading-relaxed text-[#5f7b75]">
                            <Info className="mt-0.5 size-4 shrink-0 text-[#2d8a7b]" aria-hidden="true" />
                            <p>
                                You can join while the session is still scheduled and the code has not expired. Once your proctor starts the
                                examination, joining closes. Five incorrect codes lock joining for one minute.
                            </p>
                        </div>

                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-11 gap-2 rounded-lg bg-[#164f48] px-5 text-[13px] font-semibold text-white hover:bg-[#103f39] disabled:opacity-60"
                        >
                            {form.processing ? (
                                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <KeyRound className="size-4" aria-hidden="true" />
                            )}
                            Join Examination
                        </Button>
                    </form>
                </section>

                {activeJoin && (
                    <section className="overflow-hidden rounded-2xl border border-[#d8e7e2] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef3f1] px-5 py-4 sm:px-6">
                            <div>
                                <h3 className="text-[15px] font-semibold tracking-tight text-[#102b28]">Waiting room</h3>
                                <p className="mt-0.5 text-xs text-[#93a5a1]">This page refreshes automatically while you wait.</p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dbe7e3] bg-[#f7faf9] px-2.5 py-1 text-[11px] font-semibold text-[#5f7b75]">
                                <Clock className="size-3.5" aria-hidden="true" />
                                {activeJoin.join_state_label}
                            </span>
                        </div>

                        <div className="grid gap-5 px-5 py-5 sm:px-6 lg:grid-cols-3">
                            <div className="lg:col-span-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-[10px] font-semibold tracking-[0.22em] text-[#2a7b6d] uppercase">Session</p>
                                    <ExaminationStatusBadge status={activeJoin.status} />
                                </div>
                                <h4 className="mt-2 text-lg font-semibold tracking-tight text-[#102b28]">{activeJoin.title}</h4>
                                <p className="mt-1 text-[13px] text-[#6b7f7b]">
                                    {[activeJoin.subject, activeJoin.section, activeJoin.schedule].filter(Boolean).join(' · ')}
                                </p>

                                <ol className="mt-5 space-y-4">
                                    <Step
                                        number={1}
                                        title="You joined"
                                        description={`Joined ${formatDateTime(activeJoin.joined_at)}.`}
                                        state="complete"
                                    />
                                    <Step
                                        number={2}
                                        title="Attendance"
                                        description={
                                            attendanceRecorded
                                                ? `Your proctor recorded you as ${activeJoin.attendance_status_label}.`
                                                : 'Your proctor records your attendance in their dashboard. You do not confirm it yourself.'
                                        }
                                        state={attendanceRecorded ? 'complete' : 'current'}
                                    />
                                    <Step
                                        number={3}
                                        title={isOngoing ? 'Examination in progress' : 'Examination start'}
                                        description={
                                            isCancelled
                                                ? 'This examination was cancelled by your proctor.'
                                                : isCompleted
                                                  ? 'This examination has ended.'
                                                  : isOngoing
                                                    ? 'The examination has started. Follow your proctor’s instructions.'
                                                    : 'Waiting for your proctor to start the examination. The scheduled time alone does not start it.'
                                        }
                                        state={isCompleted || isCancelled ? 'complete' : isOngoing ? 'current' : 'upcoming'}
                                    />
                                </ol>
                            </div>

                            <aside className="rounded-xl border border-[#eef3f1] bg-[#f9fbfa] p-4">
                                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9baba7] uppercase">Attendance</p>

                                <dl className="mt-3 space-y-3 text-sm">
                                    <div className="flex items-start justify-between gap-3">
                                        <dt className="text-[#7b8f8a]">Join status</dt>
                                        <dd className="text-right font-semibold text-[#2f4a45]">{activeJoin.participant_status_label}</dd>
                                    </div>
                                    <div className="flex items-start justify-between gap-3">
                                        <dt className="text-[#7b8f8a]">Attendance</dt>
                                        <dd className="text-right font-semibold text-[#2f4a45]">
                                            {activeJoin.attendance_status_label ?? 'Awaiting confirmation'}
                                        </dd>
                                    </div>
                                    <div className="flex items-start justify-between gap-3">
                                        <dt className="text-[#7b8f8a]">Joined at</dt>
                                        <dd className="text-right text-[13px] font-medium text-[#3c534f]">{formatDateTime(activeJoin.joined_at)}</dd>
                                    </div>
                                </dl>

                                <div className="mt-4 flex items-start gap-2 border-t border-[#eef3f1] pt-3 text-[11px] leading-relaxed text-[#93a5a1]">
                                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#8aa39d]" aria-hidden="true" />
                                    <p>
                                        Only your proctor records attendance. Waiting here or entering the examination room does not mark you present.
                                    </p>
                                </div>
                            </aside>
                        </div>

                        <div className="space-y-4 border-t border-[#eef3f1] px-5 py-5 sm:px-6">
                            {isCancelled ? (
                                <div
                                    role="status"
                                    className="flex items-start gap-2.5 rounded-xl border border-[#f4d1cc] bg-[#fdecea] px-4 py-3 text-sm text-[#a44037]"
                                >
                                    <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                    <p>This examination has been cancelled by your proctor. You can no longer enter the examination room.</p>
                                </div>
                            ) : isCompleted || activeJoin.has_ended ? (
                                <div
                                    role="status"
                                    className="flex items-start gap-2.5 rounded-xl border border-[#e2ebe7] bg-[#f7faf9] px-4 py-3 text-sm text-[#5f7b75]"
                                >
                                    <Clock className="mt-0.5 size-4 shrink-0 text-[#8aa39d]" aria-hidden="true" />
                                    <p>This examination has ended. You can no longer enter the examination room.</p>
                                </div>
                            ) : (
                                <>
                                    <div
                                        role="status"
                                        aria-live="polite"
                                        className={cn(
                                            'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
                                            isOngoing
                                                ? 'border-[#c4e6d5] bg-[#e8f5ee] text-[#1b7a52]'
                                                : 'border-[#dbe7e3] bg-[#f7faf9] text-[#5f7b75]',
                                        )}
                                    >
                                        {isOngoing ? (
                                            <ClipboardList className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                        ) : (
                                            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                        )}
                                        <div>
                                            <p className="font-semibold">{isOngoing ? 'Examination In Progress' : 'Waiting for Proctor to Start'}</p>
                                            <p className={cn('mt-0.5', isOngoing ? 'text-[#1b7a52]' : 'text-[#5f7b75]')}>
                                                {isOngoing
                                                    ? 'The examination has started. You may now enter the examination room.'
                                                    : 'Your proctor has not started this examination yet. The scheduled time alone does not start it.'}
                                            </p>
                                        </div>
                                    </div>

                                    {isOngoing && (
                                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2ebe7] bg-white px-4 py-3">
                                            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9baba7] uppercase">
                                                Official time remaining
                                            </p>
                                            <p
                                                className="font-mono text-lg font-semibold tracking-tight text-[#102b28] tabular-nums"
                                                aria-live="polite"
                                            >
                                                {remainingSeconds === null ? 'No end time set' : formatCountdown(remainingSeconds)}
                                            </p>
                                        </div>
                                    )}

                                    <MonitoringNotice />

                                    {isOngoing && (
                                        <div className="rounded-xl border border-[#c4e6d5] bg-[#f0f9f4] px-4 py-4 sm:px-5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-semibold text-[#102b28]">Ready to begin</p>
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold',
                                                        activeJoin.mode === 'online'
                                                            ? 'border-[#c4e6d5] bg-[#e8f5ee] text-[#1b7a52]'
                                                            : 'border-[#f2e3b8] bg-[#fcf5e2] text-[#8a6415]',
                                                    )}
                                                >
                                                    {activeJoin.mode_label}
                                                </span>
                                            </div>

                                            {activeJoin.mode === 'pen_and_paper' ? (
                                                <>
                                                    <p className="mt-1 text-xs leading-relaxed text-[#5f7b75]">
                                                        This is a pen-and-paper examination, so there is no online examination link. Wait for your
                                                        proctor’s instructions; the official timer below still applies.
                                                    </p>
                                                    <a
                                                        href={activeJoin.room_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-[#c4e6d5] bg-white px-5 text-[13px] font-semibold text-[#1c6b5e] transition-colors hover:bg-[#f7faf9]"
                                                    >
                                                        View session details
                                                        <ArrowRight className="size-4" aria-hidden="true" />
                                                    </a>
                                                </>
                                            ) : (
                                                <>
                                                    <p className="mt-1 text-xs leading-relaxed text-[#5f7b75]">
                                                        Your proctor has started this examination. The button opens the online examination in a new
                                                        tab, where the official timer is already running. You can refresh that tab without losing time.
                                                    </p>

                                                    {activeJoin.can_enter ? (
                                                        <>
                                                            <a
                                                                href={activeJoin.external_link ?? activeJoin.room_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="mt-3 inline-flex h-12 items-center gap-2 rounded-lg bg-[#164f48] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#103f39] focus-visible:ring-2 focus-visible:ring-[#2d8a7b] focus-visible:ring-offset-2 focus-visible:outline-hidden"
                                                            >
                                                                {activeJoin.external_link ? 'Open examination link' : 'Click here to start the examination'}
                                                                <ArrowRight className="size-4" aria-hidden="true" />
                                                            </a>

                                                            {activeJoin.external_link ? (
                                                                <>
                                                                    <p className="mt-2 text-[11px] break-all text-[#5f7b75]">
                                                                        {activeJoin.external_link}
                                                                    </p>
                                                                    <a
                                                                        href={activeJoin.room_url}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1c6b5e] hover:underline"
                                                                    >
                                                                        Open session details
                                                                    </a>
                                                                </>
                                                            ) : (
                                                                <p className="mt-2 text-[11px] text-[#93a5a1]">
                                                                    Your proctor has not attached an examination link yet. Follow their
                                                                    instructions in the room.
                                                                </p>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <p className="mt-3 text-xs font-medium text-[#a44037]">
                                                            {activeJoin.is_approved
                                                                ? 'The examination window is closed, so the link cannot be opened.'
                                                                : 'Your proctor still needs to approve your participation before you can open the examination link.'}
                                                        </p>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </section>
                )}

                <section className="overflow-hidden rounded-2xl border border-[#e2ebe7] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef3f1] px-5 py-4 sm:px-6">
                        <div>
                            <h3 className="text-[15px] font-semibold tracking-tight text-[#102b28]">Available Sessions</h3>
                            <p className="mt-0.5 text-xs text-[#93a5a1]">Examinations for the subjects and sections you are enrolled in.</p>
                        </div>
                        <span className="rounded-full bg-[#f1f6f4] px-2.5 py-1 text-[11px] font-semibold text-[#5f7b75]">
                            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
                        </span>
                    </div>

                    {sessions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                            <span className="flex size-12 items-center justify-center rounded-full bg-[#f1f7f5] text-[#8aa39d]">
                                <ClipboardList className="size-5" aria-hidden="true" />
                            </span>
                            <p className="mt-4 text-sm font-semibold text-[#2f4a45]">No sessions available yet.</p>
                            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#93a5a1]">
                                Sessions appear here when your proctor schedules an examination for your section.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="hidden overflow-x-auto md:block">
                                <table className="w-full min-w-[720px] text-left">
                                    <thead className="bg-[#f4f7f5] text-[10px] font-semibold tracking-[0.16em] text-[#7b8f8a] uppercase">
                                        <tr>
                                            <th scope="col" className="px-6 py-3.5 font-semibold">
                                                Examination
                                            </th>
                                            <th scope="col" className="px-6 py-3.5 font-semibold">
                                                Subject / Section
                                            </th>
                                            <th scope="col" className="px-6 py-3.5 font-semibold">
                                                Schedule
                                            </th>
                                            <th scope="col" className="px-6 py-3.5 text-right font-semibold">
                                                Joining
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#eef3f1]">
                                        {sessions.map((session) => (
                                            <tr key={session.id} className="transition-colors hover:bg-[#fafcfb]">
                                                <td className="px-6 py-4">
                                                    <p className="text-sm font-semibold text-[#1e3834]">{session.title}</p>
                                                    <div className="mt-1">
                                                        <ExaminationStatusBadge status={session.status} />
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-[13px] text-[#6b7f7b]">
                                                    {session.subject}
                                                    <span className="mt-0.5 block text-[11px] text-[#9baba7]">{session.section}</span>
                                                </td>
                                                <td className="px-6 py-4 text-[13px] text-[#6b7f7b]">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <CalendarClock className="size-3.5 text-[#9baba7]" aria-hidden="true" />
                                                        {session.schedule}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap',
                                                            session.has_joined
                                                                ? 'border-[#c4e6d5] bg-[#e8f5ee] text-[#1b7a52]'
                                                                : session.is_joinable
                                                                  ? 'border-[#dbe7e3] bg-white text-[#5f7b75]'
                                                                  : 'border-[#e2ebe7] bg-[#f7faf9] text-[#9baba7]',
                                                        )}
                                                    >
                                                        {session.has_joined && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                                                        {joinActionLabel(session)}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <ul className="divide-y divide-[#eef3f1] md:hidden">
                                {sessions.map((session) => (
                                    <li key={session.id} className="space-y-2 px-5 py-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-[#1e3834]">{session.title}</p>
                                                <p className="mt-1 text-xs text-[#7b8f8a]">
                                                    {session.subject} · {session.section}
                                                </p>
                                                <p className="mt-1 text-xs text-[#93a5a1]">{session.schedule}</p>
                                            </div>
                                            <ExaminationStatusBadge status={session.status} />
                                        </div>
                                        <p className="text-[11px] font-semibold text-[#5f7b75]">{joinActionLabel(session)}</p>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </section>

                <p className="text-center text-[11px] text-[#a3b2ae]">
                    Last checked {now.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                </p>
            </div>
        </StudentLayout>
    );
}
