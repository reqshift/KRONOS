-- KRONOS database schema
-- source = docs/database-design.md v1.0, Technical Design v3.1.
-- Target: PostgreSQL 16+.
-- Business rules such as schedule conflicts, assignment state transitions, and
-- professor-role authorization are enforced by the backend, not by the database.
-- No triggers, functions, or views are used here.

BEGIN;

DROP TABLE IF EXISTS lms_grades CASCADE;
DROP TABLE IF EXISTS lms_submissions CASCADE;
DROP TABLE IF EXISTS lms_assignments CASCADE;
DROP TABLE IF EXISTS lms_course_materials CASCADE;
DROP TABLE IF EXISTS obs_final_transcripts CASCADE;
DROP TABLE IF EXISTS obs_terms CASCADE;
DROP TABLE IF EXISTS obs_transcripts CASCADE;
DROP TABLE IF EXISTS obs_enrollments CASCADE;
DROP TABLE IF EXISTS obs_course_schedules CASCADE;
DROP TABLE IF EXISTS obs_courses CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    id BIGSERIAL CONSTRAINT pk_users PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL CONSTRAINT uq_users_email UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    student_no VARCHAR(20) NULL CONSTRAINT uq_users_student_no UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_users_role CHECK (role IN ('STUDENT', 'PROFESSOR', 'ADMIN')),
    CONSTRAINT ck_users_student_no_role CHECK (role = 'STUDENT' OR student_no IS NULL)
);

CREATE TABLE obs_terms (
    id BIGSERIAL CONSTRAINT pk_obs_terms PRIMARY KEY,
    name VARCHAR(40) NOT NULL CONSTRAINT uq_obs_terms_name UNIQUE,
    status VARCHAR(10) NOT NULL,
    closed_at TIMESTAMPTZ NULL,
    CONSTRAINT ck_obs_terms_status CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT ck_obs_terms_closed_at CHECK (
        (status = 'OPEN' AND closed_at IS NULL)
        OR (status = 'CLOSED' AND closed_at IS NOT NULL)
    )
);

CREATE UNIQUE INDEX uq_obs_terms_one_open ON obs_terms ((true)) WHERE status = 'OPEN';

