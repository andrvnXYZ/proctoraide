import ExaminationStatusBadge from '@/components/student/examination-status-badge';
import StudentLayout from '@/layouts/student-layout';
import { type StudentCourse } from '@/types/student';
import { Head, Link } from '@inertiajs/react';
import { BookOpen, CalendarClock, ClipboardList, GraduationCap, UserRound } from 'lucide-react';

interface CoursesPageProps {
    courses: StudentCourse[];
}

function courseLabel(course: StudentCourse): string {
    return [course.subject, course.section].filter(Boolean).join(' · ');
}

export default function StudentCourses({ courses }: CoursesPageProps) {
    const examinationCount = courses.reduce((total, course) => total + course.upcoming_examinations.length, 0);

    return (
        <StudentLayout title="Courses">
            <Head title="Courses" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#102b28] sm:text-[28px]">My Courses</h2>
                    <p className="mt-1.5 text-sm text-[#6b7f7b]">The subjects and sections you are enrolled in this term.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <span className="rounded-full border border-[#e2ebe7] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5f7b75]">
                        {courses.length} {courses.length === 1 ? 'course' : 'courses'}
                    </span>
                    <span className="rounded-full border border-[#e2ebe7] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5f7b75]">
                        {examinationCount} upcoming {examinationCount === 1 ? 'examination' : 'examinations'}
                    </span>
                </div>
            </div>

            {courses.length === 0 ? (
                <section className="mt-6 rounded-2xl border border-[#e2ebe7] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]">
                    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                        <span className="flex size-12 items-center justify-center rounded-full bg-[#f1f7f5] text-[#8aa39d]">
                            <BookOpen className="size-5" aria-hidden="true" />
                        </span>
                        <p className="mt-4 text-sm font-semibold text-[#2f4a45]">No courses yet.</p>
                        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#93a5a1]">
                            Your courses appear here once a proctor enrolls you in a subject and section.
                        </p>
                    </div>
                </section>
            ) : (
                <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {courses.map((course) => (
                        <article
                            key={course.id}
                            className="flex flex-col overflow-hidden rounded-2xl border border-[#e2ebe7] bg-white shadow-[0_18px_40px_-36px_rgba(9,48,45,0.55)]"
                        >
                            <div className="border-b border-[#eef3f1] px-5 py-5">
                                <div className="flex items-start gap-3">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f2ef] text-[#1c6b5e]">
                                        <BookOpen className="size-5" aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-[15px] font-semibold tracking-tight break-words text-[#102b28]">{course.subject}</h3>
                                        <p className="mt-0.5 text-xs text-[#93a5a1]">{course.section}</p>
                                    </div>
                                </div>

                                <dl className="mt-4 space-y-2 text-xs">
                                    <div className="flex items-center gap-2 text-[#6b7f7b]">
                                        <UserRound className="size-3.5 shrink-0 text-[#9baba7]" aria-hidden="true" />
                                        <dt className="sr-only">Instructor</dt>
                                        <dd className="truncate">{course.instructor ?? 'Instructor to be assigned'}</dd>
                                    </div>
                                    <div className="flex items-center gap-2 text-[#6b7f7b]">
                                        <GraduationCap className="size-3.5 shrink-0 text-[#9baba7]" aria-hidden="true" />
                                        <dt className="sr-only">Year level</dt>
                                        <dd className="truncate">{course.year_level ?? 'Year level not set'}</dd>
                                    </div>
                                </dl>
                            </div>

                            <div className="flex flex-1 flex-col px-5 py-4">
                                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9baba7] uppercase">Upcoming examinations</p>

                                {course.upcoming_examinations.length === 0 ? (
                                    <div className="mt-3 flex items-center gap-2 text-xs text-[#93a5a1]">
                                        <ClipboardList className="size-3.5 shrink-0" aria-hidden="true" />
                                        <p>No upcoming examinations scheduled.</p>
                                    </div>
                                ) : (
                                    <ul className="mt-3 space-y-2.5">
                                        {course.upcoming_examinations.map((examination) => (
                                            <li key={examination.id} className="rounded-lg border border-[#eef3f1] bg-[#f9fbfa] px-3 py-2.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="text-[13px] font-semibold text-[#1e3834]">{examination.title}</p>
                                                    <ExaminationStatusBadge status={examination.status} />
                                                </div>
                                                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#93a5a1]">
                                                    <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                                                    {examination.schedule}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="border-t border-[#eef3f1] px-5 py-3">
                                <Link
                                    href={route('student.examinations.index')}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c6b5e] transition-colors hover:text-[#124f46] hover:underline"
                                >
                                    Open examinations
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </StudentLayout>
    );
}
