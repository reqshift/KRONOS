-- KRONOS database verification. Run with: psql -v ON_ERROR_STOP=1 -f verify.sql

\set ON_ERROR_STOP on

SELECT 'PASS row count users=' || COUNT(*) AS check_name FROM users;
SELECT 'PASS row count notifications=' || COUNT(*) AS check_name FROM notifications;
SELECT 'PASS row count obs_courses=' || COUNT(*) AS check_name FROM obs_courses;
SELECT 'PASS row count obs_course_schedules=' || COUNT(*) AS check_name FROM obs_course_schedules;
SELECT 'PASS row count obs_enrollments=' || COUNT(*) AS check_name FROM obs_enrollments;
SELECT 'PASS row count obs_transcripts=' || COUNT(*) AS check_name FROM obs_transcripts;
SELECT 'PASS row count obs_terms=' || COUNT(*) AS check_name FROM obs_terms;
SELECT 'PASS row count obs_final_transcripts=' || COUNT(*) AS check_name FROM obs_final_transcripts;
SELECT 'PASS row count lms_course_materials=' || COUNT(*) AS check_name FROM lms_course_materials;
SELECT 'PASS row count lms_assignments=' || COUNT(*) AS check_name FROM lms_assignments;
SELECT 'PASS row count lms_submissions=' || COUNT(*) AS check_name FROM lms_submissions;
SELECT 'PASS row count lms_grades=' || COUNT(*) AS check_name FROM lms_grades;

DO $$
DECLARE
    open_terms BIGINT;
    final_rows BIGINT;
BEGIN
    SELECT COUNT(*) INTO open_terms FROM obs_terms WHERE status = 'OPEN';
    SELECT COUNT(*) INTO final_rows FROM obs_final_transcripts;
    IF open_terms <> 1 OR final_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL term seed open_terms=% final_rows=%', open_terms, final_rows;
    END IF;
    RAISE NOTICE 'PASS one OPEN term and zero official transcript rows';
END $$;

DO $$
DECLARE
    violations BIGINT;
BEGIN
    SELECT COUNT(*) INTO violations
    FROM obs_enrollments e1
    JOIN obs_enrollments e2
      ON e2.student_id = e1.student_id
     AND e2.id > e1.id
     AND e2.status IN ('APPROVED', 'PENDING')
    JOIN obs_course_schedules s1 ON s1.course_id = e1.course_id
    JOIN obs_course_schedules s2
      ON s2.course_id = e2.course_id
     AND s2.day_of_week = s1.day_of_week
     AND s1.start_time < s2.end_time
     AND s1.end_time > s2.start_time
    WHERE e1.status IN ('APPROVED', 'PENDING');

    IF violations <> 0 THEN
        RAISE EXCEPTION 'FAIL approved/pending schedule overlap count=%', violations;
    END IF;
    RAISE NOTICE 'PASS no approved/pending enrollment schedule overlaps (0 rows)';
END $$;

DO $$
DECLARE
    bad_courses BIGINT;
    bad_enrollments BIGINT;
    bad_submissions BIGINT;
    bad_grades BIGINT;
BEGIN
    SELECT COUNT(*) INTO bad_courses
    FROM obs_courses c JOIN users u ON u.id = c.professor_id
    WHERE u.role <> 'PROFESSOR';

    SELECT COUNT(*) INTO bad_enrollments
    FROM obs_enrollments e JOIN users u ON u.id = e.student_id
    WHERE u.role <> 'STUDENT';

    SELECT COUNT(*) INTO bad_submissions
    FROM lms_submissions s JOIN users u ON u.id = s.student_id
    WHERE u.role <> 'STUDENT';

    SELECT COUNT(*) INTO bad_grades
    FROM lms_grades g JOIN users u ON u.id = g.student_id
    WHERE u.role <> 'STUDENT';

    IF bad_courses <> 0 OR bad_enrollments <> 0 OR bad_submissions <> 0 OR bad_grades <> 0 THEN
        RAISE EXCEPTION 'FAIL role integrity courses=% enrollments=% submissions=% grades=%',
            bad_courses, bad_enrollments, bad_submissions, bad_grades;
    END IF;
    RAISE NOTICE 'PASS course professors and enrollment/submission/grade students have valid roles';