CREATE TABLE notifications (
    id BIGSERIAL CONSTRAINT pk_notifications PRIMARY KEY,
    user_id BIGINT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE obs_courses (
    id BIGSERIAL CONSTRAINT pk_obs_courses PRIMARY KEY,
    code VARCHAR(30) NOT NULL CONSTRAINT uq_obs_courses_code UNIQUE,
    name VARCHAR(150) NOT NULL,
    professor_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_obs_courses_professor FOREIGN KEY (professor_id) REFERENCES users(id)
);

CREATE TABLE obs_course_schedules (
    id BIGSERIAL CONSTRAINT pk_obs_course_schedules PRIMARY KEY,
    course_id BIGINT NOT NULL,
    day_of_week SMALLINT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    CONSTRAINT fk_obs_course_schedules_course FOREIGN KEY (course_id) REFERENCES obs_courses(id),
    CONSTRAINT ck_obs_course_schedules_day_of_week CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT ck_obs_course_schedules_end_after_start CHECK (end_time > start_time)
);

CREATE TABLE obs_enrollments (
    id BIGSERIAL CONSTRAINT pk_obs_enrollments PRIMARY KEY,
    student_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_obs_enrollments_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT fk_obs_enrollments_course FOREIGN KEY (course_id) REFERENCES obs_courses(id),
    CONSTRAINT uq_enrollments_student_course UNIQUE (student_id, course_id),
    CONSTRAINT ck_obs_enrollments_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);

CREATE TABLE obs_transcripts (
    id BIGSERIAL CONSTRAINT pk_obs_transcripts PRIMARY KEY,
    enrollment_id BIGINT NOT NULL CONSTRAINT uq_obs_transcripts_enrollment UNIQUE,
    course_grade DECIMAL(5, 2) NOT NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'LMS',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_obs_transcripts_enrollment FOREIGN KEY (enrollment_id) REFERENCES obs_enrollments(id),
    CONSTRAINT ck_obs_transcripts_course_grade CHECK (course_grade BETWEEN 0 AND 100)
);

CREATE TABLE obs_final_transcripts (
    id BIGSERIAL CONSTRAINT pk_obs_final_transcripts PRIMARY KEY,
    term_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    course_code VARCHAR(30) NOT NULL,
    course_name VARCHAR(150) NOT NULL,
    course_grade NUMERIC(5, 2) NULL,
    finalized_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_obs_final_transcripts_term FOREIGN KEY (term_id) REFERENCES obs_terms(id),
    CONSTRAINT fk_obs_final_transcripts_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT fk_obs_final_transcripts_course FOREIGN KEY (course_id) REFERENCES obs_courses(id),
    CONSTRAINT ck_obs_final_transcripts_grade CHECK (course_grade IS NULL OR course_grade BETWEEN 0 AND 100),
    CONSTRAINT uq_obs_final_transcripts_term_student_course UNIQUE (term_id, student_id, course_id)
);

CREATE TABLE lms_course_materials (
    id BIGSERIAL CONSTRAINT pk_lms_course_materials PRIMARY KEY,
    course_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    type VARCHAR(20) NOT NULL,
    original_name VARCHAR(255) NULL,
    stored_name VARCHAR(255) NULL,
    mime_type VARCHAR(100) NULL,
    size_bytes BIGINT NULL,
    external_url TEXT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_lms_course_materials_course FOREIGN KEY (course_id) REFERENCES obs_courses(id),
    CONSTRAINT ck_lms_course_materials_type CHECK (type IN ('FILE', 'LINK')),
    CONSTRAINT ck_lms_course_materials_size_bytes CHECK (size_bytes IS NULL OR size_bytes <= 10485760),
    CONSTRAINT ck_lms_course_materials_mime_pdf CHECK (type <> 'FILE' OR mime_type = 'application/pdf'),
    CONSTRAINT ck_lms_course_materials_payload CHECK (
        (type = 'FILE'
            AND stored_name IS NOT NULL
            AND original_name IS NOT NULL
            AND mime_type IS NOT NULL
            AND size_bytes IS NOT NULL
            AND external_url IS NULL)
        OR
        (type = 'LINK'
            AND external_url IS NOT NULL
            AND stored_name IS NULL)
    )
);

CREATE TABLE lms_assignments (
    id BIGSERIAL CONSTRAINT pk_lms_assignments PRIMARY KEY,
    course_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NULL,
    deadline TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_lms_assignments_course FOREIGN KEY (course_id) REFERENCES obs_courses(id),
    CONSTRAINT ck_lms_assignments_status CHECK (status IN ('Draft', 'Published', 'Closed', 'Graded'))
);

CREATE TABLE lms_submissions (
    id BIGSERIAL CONSTRAINT pk_lms_submissions PRIMARY KEY,
    assignment_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_lms_submissions_assignment FOREIGN KEY (assignment_id) REFERENCES lms_assignments(id),
    CONSTRAINT fk_lms_submissions_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT uq_submissions_assignment_student UNIQUE (assignment_id, student_id),
    CONSTRAINT ck_lms_submissions_mime_pdf CHECK (mime_type = 'application/pdf'),
    CONSTRAINT ck_lms_submissions_size_bytes CHECK (size_bytes <= 10485760)
);

CREATE TABLE lms_grades (
    id BIGSERIAL CONSTRAINT pk_lms_grades PRIMARY KEY,
    assignment_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    score INTEGER NOT NULL,
    graded_by BIGINT NOT NULL,
    graded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_lms_grades_assignment FOREIGN KEY (assignment_id) REFERENCES lms_assignments(id),
    CONSTRAINT fk_lms_grades_student FOREIGN KEY (student_id) REFERENCES users(id),
    CONSTRAINT fk_lms_grades_graded_by FOREIGN KEY (graded_by) REFERENCES users(id),
    CONSTRAINT uq_grades_assignment_student UNIQUE (assignment_id, student_id),
    CONSTRAINT ck_lms_grades_score CHECK (score BETWEEN 0 AND 100)
);

CREATE INDEX ix_obs_course_schedules_course_id
    ON obs_course_schedules (course_id);
CREATE INDEX ix_obs_enrollments_student_status
    ON obs_enrollments (student_id, status);
CREATE INDEX ix_obs_enrollments_course_status
    ON obs_enrollments (course_id, status);
CREATE INDEX ix_lms_assignments_course_status
    ON lms_assignments (course_id, status);
CREATE INDEX ix_notifications_user_is_read
    ON notifications (user_id, is_read);

-- Skipped: users(email) is covered by uq_users_email.
-- Skipped: obs_courses(code) is covered by uq_obs_courses_code.
-- Skipped: lms_submissions(assignment_id, student_id) is covered by uq_submissions_assignment_student.
-- Skipped: lms_grades(assignment_id, student_id) is covered by uq_grades_assignment_student.

COMMIT;
