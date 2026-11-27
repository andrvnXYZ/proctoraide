import ExaminationStatusBadge from '@/components/student/examination-status-badge';
import MonitoringNotice from '@/components/student/monitoring-notice';
import StudentLayout from '@/layouts/student-layout';
import { cn } from '@/lib/utils';
import { type ExaminationRoomExam, type ExaminationRoomParticipant, type ExaminationRoomTiming } from '@/types/student';
import { Head, Link, router } from '@inertiajs/react';
import { CalendarClock, ClipboardList, Clock, ExternalLink, FileText, GraduationCap, Hourglass, Info, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ExaminationRoomProps {
    examination: ExaminationRoomExam;
    proctor: { name: string | null };
    participant: ExaminationRoomParticipant;
    timing: ExaminationRoomTiming;
}

function pad(value: number): string {
    return value.toString().padStart(2, '0');
}

function formatClock(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;

    return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}` : `${pad(minutes)}:${pad(remainder)}`;
}

function formatTime(value: string | null): string {
    if (!value) {
        return 'To be announced';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
}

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

export default function StudentExaminationRoom({ examination, proctor, participant, timing }: ExaminationRoomProps) {
    // Trust the backend clock, not the browser: the offset between the
    // server's time and this device's clock is fixed once on load and every
    // tick is measured against it.
    const [clockOffset] = useState(() => new Date(timing.server_time).getTime() - Date.now());
    const [now, setNow] = useState(() => Date.now() + clockOffset);
    const redirected = useRef(false);

    const endsAt = timing.ends_at ? new Date(timing.ends_at).getTime() : null;
    // The countdown only runs for a session the proctor has actually started.
    const remainingSeconds = examination.status === 'ongoing' && endsAt !== null ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null;
    const timeIsUp = remainingSeconds !== null && remainingSeconds <= 0;
    const examinationEnded = examination.status === 'completed' || examination.status === 'cancelled' || timeIsUp;
    const elapsing = endsAt === null;

    useEffect(() => {
        const tick = setInterval(() => setNow(Date.now() + clockOffset), 1000);

        return () => clearInterval(tick);
    }, [clockOffset]);

    // The room page keeps a light status check so a proctor ending the
    // session early closes the room; the waiting room already polls at 5s.
    useEffect(() => {
        const poll = setInterval(() => router.reload({ only: ['examination'] }), 15000);

        return () => clearInterval(poll);
    }, []);

    // Once the official end time passes, ask the server again: it re-checks
    // the session and either keeps the door open or returns the student to
    // the examinations page with an ended message.
    useEffect(() => {
        if (!timeIsUp || redirected.current) {
            return;
        }

        redirected.current = true;
        const timeout = setTimeout(() => router.reload(), 2000);

        return () => clearTimeout(timeout);
    }, [timeIsUp]);

    const startedTimestamp = timing.started_at ? new Date(timing.started_at).getTime() : null;
    const elapsedSeconds = startedTimestamp === null ? 0 : Math.max(0, Math.floor((now - startedTimestamp) / 1000));

    return (
        <StudentLayout title="Examination Room">
            <Head title={`${examination.title} · Examination Room`} />

            <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-[10px] font-semibold tracking-[0.24em] text-[#2a7b6d] uppercase">ProctorAide · Examination Room</p>
                        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">{examination.title}</h2>
                        <p className="mt-1.5 text-sm text-[#6b7f7b]">{[examination.subject, examination.section].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <ExaminationStatusBadge status={examination.status} />
                        <Link
                            href={route('student.examinations.index')}
                            className="inline-flex h-9 items-center rounded-lg border border-[#dbe7e3] bg-white px-3 text-xs font-semibold text-[#5f7b75] transition-colors hover:bg-[#f7faf9]"
                        >
                            Back to waiting room
                        </Link>
                    </div>
                </div>

                {examinationEnded ? (
                    <section
                        role="alert"
                        className="flex flex-col items-start gap-3 rounded-2xl border border-[#f4d1cc] bg-[#fdecea] px-5 py-6 sm:px-6"
                    >
                        <span className="flex items-center gap-2 text-sm font-semibold text-[#a44037]">
                            <Clock className="size-4" aria-hidden="true" />
                            {examination.status === 'cancelled' ? 'Examination cancelled' : 'Examination ended'}
                        </span>
                        <p className="max-w-2xl text-sm leading-relaxed text-[#8c4a43]">
                            {examination.status === 'cancelled'
                                ? 'This examination has been cancelled by your proctor. You can no longer participate in this session.'
                                : timeIsUp && examination.status !== 'completed'
                                  ? 'The official examination time has run out. You can no longer participate in this session.'
                                  : 'This examination has been ended by your proctor. You can no longer participate in this session.'}
                        </p>
                        <Link
                            href={route('student.examinations.index')}
                            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#164f48] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#103f39]"
                        >
                            Return to Examinations
                        </Link>
                    </section>
                ) : (
                    <>
                        <section className="overflow-hidden rounded-2xl border border-[#d8e7e2] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                            <div className="grid gap-0 lg:grid-cols-[1fr_320px]">
                                <div className="space-y-5 px-5 py-5 sm:px-6 sm:py-6">
                                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#6b7f7b]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <CalendarClock className="size-4 text-[#9baba7]" aria-hidden="true" />
                                            {examination.schedule}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <Clock className="size-4 text-[#9baba7]" aria-hidden="true" />
                                            Started {formatTime(timing.started_at)}
                                        </span>
                                    </div>

                                    <dl className="grid gap-4 sm:grid-cols-2">
                                        <div className="rounded-xl border border-[#eef3f1] bg-[#f9fbfa] px-4 py-3">
                                            <dt className="text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">Subject</dt>
                                            <dd className="mt-1 text-sm font-semibold text-[#1e3834]">{examination.subject}</dd>
                                        </div>
                                        <div className="rounded-xl border border-[#eef3f1] bg-[#f9fbfa] px-4 py-3">
                                            <dt className="text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">Section</dt>
                                            <dd className="mt-1 text-sm font-semibold text-[#1e3834]">{examination.section}</dd>
                                        </div>
                                    </dl>

                                    <div>
                                        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">Assigned proctor</p>
                                        <div className="mt-2 flex items-center gap-3 rounded-xl border border-[#eef3f1] px-4 py-3">
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e7f2ef] text-[#1c6b5e]">
                                                <UserRound className="size-4" aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold text-[#1e3834]">{proctor.name ?? 'Assigned proctor'}</p>
                                                <p className="text-[11px] text-[#93a5a1]">Proctor in charge of this session</p>
                                            </div>
                                            <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#c4e6d5] bg-[#e8f5ee] px-2 py-0.5 text-[10px] font-semibold text-[#1b7a52]">
                                                <ShieldCheck className="size-3" aria-hidden="true" />
                                                Verified
                                            </span>
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">Candidate</p>
                                        <div className="mt-2 grid gap-3 rounded-xl border border-[#eef3f1] px-4 py-3 sm:grid-cols-3">
                                            <div>
                                                <p className="text-[11px] text-[#93a5a1]">Name</p>
                                                <p className="mt-0.5 text-[13px] font-semibold text-[#1e3834]">{participant.student_name}</p>
                                            </div>
                                            <div>
                                                <p className="text-[11px] text-[#93a5a1]">Student ID</p>
                                                <p className="mt-0.5 text-[13px] font-medium text-[#3c534f]">
                                                    {participant.student_id_number ?? '—'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[11px] text-[#93a5a1]">Entered room</p>
                                                <p className="mt-0.5 text-[13px] font-medium text-[#3c534f]">
                                                    {formatDateTime(participant.entered_at)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="border-t border-[#eef3f1] bg-[#f9fbfa] px-5 py-5 sm:px-6 lg:border-t-0 lg:border-l">
                                    <p className="text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">
                                        {elapsing ? 'Time elapsed' : 'Time remaining'}
                                    </p>
                                    <p
                                        className={cn(
                                            'mt-2 font-mono text-[38px] leading-none font-semibold tracking-tight tabular-nums sm:text-[44px]',
                                            remainingSeconds !== null && remainingSeconds <= 300 ? 'text-[#a44037]' : 'text-[#102b28]',
                                        )}
                                        aria-live="polite"
                                    >
                                        {formatClock(remainingSeconds ?? elapsedSeconds)}
                                    </p>

                                    <dl className="mt-5 space-y-2.5 text-xs">
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Official start</dt>
                                            <dd className="font-semibold text-[#2f4a45]">{formatTime(timing.started_at)}</dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Official end</dt>
                                            <dd className="font-semibold text-[#2f4a45]">{formatTime(timing.ends_at)}</dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Approved</dt>
                                            <dd className="font-semibold text-[#2f4a45]">{formatDateTime(participant.approved_at)}</dd>
                                        </div>
                                    </dl>

                                    <p className="mt-4 flex items-start gap-2 border-t border-[#e9f0ed] pt-3 text-[11px] leading-relaxed text-[#93a5a1]">
                                        <Hourglass className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                                        {elapsing
                                            ? 'Your proctor has not set an end time. They will end the session when the examination is over.'
                                            : 'The countdown uses the official session times from ProctorAide, not this device’s clock.'}
                                    </p>
                                </div>
                            </div>
                        </section>

                        <MonitoringNotice />

                        <div className="grid gap-4 lg:grid-cols-3">
                            <section className="overflow-hidden rounded-2xl border border-[#e2ebe7] bg-white lg:col-span-2">
                                <div className="border-b border-[#eef3f1] px-5 py-4 sm:px-6">
                                    <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-[#102b28]">
                                        <FileText className="size-4 text-[#2d8a7b]" aria-hidden="true" />
                                        Examination proper
                                    </h3>
                                    <p className="mt-0.5 text-xs text-[#93a5a1]">
                                        Your proctor will give the instructions and materials for this session.
                                    </p>
                                </div>

                                <div className="px-5 py-8 sm:px-6">
                                    {examination.external_link ? (
                                        <div className="rounded-xl border border-[#c4e6d5] bg-[#f0f9f4] px-5 py-8 text-center">
                                            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#e7f2ef] text-[#2d8a7b]">
                                                <ExternalLink className="size-5" aria-hidden="true" />
                                            </span>
                                            <p className="mt-4 text-sm font-semibold text-[#2f4a45]">
                                                This examination is delivered on an external platform.
                                            </p>
                                            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#93a5a1]">
                                                Open the link your proctor attached to this session. Keep this page open: the official timer still
                                                comes from ProctorAide, and your proctor ends the session from their dashboard.
                                            </p>
                                            <a
                                                href={examination.external_link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mx-auto mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-[#164f48] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#103f39]"
                                            >
                                                Open examination link
                                                <ExternalLink className="size-4" aria-hidden="true" />
                                            </a>
                                            <p className="mx-auto mt-2 max-w-md text-[11px] break-all text-[#5f7b75]">
                                                {examination.external_link}
                                            </p>
                                        </div>
                                    ) : examination.mode === 'pen_and_paper' ? (
                                        <div className="rounded-xl border border-dashed border-[#f2e3b8] bg-[#fdf9ee] px-5 py-8 text-center">
                                            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#fcf5e2] text-[#8a6415]">
                                                <FileText className="size-5" aria-hidden="true" />
                                            </span>
                                            <p className="mt-4 text-sm font-semibold text-[#2f4a45]">
                                                This is a pen-and-paper examination.
                                            </p>
                                            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#93a5a1]">
                                                There is no online examination link for this session. Follow your proctor’s instructions for the
                                                paper and how to submit your answers.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-dashed border-[#dbe7e3] bg-[#f9fbfa] px-5 py-8 text-center">
                                            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#e7f2ef] text-[#2d8a7b]">
                                                <ClipboardList className="size-5" aria-hidden="true" />
                                            </span>
                                            <p className="mt-4 text-sm font-semibold text-[#2f4a45]">
                                                No question set is attached to this examination yet.
                                            </p>
                                            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#93a5a1]">
                                                ProctorAide does not have an examination question system in this version. Follow the instructions from
                                                your proctor for the actual examination content and how to submit your answers.
                                            </p>
                                        </div>
                                    )}

                                    <ul className="mt-6 space-y-2.5 text-xs leading-relaxed text-[#5f7b75]">
                                        <li className="flex gap-2">
                                            <Info className="mt-0.5 size-3.5 shrink-0 text-[#2d8a7b]" aria-hidden="true" />
                                            Keep this page open and stay in the examination room until your proctor ends the session.
                                        </li>
                                        <li className="flex gap-2">
                                            <Info className="mt-0.5 size-3.5 shrink-0 text-[#2d8a7b]" aria-hidden="true" />
                                            Refreshing the page is safe: the timer always comes from the official session times.
                                        </li>
                                        <li className="flex gap-2">
                                            <Info className="mt-0.5 size-3.5 shrink-0 text-[#2d8a7b]" aria-hidden="true" />
                                            Do not share your session, access code, or account with another student.
                                        </li>
                                    </ul>
                                </div>
                            </section>

                            <aside className="space-y-4">
                                <section className="rounded-2xl border border-[#e2ebe7] bg-white px-5 py-5">
                                    <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-[#9baba7] uppercase">
                                        <GraduationCap className="size-3.5" aria-hidden="true" />
                                        Session
                                    </p>
                                    <dl className="mt-3 space-y-2.5 text-xs">
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Status</dt>
                                            <dd className="font-semibold text-[#2f4a45]">{examination.status_label}</dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Schedule</dt>
                                            <dd className="text-right font-semibold text-[#2f4a45]">{examination.schedule}</dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="text-[#7b8f8a]">Joined</dt>
                                            <dd className="text-right font-medium text-[#3c534f]">{formatDateTime(participant.joined_at)}</dd>
                                        </div>
                                    </dl>
                                </section>

                                <section className="rounded-2xl border border-[#d8e7e2] bg-[#f4faf8] px-5 py-4">
                                    <p className="text-[11px] font-semibold text-[#1c6b5e]">Attendance is separate from entry</p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-[#5f7b75]">
                                        Opening this room does not mark you present. Your proctor confirms attendance in their own dashboard.
                                    </p>
                                </section>
                            </aside>
                        </div>
                    </>
                )}
            </div>
        </StudentLayout>
    );
}