END $$;

DO $$
DECLARE
    violations BIGINT;
BEGIN
    SELECT COUNT(*) INTO violations
    FROM lms_submissions s
    JOIN lms_assignments a ON a.id = s.assignment_id
    WHERE a.status NOT IN ('Published', 'Closed', 'Graded')
       OR s.submitted_at > a.deadline
       OR NOT EXISTS (
            SELECT 1
            FROM obs_enrollments e
            WHERE e.student_id = s.student_id
              AND e.course_id = a.course_id
              AND e.status = 'APPROVED'
       );

    IF violations <> 0 THEN
        RAISE EXCEPTION 'FAIL invalid submission rules count=%', violations;
    END IF;
    RAISE NOTICE 'PASS submissions have approved enrollment, valid assignment state, and on-time timestamps';
END $$;

DO $$
DECLARE
    missing_grades BIGINT;
BEGIN
    SELECT COUNT(*) INTO missing_grades
    FROM lms_assignments a
    JOIN obs_enrollments e
      ON e.course_id = a.course_id
     AND e.status = 'APPROVED'
    WHERE a.status = 'Graded'
      AND NOT EXISTS (
          SELECT 1 FROM lms_grades g
          WHERE g.assignment_id = a.id AND g.student_id = e.student_id
      );

    IF missing_grades <> 0 THEN
        RAISE EXCEPTION 'FAIL graded assignment missing required grade rows=%', missing_grades;
    END IF;
    RAISE NOTICE 'PASS every Graded assignment has a grade for every approved student';
END $$;

DO $$
DECLARE
    bad_draft BIGINT;
    bad_professor BIGINT;
BEGIN
    SELECT COUNT(*) INTO bad_draft
    FROM lms_grades g JOIN lms_assignments a ON a.id = g.assignment_id
    WHERE a.status = 'Draft';

    SELECT COUNT(*) INTO bad_professor
    FROM lms_grades g
    JOIN lms_assignments a ON a.id = g.assignment_id
    JOIN obs_courses c ON c.id = a.course_id
    WHERE g.graded_by <> c.professor_id;

    IF bad_draft <> 0 OR bad_professor <> 0 THEN
        RAISE EXCEPTION 'FAIL grade ownership/state draft_grades=% wrong_professors=%', bad_draft, bad_professor;
    END IF;
    RAISE NOTICE 'PASS no grades on Draft assignments and every grade is by the course professor';
END $$;

DO $$
DECLARE
    bad_value BIGINT;
    missing_required BIGINT;
    unexpected BIGINT;
BEGIN
    SELECT COUNT(*) INTO bad_value
    FROM obs_transcripts t
    JOIN obs_enrollments e ON e.id = t.enrollment_id
    WHERE t.course_grade IS DISTINCT FROM (
        SELECT ROUND(AVG(g.score)::numeric, 2)
        FROM lms_assignments a
        JOIN lms_grades g
          ON g.assignment_id = a.id
         AND g.student_id = e.student_id
        WHERE a.course_id = e.course_id
          AND a.status = 'Graded'
    );

    SELECT COUNT(*) INTO missing_required
    FROM obs_enrollments e
    WHERE e.status = 'APPROVED'
      AND EXISTS (
          SELECT 1 FROM lms_assignments a
          WHERE a.course_id = e.course_id AND a.status = 'Graded'
      )
      AND NOT EXISTS (
          SELECT 1 FROM obs_transcripts t WHERE t.enrollment_id = e.id
      );

    SELECT COUNT(*) INTO unexpected
    FROM obs_transcripts t
    JOIN obs_enrollments e ON e.id = t.enrollment_id
    WHERE e.status <> 'APPROVED'
       OR NOT EXISTS (
           SELECT 1 FROM lms_assignments a
           WHERE a.course_id = e.course_id AND a.status = 'Graded'
       );

    IF bad_value <> 0 OR missing_required <> 0 OR unexpected <> 0 THEN
        RAISE EXCEPTION 'FAIL transcript rules bad_values=% missing=% unexpected=%',
            bad_value, missing_required, unexpected;
    END IF;
    RAISE NOTICE 'PASS transcripts equal ROUND(AVG(score), 2) for Graded assignments and have exact enrollment coverage';
