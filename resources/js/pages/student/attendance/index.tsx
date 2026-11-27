import StudentLayout from '@/layouts/student-layout';
import { cn } from '@/lib/utils';
import { type AttendanceStatus, type ExaminationMode, type StudentAttendanceRecord } from '@/types/student';
import { Head } from '@inertiajs/react';
import { CalendarCheck2, CalendarClock, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

interface AttendancePageProps {
    records: StudentAttendanceRecord[];
    courses: string[];
}

type DateRange = 'all' | '30' | '90' | '365';

const attendanceTone: Record<AttendanceStatus | 'not_checked', string> = {
    present: 'border-[#c4e6d5] bg-[#e8f5ee] text-[#1b7a52]',
    late: 'border-[#f2e3b8] bg-[#fcf5e2] text-[#8a6415]',
    absent: 'border-[#f4d1cc] bg-[#fdecea] text-[#a44037]',
    excused: 'border-[#d6e0f5] bg-[#eef2fb] text-[#3a5a9b]',
    not_checked: 'border-[#e2ebe7] bg-[#f4f7f5] text-[#7b8f8a]',
};

const modeTone: Record<ExaminationMode, string> = {
    online: 'border-[#c4e6d5] bg-[#e8f5ee] text-[#1b7a52]',
    pen_and_paper: 'border-[#f2e3b8] bg-[#fcf5e2] text-[#8a6415]',
};

const dateRangeLabels: Record<DateRange, string> = {
    all: 'All time',
    '365': 'Last 12 months',
    '90': 'Last 90 days',
    '30': 'Last 30 days',
};

function AttendanceBadge({ status, label }: { status: AttendanceStatus | null; label: string }) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap',
                attendanceTone[status ?? 'not_checked'],
            )}
        >
            {label}
        </span>
    );
}

