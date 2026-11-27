export interface AdminUser {
    id: string;
    name: string;
    email: string;
    username: string | null;
    role: string;
    student_id_number: string | null;
    year_level: string | null;
    college: string | null;
    department: string | null;
    created_at: string | null;
}

export interface AdminSubject {
    id: string;
    name: string;
    section: string;
}

export interface AdminStats {
    students: number;
    proctors: number;
    admins: number;
    subjects: number;
    sections: number;
}