END $$;

DO $$
DECLARE
    missing_assignment_states BIGINT;
    missing_enrollment_states BIGINT;
    conflict_rows BIGINT;
BEGIN
    SELECT COUNT(*) INTO missing_assignment_states
    FROM (VALUES ('Draft'), ('Published'), ('Closed'), ('Graded')) AS expected(status)
    WHERE NOT EXISTS (
        SELECT 1 FROM lms_assignments a WHERE a.status = expected.status
    );

    SELECT COUNT(*) INTO missing_enrollment_states
    FROM (VALUES ('PENDING'), ('APPROVED'), ('REJECTED')) AS expected(status)
    WHERE NOT EXISTS (
        SELECT 1 FROM obs_enrollments e WHERE e.status = expected.status
    );

    SELECT COUNT(*) INTO conflict_rows
    FROM obs_course_schedules s1
    JOIN obs_courses c1 ON c1.id = s1.course_id AND c1.code = 'SENG330'
    JOIN obs_course_schedules s2
      ON s2.day_of_week = s1.day_of_week
     AND s1.start_time < s2.end_time
     AND s1.end_time > s2.start_time
    JOIN obs_courses c2 ON c2.id = s2.course_id AND c2.code = 'MATH201';

    IF missing_assignment_states <> 0 OR missing_enrollment_states <> 0 OR conflict_rows = 0 THEN
        RAISE EXCEPTION 'FAIL demo coverage assignment_states_missing=% enrollment_states_missing=% conflict_rows=%',
            missing_assignment_states, missing_enrollment_states, conflict_rows;
    END IF;
    RAISE NOTICE 'PASS all assignment/enrollment states are present and SENG330/MATH201 overlap';
END $$;

DO $$
BEGIN
    BEGIN
        INSERT INTO obs_enrollments (student_id, course_id, status)
        VALUES (5, 1, 'APPROVED');
        RAISE EXCEPTION 'FAIL duplicate enrollment insert was accepted';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'PASS duplicate enrollment insert rejected';
    END;

    BEGIN
        INSERT INTO lms_grades (assignment_id, student_id, score, graded_by)
        VALUES (1, 5, 101, 2);
        RAISE EXCEPTION 'FAIL score 101 insert was accepted';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'PASS score 101 insert rejected';
    END;

    BEGIN
        INSERT INTO lms_course_materials
            (course_id, title, type, original_name, stored_name, mime_type, size_bytes, external_url)
        VALUES
            (1, 'Invalid FILE metadata', 'FILE', 'bad.pdf', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.pdf',
             'application/pdf', 10, 'https://example.org/invalid-file');
        RAISE EXCEPTION 'FAIL FILE material with external_url was accepted';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'PASS FILE material with external_url rejected';
    END;

    BEGIN
        INSERT INTO lms_submissions
            (assignment_id, student_id, original_name, stored_name, mime_type, size_bytes)
        VALUES
            (3, 5, 'bad.zip', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc.zip', 'application/zip', 10);
        RAISE EXCEPTION 'FAIL non-PDF submission was accepted';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'PASS non-PDF submission rejected';
    END;
END $$;

SELECT 'PASS all verification checks completed' AS check_name;