export default function StudentAttendance({ records, courses }: AttendancePageProps) {
    const [search, setSearch] = useState('');
    const [course, setCourse] = useState('all');
    const [mode, setMode] = useState<'all' | ExaminationMode>('all');
    const [range, setRange] = useState<DateRange>('all');

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase();
        const cutoff = range === 'all' ? null : new Date(Date.now() - Number(range) * 24 * 60 * 60 * 1000);

        return records.filter((record) => {
            if (course !== 'all' && record.subject !== course) {
                return false;
            }

            if (mode !== 'all' && record.mode !== mode) {
                return false;
            }

            if (needle !== '' && !`${record.title} ${record.subject} ${record.section}`.toLowerCase().includes(needle)) {
                return false;
            }

            if (cutoff !== null) {
                const date = new Date(`${record.scheduled_date}T00:00:00`);

                if (Number.isNaN(date.getTime()) || date < cutoff) {
                    return false;
                }
            }

            return true;
        });
    }, [records, search, course, mode, range]);

    return (
        <StudentLayout title="Attendance">
            <Head title="Attendance" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">Attendance History</h2>
                    <p className="mt-1.5 text-sm text-[#6b7f7b]">Review your past examinations, session details, and recorded attendance.</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[#e2ebe7] bg-[#f4f7f5] px-3.5 py-1.5 text-[11px] font-semibold text-[#5f7b75]">
                    {records.length} {records.length === 1 ? 'examination' : 'examinations'}
                </span>
            </div>

            <section className="mt-5 rounded-2xl border border-[#e2ebe7] bg-white px-5 py-5 shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)] sm:px-6">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div>
                        <label htmlFor="attendance-search" className="text-[11px] font-medium text-[#6b7f7b]">
                            Search examinations
                        </label>
                        <div className="relative mt-1.5">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#9baba7]" aria-hidden="true" />
                            <input
                                id="attendance-search"
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search by exam or course..."
                                className="h-11 w-full rounded-lg border border-[#dbe7e3] bg-white pr-3 pl-9 text-[13px] text-[#3c534f] placeholder:text-[#a3b2ae] focus:border-[#2d8a7b] focus:ring-2 focus:ring-[#2d8a7b]/20 focus:outline-hidden"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="attendance-course" className="text-[11px] font-medium text-[#6b7f7b]">
                            Course
                        </label>
                        <select
                            id="attendance-course"
                            value={course}
                            onChange={(event) => setCourse(event.target.value)}
                            className="mt-1.5 h-11 w-full rounded-lg border border-[#dbe7e3] bg-white px-3 text-[13px] text-[#3c534f] focus:border-[#2d8a7b] focus:ring-2 focus:ring-[#2d8a7b]/20 focus:outline-hidden"
                        >
                            <option value="all">All courses</option>
                            {courses.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="attendance-type" className="text-[11px] font-medium text-[#6b7f7b]">
                            Examination type
                        </label>
                        <select
                            id="attendance-type"
                            value={mode}
                            onChange={(event) => setMode(event.target.value as 'all' | ExaminationMode)}
                            className="mt-1.5 h-11 w-full rounded-lg border border-[#dbe7e3] bg-white px-3 text-[13px] text-[#3c534f] focus:border-[#2d8a7b] focus:ring-2 focus:ring-[#2d8a7b]/20 focus:outline-hidden"
                        >
                            <option value="all">All types</option>
                            <option value="online">Online exam</option>
                            <option value="pen_and_paper">Pen-and-paper</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="attendance-range" className="text-[11px] font-medium text-[#6b7f7b]">
                            Date range
                        </label>
                        <select
                            id="attendance-range"
                            value={range}
                            onChange={(event) => setRange(event.target.value as DateRange)}
                            className="mt-1.5 h-11 w-full rounded-lg border border-[#dbe7e3] bg-white px-3 text-[13px] text-[#3c534f] focus:border-[#2d8a7b] focus:ring-2 focus:ring-[#2d8a7b]/20 focus:outline-hidden"
                        >
                            {(Object.keys(dateRangeLabels) as DateRange[]).map((value) => (
                                <option key={value} value={value}>
                                    {dateRangeLabels[value]}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </section>

            <section className="mt-4 overflow-hidden rounded-2xl border border-[#e2ebe7] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef3f1] px-5 py-4 sm:px-6">
                    <h3 className="text-[15px] font-semibold tracking-tight text-[#102b28]">Past examinations &amp; Attendance</h3>
                    <span className="text-[11px] font-medium text-[#9baba7]">Newest first</span>
                </div>

                {records.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                        <span className="flex size-12 items-center justify-center rounded-full bg-[#f1f7f5] text-[#8aa39d]">
                            <CalendarCheck2 className="size-5" aria-hidden="true" />
                        </span>
                        <p className="mt-4 text-sm font-semibold text-[#2f4a45]">No attendance records yet.</p>
                        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#93a5a1]">
                            Once a proctor ends an examination for your section, it appears here with the attendance status they recorded.
                        </p>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                        <span className="flex size-12 items-center justify-center rounded-full bg-[#f1f7f5] text-[#8aa39d]">
                            <Search className="size-5" aria-hidden="true" />
                        </span>
                        <p className="mt-4 text-sm font-semibold text-[#2f4a45]">No examinations match your filters.</p>
                        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#93a5a1]">
                            Try a different course, examination type, or date range.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[860px] text-left">
                                <thead className="bg-[#f8faf9] text-[10px] font-semibold tracking-[0.16em] text-[#7b8f8a] uppercase">
                                    <tr>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Examination
                                        </th>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Course
                                        </th>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Date &amp; time
                                        </th>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Type
                                        </th>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Session
                                        </th>
                                        <th scope="col" className="px-6 py-3 font-semibold">
                                            Attendance
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#eef3f1]">
                                    {filtered.map((record) => (
                                        <tr key={record.examination_id} className="transition-colors hover:bg-[#fafcfb]">
                                            <td className="px-6 py-4 text-sm font-semibold text-[#1e3834]">{record.title}</td>
                                            <td className="px-6 py-4">
                                                <p className="text-[13px] font-medium text-[#3c534f]">{record.subject}</p>
                                                <p className="mt-0.5 text-[11px] text-[#9baba7]">{record.section}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-[13px] font-medium text-[#3c534f]">{record.date_label}</p>
                                                <p className="mt-0.5 text-[11px] text-[#9baba7]">{record.time_range}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap',
                                                        modeTone[record.mode],
                                                    )}
                                                >
                                                    {record.mode_label}
                                                </span>
                                                <p className="mt-1 text-[11px] text-[#9baba7]">
                                                    {record.mode === 'online' ? 'Online examination' : 'Pen-and-paper examination'}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center rounded-full border border-[#e2ebe7] bg-[#f4f7f5] px-2.5 py-1 text-[11px] font-semibold text-[#7b8f8a]">
                                                    {record.status_label}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <AttendanceBadge status={record.attendance_status} label={record.attendance_status_label} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <ul className="divide-y divide-[#eef3f1] md:hidden">
                            {filtered.map((record) => (
                                <li key={record.examination_id} className="space-y-3 px-5 py-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-[#1e3834]">{record.title}</p>
                                            <p className="mt-0.5 text-xs text-[#7b8f8a]">{record.subject}</p>
                                            <p className="mt-0.5 text-[11px] text-[#9baba7]">{record.section}</p>
                                        </div>
                                        <AttendanceBadge status={record.attendance_status} label={record.attendance_status_label} />
                                    </div>

                                    <p className="flex items-center gap-1.5 text-[11px] text-[#93a5a1]">
                                        <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                                        {record.date_label} · {record.time_range}
                                    </p>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={cn(
                                                'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap',
                                                modeTone[record.mode],
                                            )}
                                        >
                                            {record.mode_label}
                                        </span>
                                        <span className="inline-flex items-center rounded-full border border-[#e2ebe7] bg-[#f4f7f5] px-2.5 py-1 text-[11px] font-semibold text-[#7b8f8a]">
                                            {record.status_label}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eef3f1] px-5 py-3.5 sm:px-6">
                            <p className="text-[11px] text-[#9baba7]">
                                Showing {filtered.length} of {records.length} {records.length === 1 ? 'examination' : 'examinations'}
                            </p>
                            <p className="text-[11px] text-[#9baba7]">Only your examination records are shown.</p>
                        </div>
                    </>
                )}
            </section>

            <section className="mt-5">
                <p className="text-[12px] font-semibold text-[#3c534f]">About your records</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#93a5a1]">
                    “Ended” is the session status, not an exam result. “Not yet checked” does not mean absent.
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#93a5a1]">
                    For attendance corrections, contact your instructor. Only your proctor can record or change attendance.
                </p>
            </section>
        </StudentLayout>
    );
}
