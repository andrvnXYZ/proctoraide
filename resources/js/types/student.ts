export type ExaminationStatus = 'scheduled' | 'ongoing' | 'completed' | 'cancelled' | 'missed';

export interface Examination {
    id: string | number;
    title: string;
    course?: string | null;
    course_code?: string | null;
    schedule?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    duration_minutes?: number | null;
    status: ExaminationStatus;
    score?: number | null;
    total_items?: number | null;
    join_url?: string | null;
}

export type SessionJoinState = 'open' | 'started' | 'closed' | 'ended' | 'cancelled';

export type ParticipantStatus = 'pending' | 'approved';

export interface StudentExaminationSession {
    id: string;
    title: string;
    subject: string;
    section: string;
    scheduled_date: string;
    start_time: string;
    end_time: string;
    date_label: string;
    time_range: string;
    schedule: string;
    status: ExaminationStatus;
    status_label: string;
    join_state: SessionJoinState;
    join_state_label: string;
    is_joinable: boolean;
    has_joined: boolean;
    participant_status: ParticipantStatus | null;
    participant_status_label: string | null;
}

export interface ActiveSessionJoin {
    examination_id: string;
    title: string;
    subject: string;
    section: string;
    schedule: string;
    status: ExaminationStatus;
    status_label: string;
    mode: ExaminationMode;
    mode_label: string;
    external_link: string | null;
    join_state: SessionJoinState;
    join_state_label: string;
    joined_at: string | null;
    participant_status: ParticipantStatus;
    participant_status_label: string;
    attendance_status: 'present' | 'absent' | 'late' | 'excused' | null;
    attendance_status_label: string | null;
    is_approved: boolean;
    can_enter: boolean;
    room_url: string;
    has_ended: boolean;
    is_cancelled: boolean;
    timing: WaitingRoomTiming;
}

export interface ExaminationRoomExam {
    id: string;
    title: string;
    subject: string;
    section: string;
    mode: ExaminationMode;
    mode_label: string;
    external_link: string | null;
    scheduled_date: string;
    start_time: string;
    end_time: string;
    date_label: string;
    time_range: string;
    schedule: string;
    status: ExaminationStatus;
    status_label: string;
    started_at: string | null;
    ended_at: string | null;
}

export interface ExaminationRoomTiming {
    server_time: string;
    started_at: string | null;
    ends_at: string | null;
}

export interface WaitingRoomTiming {
    server_time: string;
    starts_at: string | null;
    ends_at: string | null;
}

export interface ExaminationRoomParticipant {
    student_name: string;
    student_id_number: string | null;
    joined_at: string | null;
    approved_at: string | null;
    entered_at: string | null;
}

export interface CourseExamination {
    id: string;
    title: string;
    schedule: string;
    status: ExaminationStatus;
    status_label: string;
}

export interface StudentCourse {
    id: string;
    subject: string;
    section: string;
    year_level: string | null;
    instructor: string | null;
    upcoming_examinations: CourseExamination[];
}

export type ExaminationMode = 'online' | 'pen_and_paper';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface StudentAttendanceRecord {
    examination_id: string;
    title: string;
    subject: string;
    section: string;
    date_label: string;
    time_range: string;
    schedule: string;
    scheduled_date: string;
    status: ExaminationStatus;
    status_label: string;
    mode: ExaminationMode;
    mode_label: string;
    attendance_status: AttendanceStatus | null;
    attendance_status_label: string;
}

export interface Announcement {
    id: string | number;
    title: string;
    body?: string | null;
    published_at?: string | null;
    is_unread?: boolean;
}
