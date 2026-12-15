-- Deterministic synthetic demo seed for local development only.
-- The referenced files are metadata only; no upload files are created by this seed.

BEGIN;

TRUNCATE TABLE
    lms_grades,
    lms_submissions,
    lms_assignments,
    lms_course_materials,
    obs_final_transcripts,
    obs_terms,
    obs_transcripts,
    obs_enrollments,
    obs_course_schedules,
    obs_courses,
    notifications,
    users
RESTART IDENTITY CASCADE;

-- Demo password for every user: Kronos2026! (bcrypt cost 10; local demo only).
INSERT INTO users (id, name, email, password_hash, role, student_no, created_at) VALUES
    (1,  'Kronos Administrator', 'admin@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'ADMIN',     NULL,       '2026-12-15 08:00:00+00'),
    (2,  'Aylin Demir',          'professor@kronos.local', '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'PROFESSOR', NULL,       '2026-12-15 08:01:00+00'),
    (3,  'Kerem Yılmaz',         'kerem@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'PROFESSOR', NULL,       '2026-12-15 08:02:00+00'),
    (4,  'Derya Acar',           'derya@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'PROFESSOR', NULL,       '2026-12-15 08:03:00+00'),
    (5,  'Ece Kaya',             'student@kronos.local',   '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200101', '2026-12-15 08:10:00+00'),
    (6,  'Baran Özdemir',        'baran@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200102', '2026-12-15 08:11:00+00'),
    (7,  'Selin Arslan',         'selin@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200103', '2026-12-15 08:12:00+00'),
    (8,  'Mert Koç',             'mert@kronos.local',      '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200104', '2026-12-15 08:13:00+00'),
    (9,  'İpek Şahin',           'ipek@kronos.local',      '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200105', '2026-12-15 08:14:00+00'),
    (10, 'Caner Erden',          'caner@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200106', '2026-12-15 08:15:00+00'),
    (11, 'Duru Kılıç',           'duru@kronos.local',      '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200107', '2026-12-15 08:16:00+00'),
    (12, 'Ozan Güneş',           'ozan@kronos.local',      '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200108', '2026-12-15 08:17:00+00'),
    (13, 'Melis Yalçın',         'melis@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200109', '2026-12-15 08:18:00+00'),
    (14, 'Emre Aksoy',           'emre@kronos.local',      '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200110', '2026-12-15 08:19:00+00'),
    (15, 'Nazlı Tekin',          'nazli@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200111', '2026-12-15 08:20:00+00'),
    (16, 'Tolga Çetin',          'tolga@kronos.local',     '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC', 'STUDENT',   '230200112', '2026-12-15 08:21:00+00');

INSERT INTO obs_terms (id, name, status, closed_at)
VALUES (1, '2026 Fall', 'OPEN', NULL);

INSERT INTO obs_courses (id, code, name, professor_id, created_at) VALUES
    (1, 'SENG330', 'Software Project Management', 2, '2026-12-15 09:00:00+00'),
    (2, 'SENG312', 'Software Architecture',       2, '2026-12-15 09:01:00+00'),
    (3, 'SENG315', 'Secure Software Engineering', 3, '2026-12-15 09:02:00+00'),
    (4, 'CENG303', 'Programming Languages',       3, '2026-12-15 09:03:00+00'),
    (5, 'MATH201', 'Engineering Mathematics II',   4, '2026-12-15 09:04:00+00'),
    (6, 'SENG341', 'Product Quality Metrics',     4, '2026-12-15 09:05:00+00');

-- The only designed cross-course schedule overlap is SENG330 and MATH201:
-- both meet on Wednesday during 10:30-11:50.
INSERT INTO obs_course_schedules (id, course_id, day_of_week, start_time, end_time) VALUES
    (1,  1, 1, '09:00', '11:00'),
    (2,  1, 3, '10:00', '11:50'),
    (3,  2, 2, '09:00', '10:50'),
    (4,  2, 4, '13:00', '14:50'),
    (5,  3, 1, '13:00', '14:50'),
    (6,  3, 5, '09:00', '10:50'),
    (7,  4, 2, '11:00', '12:50'),
    (8,  4, 4, '09:00', '10:50'),
    (9,  5, 3, '10:30', '12:00'),
    (10, 5, 5, '13:00', '14:50'),
    (11, 6, 1, '15:00', '16:50'),
    (12, 6, 4, '15:00', '16:50');

INSERT INTO obs_enrollments (id, student_id, course_id, status, created_at) VALUES
    (1,  5,  1, 'APPROVED', '2026-12-15 10:00:00+00'),
    (2,  5,  2, 'APPROVED', '2026-12-15 10:01:00+00'),
    (3,  5,  3, 'APPROVED', '2026-12-15 10:02:00+00'),
    (4,  5,  6, 'APPROVED', '2026-12-15 10:03:00+00'),
    (5,  5,  4, 'PENDING',  '2026-12-15 10:04:00+00'),
    (6,  6,  1, 'APPROVED', '2026-12-15 10:05:00+00'),
    (7,  6,  2, 'APPROVED', '2026-12-15 10:06:00+00'),
    (8,  6,  4, 'APPROVED', '2026-12-15 10:07:00+00'),
    (9,  6,  6, 'APPROVED', '2026-12-15 10:08:00+00'),
    (10, 7,  2, 'APPROVED', '2026-12-15 10:09:00+00'),
    (11, 7,  3, 'APPROVED', '2026-12-15 10:10:00+00'),
    (12, 7,  4, 'APPROVED', '2026-12-15 10:11:00+00'),
    (13, 7,  6, 'APPROVED', '2026-12-15 10:12:00+00'),
    (14, 8,  1, 'APPROVED', '2026-12-15 10:13:00+00'),
    (15, 8,  2, 'APPROVED', '2026-12-15 10:14:00+00'),
    (16, 8,  3, 'APPROVED', '2026-12-15 10:15:00+00'),
    (17, 8,  4, 'APPROVED', '2026-12-15 10:16:00+00'),
    (18, 8,  6, 'APPROVED', '2026-12-15 10:17:00+00'),
    (19, 9,  2, 'APPROVED', '2026-12-15 10:18:00+00'),
    (20, 9,  3, 'APPROVED', '2026-12-15 10:19:00+00'),
    (21, 9,  5, 'APPROVED', '2026-12-15 10:20:00+00'),
    (22, 9,  6, 'PENDING',  '2026-12-15 10:21:00+00'),
    (23, 10, 2, 'APPROVED', '2026-12-15 10:22:00+00'),
    (24, 10, 4, 'APPROVED', '2026-12-15 10:23:00+00'),
    (25, 10, 5, 'APPROVED', '2026-12-15 10:24:00+00'),
    (26, 11, 3, 'APPROVED', '2026-12-15 10:25:00+00'),
    (27, 11, 4, 'APPROVED', '2026-12-15 10:26:00+00'),
    (28, 11, 5, 'APPROVED', '2026-12-15 10:27:00+00'),
    (29, 12, 3, 'APPROVED', '2026-12-15 10:28:00+00'),
    (30, 12, 4, 'APPROVED', '2026-12-15 10:29:00+00'),
    (31, 12, 6, 'APPROVED', '2026-12-15 10:30:00+00'),
    (32, 13, 2, 'APPROVED', '2026-12-15 10:31:00+00'),
    (33, 13, 4, 'APPROVED', '2026-12-15 10:32:00+00'),
    (34, 13, 6, 'APPROVED', '2026-12-15 10:33:00+00'),
    (35, 13, 5, 'REJECTED', '2026-12-15 10:34:00+00'),
    (36, 14, 1, 'APPROVED', '2026-12-15 10:35:00+00'),
    (37, 14, 3, 'APPROVED', '2026-12-15 10:36:00+00'),
    (38, 14, 4, 'APPROVED', '2026-12-15 10:37:00+00'),
    (39, 14, 6, 'APPROVED', '2026-12-15 10:38:00+00'),
    (40, 15, 2, 'APPROVED', '2026-12-15 10:39:00+00'),
    (41, 15, 5, 'APPROVED', '2026-12-15 10:40:00+00'),
    (42, 15, 6, 'PENDING',  '2026-12-15 10:41:00+00'),
    (43, 16, 1, 'APPROVED', '2026-12-15 10:42:00+00'),
    (44, 16, 4, 'APPROVED', '2026-12-15 10:43:00+00'),
    (45, 16, 6, 'APPROVED', '2026-12-15 10:44:00+00'),
    (46, 16, 5, 'REJECTED', '2026-12-15 10:45:00+00'),
    (47, 7,  1, 'APPROVED', '2026-12-15 10:46:00+00');

INSERT INTO lms_course_materials
    (id, course_id, title, type, original_name, stored_name, mime_type, size_bytes, external_url, uploaded_at)
VALUES
    (1,  1, 'Project Management Handbook', 'FILE', 'project-management.pdf', '11111111-1111-4111-8111-111111111111.pdf', 'application/pdf', 245760, NULL, '2026-12-15 11:00:00+00'),
    (2,  1, 'Agile Manifesto',             'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/agile-manifesto', '2026-12-15 11:01:00+00'),
    (3,  1, 'Sprint Review Template',      'FILE', 'sprint-review.pdf', '22222222-2222-4222-8222-222222222222.pdf', 'application/pdf', 384512, NULL, '2026-12-15 11:02:00+00'),
    (4,  2, 'Architecture Reading List',   'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/software-architecture', '2026-12-15 11:03:00+00'),
    (5,  2, 'API Design Notes',            'FILE', 'api-design.pdf', '33333333-3333-4333-8333-333333333333.pdf', 'application/pdf', 198656, NULL, '2026-12-15 11:04:00+00'),
    (6,  2, 'Service Boundaries Slides',   'FILE', 'service-boundaries.pdf', '44444444-4444-4444-8444-444444444444.pdf', 'application/pdf', 512000, NULL, '2026-12-15 11:05:00+00'),
    (7,  3, 'Secure Coding Guide',         'FILE', 'secure-coding.pdf', '55555555-5555-4555-8555-555555555555.pdf', 'application/pdf', 302080, NULL, '2026-12-15 11:06:00+00'),
    (8,  3, 'OWASP Top Ten Overview',      'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/owasp-overview', '2026-12-15 11:07:00+00'),
    (9,  3, 'Threat Modeling Worksheet',   'FILE', 'threat-modeling.pdf', '66666666-6666-4666-8666-666666666666.pdf', 'application/pdf', 720896, NULL, '2026-12-15 11:08:00+00'),
    (10, 4, 'Language Design Reference',   'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/language-design', '2026-12-15 11:09:00+00'),
    (11, 4, 'Compiler Pipeline Notes',     'FILE', 'compiler-pipeline.pdf', '77777777-7777-4777-8777-777777777777.pdf', 'application/pdf', 430080, NULL, '2026-12-15 11:10:00+00'),
    (12, 4, 'Code Review Rubric',          'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/code-review-rubric', '2026-12-15 11:11:00+00'),
    (13, 5, 'Numerical Methods Workbook',  'FILE', 'numerical-methods.pdf', '88888888-8888-4888-8888-888888888888.pdf', 'application/pdf', 615424, NULL, '2026-12-15 11:12:00+00'),
    (14, 5, 'Modeling Exercises',          'FILE', 'modeling-exercises.pdf', '99999999-9999-4999-8999-999999999999.pdf', 'application/pdf', 901120, NULL, '2026-12-15 11:13:00+00'),
    (15, 5, 'Formula Reference',           'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/formula-reference', '2026-12-15 11:14:00+00'),
    (16, 6, 'Quality Metrics Primer',       'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/quality-metrics', '2026-12-15 11:15:00+00'),
    (17, 6, 'Metrics Worksheet',           'FILE', 'metrics-worksheet.pdf', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf', 'application/pdf', 147456, NULL, '2026-12-15 11:16:00+00'),
    (18, 6, 'Quality Dashboard Example',   'LINK', NULL, NULL, NULL, NULL, 'https://example.org/kronos/quality-dashboard', '2026-12-15 11:17:00+00');

INSERT INTO lms_assignments (id, course_id, title, description, deadline, status, created_at) VALUES
    (1,  1, 'Sprint Planning Brief',    'Plan a synthetic product sprint.',       '2026-11-20 17:00:00+00', 'Graded',    '2026-10-20 09:00:00+00'),
    (2,  1, 'Requirements Workshop',    'Model requirements for a demo system.', '2026-11-28 17:00:00+00', 'Graded',    '2026-10-25 09:00:00+00'),
    (3,  1, 'Final Project Proposal',   'Submit the project proposal outline.',   '2026-12-28 17:00:00+00', 'Published', '2026-12-01 09:00:00+00'),
    (4,  2, 'API Design Exercise',      'Design a small service API.',            '2026-10-30 17:00:00+00', 'Graded',    '2026-10-05 09:00:00+00'),
    (5,  2, 'Testing Strategy',         'Write a layered testing strategy.',      '2026-11-15 17:00:00+00', 'Graded',    '2026-10-12 09:00:00+00'),
    (6,  2, 'Deployment Checklist',     'Prepare a deployment readiness list.',   '2026-12-01 17:00:00+00', 'Closed',    '2026-11-10 09:00:00+00'),
    (7,  3, 'Secure Coding Reflection','Reflect on secure coding practices.',     '2026-11-10 17:00:00+00', 'Graded',    '2026-10-10 09:00:00+00'),
    (8,  3, 'Database Lab',             'Complete a relational design lab.',      '2026-11-25 17:00:00+00', 'Graded',    '2026-10-18 09:00:00+00'),
    (9,  3, 'Team Demo Slides',         'Prepare slides for the team demo.',      '2027-01-15 17:00:00+00', 'Draft',     '2026-12-05 09:00:00+00'),
    (10, 4, 'Compiler Notes',           'Summarize a compiler pipeline.',         '2026-12-05 17:00:00+00', 'Closed',    '2026-11-12 09:00:00+00'),
    (11, 4, 'Code Review Report',       'Review a synthetic pull request.',       '2026-12-29 17:00:00+00', 'Published', '2026-12-04 09:00:00+00'),
    (12, 4, 'CENG303 Capstone',         'Draft the capstone implementation plan.','2027-01-20 17:00:00+00', 'Draft',     '2026-12-06 09:00:00+00'),
    (13, 5, 'Numerical Methods Quiz',   'Solve the numerical methods quiz.',      '2026-11-05 17:00:00+00', 'Graded',    '2026-10-08 09:00:00+00'),
    (14, 5, 'Modeling Worksheet',       'Complete the modeling worksheet.',       '2026-12-03 17:00:00+00', 'Closed',    '2026-11-15 09:00:00+00'),
    (15, 5, 'MATH201 Project',           'Propose a small applied model.',         '2027-01-25 17:00:00+00', 'Draft',     '2026-12-08 09:00:00+00'),
    (16, 6, 'Product Metrics Log',      'Record metrics for a sample release.',   '2026-12-30 17:00:00+00', 'Published', '2026-12-07 09:00:00+00'),
    (17, 6, 'SENG341 Reading Notes',    'Summarize the metrics primer.',          '2027-01-20 17:00:00+00', 'Draft',     '2026-12-08 09:00:00+00'),
    (18, 6, 'Agile Retrospective',      'Prepare a retrospective agenda.',        '2027-01-25 17:00:00+00', 'Draft',     '2026-12-09 09:00:00+00');

-- Submission metadata only. All stored_name values are synthetic UUID-based names.
INSERT INTO lms_submissions
    (id, assignment_id, student_id, original_name, stored_name, mime_type, size_bytes, submitted_at)
VALUES
    (1,  3,  6, 'final-proposal.pdf', '10000000-0000-4000-8000-000000000001.pdf', 'application/pdf', 230400, '2026-12-10 12:00:00+00'),
    (2,  3,  7, 'final-proposal.pdf', '10000000-0000-4000-8000-000000000002.pdf', 'application/pdf', 245760, '2026-12-11 12:00:00+00'),
    (3,  3,  8, 'final-proposal.pdf', '10000000-0000-4000-8000-000000000003.pdf', 'application/pdf', 512000, '2026-12-12 12:00:00+00'),
    (4,  11, 11, 'review-report.pdf', '10000000-0000-4000-8000-000000000004.pdf', 'application/pdf', 198656, '2026-12-11 13:00:00+00'),
    (5,  11, 12, 'review-report.pdf', '10000000-0000-4000-8000-000000000005.pdf', 'application/pdf', 204800, '2026-12-12 13:00:00+00'),
    (6,  11, 14, 'review-report.pdf', '10000000-0000-4000-8000-000000000006.pdf', 'application/pdf', 430080, '2026-12-13 13:00:00+00'),
    (7,  16, 5,  'metrics-log.pdf', '10000000-0000-4000-8000-000000000007.pdf', 'application/pdf', 179200, '2026-12-11 14:00:00+00'),
    (8,  16, 6,  'metrics-log.pdf', '10000000-0000-4000-8000-000000000008.pdf', 'application/pdf', 184320, '2026-12-12 14:00:00+00'),
    (9,  16, 7,  'metrics-log.pdf', '10000000-0000-4000-8000-000000000009.pdf', 'application/pdf', 307200, '2026-12-13 14:00:00+00'),
    (10, 1,  5,  'sprint-brief.pdf', '10000000-0000-4000-8000-000000000010.pdf', 'application/pdf', 221184, '2026-11-18 12:00:00+00'),
    (11, 1,  6,  'sprint-brief.pdf', '10000000-0000-4000-8000-000000000011.pdf', 'application/pdf', 225280, '2026-11-18 13:00:00+00'),
    (12, 1,  7,  'sprint-brief.pdf', '10000000-0000-4000-8000-000000000012.pdf', 'application/pdf', 409600, '2026-11-19 12:00:00+00'),
    (13, 1,  8,  'sprint-brief.pdf', '10000000-0000-4000-8000-000000000013.pdf', 'application/pdf', 225280, '2026-11-19 13:00:00+00'),
    (14, 2,  5,  'requirements.pdf', '10000000-0000-4000-8000-000000000014.pdf', 'application/pdf', 286720, '2026-11-26 12:00:00+00'),
    (15, 2,  6,  'requirements.pdf', '10000000-0000-4000-8000-000000000015.pdf', 'application/pdf', 290816, '2026-11-26 13:00:00+00'),
    (16, 2,  7,  'requirements.pdf', '10000000-0000-4000-8000-000000000016.pdf', 'application/pdf', 471040, '2026-11-27 12:00:00+00'),
    (17, 2,  8,  'requirements.pdf', '10000000-0000-4000-8000-000000000017.pdf', 'application/pdf', 294912, '2026-11-27 13:00:00+00'),
    (18, 4,  5,  'api-design.pdf', '10000000-0000-4000-8000-000000000018.pdf', 'application/pdf', 245760, '2026-10-28 12:00:00+00'),
    (19, 4,  6,  'api-design.pdf', '10000000-0000-4000-8000-000000000019.pdf', 'application/pdf', 249856, '2026-10-28 13:00:00+00'),
    (20, 4,  7,  'api-design.pdf', '10000000-0000-4000-8000-000000000020.pdf', 'application/pdf', 409600, '2026-10-29 12:00:00+00'),
    (21, 4,  8,  'api-design.pdf', '10000000-0000-4000-8000-000000000021.pdf', 'application/pdf', 253952, '2026-10-29 13:00:00+00'),
    (22, 4,  9,  'api-design.pdf', '10000000-0000-4000-8000-000000000022.pdf', 'application/pdf', 258048, '2026-10-29 14:00:00+00'),
    (23, 5,  5,  'testing-strategy.pdf', '10000000-0000-4000-8000-000000000023.pdf', 'application/pdf', 237568, '2026-11-13 12:00:00+00'),
    (24, 5,  6,  'testing-strategy.pdf', '10000000-0000-4000-8000-000000000024.pdf', 'application/pdf', 241664, '2026-11-13 13:00:00+00'),
    (25, 5,  7,  'testing-strategy.pdf', '10000000-0000-4000-8000-000000000025.pdf', 'application/pdf', 450560, '2026-11-14 12:00:00+00'),
    (26, 5,  8,  'testing-strategy.pdf', '10000000-0000-4000-8000-000000000026.pdf', 'application/pdf', 249856, '2026-11-14 13:00:00+00'),
    (27, 5,  9,  'testing-strategy.pdf', '10000000-0000-4000-8000-000000000027.pdf', 'application/pdf', 253952, '2026-11-14 14:00:00+00'),
    (28, 5, 10, 'testing-strategy.pdf', '10000000-0000-4000-8000-000000000028.pdf', 'application/pdf', 258048, '2026-11-14 15:00:00+00'),
    (29, 5, 13, 'testing-strategy.pdf', '10000000-0000-4000-8000-000000000029.pdf', 'application/pdf', 462848, '2026-11-14 16:00:00+00'),
    (30, 6,  5,  'deployment-checklist.pdf', '10000000-0000-4000-8000-000000000030.pdf', 'application/pdf', 184320, '2026-11-30 12:00:00+00'),
    (31, 6,  6,  'deployment-checklist.pdf', '10000000-0000-4000-8000-000000000031.pdf', 'application/pdf', 188416, '2026-11-30 13:00:00+00'),
    (32, 6,  9,  'deployment-checklist.pdf', '10000000-0000-4000-8000-000000000032.pdf', 'application/pdf', 389120, '2026-11-30 14:00:00+00'),
    (33, 7,  5,  'secure-reflection.pdf', '10000000-0000-4000-8000-000000000033.pdf', 'application/pdf', 204800, '2026-11-09 12:00:00+00'),
    (34, 7,  7,  'secure-reflection.pdf', '10000000-0000-4000-8000-000000000034.pdf', 'application/pdf', 208896, '2026-11-09 13:00:00+00'),
    (35, 7,  8,  'secure-reflection.pdf', '10000000-0000-4000-8000-000000000035.pdf', 'application/pdf', 397312, '2026-11-09 14:00:00+00'),
    (36, 7,  9,  'secure-reflection.pdf', '10000000-0000-4000-8000-000000000036.pdf', 'application/pdf', 212992, '2026-11-09 15:00:00+00'),
    (37, 7, 11, 'secure-reflection.pdf', '10000000-0000-4000-8000-000000000037.pdf', 'application/pdf', 217088, '2026-11-09 16:00:00+00'),
    (38, 8,  5,  'database-lab.pdf', '10000000-0000-4000-8000-000000000038.pdf', 'application/pdf', 307200, '2026-11-24 12:00:00+00'),
    (39, 8,  7,  'database-lab.pdf', '10000000-0000-4000-8000-000000000039.pdf', 'application/pdf', 311296, '2026-11-24 13:00:00+00'),
    (40, 8,  8,  'database-lab.pdf', '10000000-0000-4000-8000-000000000040.pdf', 'application/pdf', 491520, '2026-11-24 14:00:00+00'),
    (41, 8, 11, 'database-lab.pdf', '10000000-0000-4000-8000-000000000041.pdf', 'application/pdf', 315392, '2026-11-24 15:00:00+00'),
    (42, 8, 12, 'database-lab.pdf', '10000000-0000-4000-8000-000000000042.pdf', 'application/pdf', 319488, '2026-11-24 16:00:00+00'),
    (43, 8, 14, 'database-lab.pdf', '10000000-0000-4000-8000-000000000043.pdf', 'application/pdf', 503808, '2026-11-24 17:00:00+00'),
    (44, 10, 6,  'compiler-notes.pdf', '10000000-0000-4000-8000-000000000044.pdf', 'application/pdf', 225280, '2026-12-04 12:00:00+00'),
    (45, 10, 7,  'compiler-notes.pdf', '10000000-0000-4000-8000-000000000045.pdf', 'application/pdf', 229376, '2026-12-04 13:00:00+00'),
    (46, 10, 8,  'compiler-notes.pdf', '10000000-0000-4000-8000-000000000046.pdf', 'application/pdf', 409600, '2026-12-04 14:00:00+00'),
    (47, 10, 10, 'compiler-notes.pdf', '10000000-0000-4000-8000-000000000047.pdf', 'application/pdf', 233472, '2026-12-04 15:00:00+00'),
    (48, 13, 9,  'numerical-quiz.pdf', '10000000-0000-4000-8000-000000000048.pdf', 'application/pdf', 196608, '2026-11-04 12:00:00+00'),
    (49, 13, 10, 'numerical-quiz.pdf', '10000000-0000-4000-8000-000000000049.pdf', 'application/pdf', 200704, '2026-11-04 13:00:00+00'),
    (50, 13, 11, 'numerical-quiz.pdf', '10000000-0000-4000-8000-000000000050.pdf', 'application/pdf', 348160, '2026-11-04 14:00:00+00'),
    (51, 14, 9,  'modeling-worksheet.pdf', '10000000-0000-4000-8000-000000000051.pdf', 'application/pdf', 184320, '2026-12-02 12:00:00+00'),
    (52, 14, 10, 'modeling-worksheet.pdf', '10000000-0000-4000-8000-000000000052.pdf', 'application/pdf', 188416, '2026-12-02 13:00:00+00');

-- Every Graded assignment has one grade for every APPROVED student in its course.
-- Non-submitters receive zero; Closed assignments intentionally have only partial grading.
INSERT INTO lms_grades (id, assignment_id, student_id, score, graded_by, graded_at) VALUES
    (1,  1,  5,  86, 2, '2026-12-01 09:00:00+00'),
    (2,  1,  6,  91, 2, '2026-12-01 09:01:00+00'),
    (3,  1,  7,  78, 2, '2026-12-01 09:02:00+00'),
    (4,  1,  8,  88, 2, '2026-12-01 09:03:00+00'),
    (5,  1, 14,   0, 2, '2026-12-01 09:04:00+00'),
    (6,  1, 16,   0, 2, '2026-12-01 09:05:00+00'),
    (7,  2,  5,  90, 2, '2026-12-02 09:00:00+00'),
    (8,  2,  6,  84, 2, '2026-12-02 09:01:00+00'),
    (9,  2,  7,  81, 2, '2026-12-02 09:02:00+00'),
    (10, 2,  8,  92, 2, '2026-12-02 09:03:00+00'),
    (11, 2, 14,   0, 2, '2026-12-02 09:04:00+00'),
    (12, 2, 16,   0, 2, '2026-12-02 09:05:00+00'),
    (13, 4,  5,  82, 2, '2026-12-01 10:00:00+00'),
    (14, 4,  6,  76, 2, '2026-12-01 10:01:00+00'),
    (15, 4,  7,  91, 2, '2026-12-01 10:02:00+00'),
    (16, 4,  8,  88, 2, '2026-12-01 10:03:00+00'),
    (17, 4,  9,  79, 2, '2026-12-01 10:04:00+00'),
    (18, 4, 10,   0, 2, '2026-12-01 10:05:00+00'),
    (19, 4, 13,   0, 2, '2026-12-01 10:06:00+00'),
    (20, 4, 15,   0, 2, '2026-12-01 10:07:00+00'),
    (21, 5,  5,  85, 2, '2026-12-02 10:00:00+00'),
    (22, 5,  6,  80, 2, '2026-12-02 10:01:00+00'),
    (23, 5,  7,  95, 2, '2026-12-02 10:02:00+00'),
    (24, 5,  8,  87, 2, '2026-12-02 10:03:00+00'),
    (25, 5,  9,  74, 2, '2026-12-02 10:04:00+00'),
    (26, 5, 10,  90, 2, '2026-12-02 10:05:00+00'),
    (27, 5, 13,  83, 2, '2026-12-02 10:06:00+00'),
    (28, 5, 15,   0, 2, '2026-12-02 10:07:00+00'),
    (29, 7,  5,  93, 3, '2026-12-01 11:00:00+00'),
    (30, 7,  7,  89, 3, '2026-12-01 11:01:00+00'),
    (31, 7,  8,  91, 3, '2026-12-01 11:02:00+00'),
    (32, 7,  9,  77, 3, '2026-12-01 11:03:00+00'),
    (33, 7, 11,  88, 3, '2026-12-01 11:04:00+00'),
    (34, 7, 12,   0, 3, '2026-12-01 11:05:00+00'),
    (35, 7, 14,   0, 3, '2026-12-01 11:06:00+00'),
    (36, 8,  5,  88, 3, '2026-12-02 11:00:00+00'),
    (37, 8,  7,  92, 3, '2026-12-02 11:01:00+00'),
    (38, 8,  8,  90, 3, '2026-12-02 11:02:00+00'),
    (39, 8,  9,  81, 3, '2026-12-02 11:03:00+00'),
    (40, 8, 11,  86, 3, '2026-12-02 11:04:00+00'),
    (41, 8, 12,   0, 3, '2026-12-02 11:05:00+00'),
    (42, 8, 14,  79, 3, '2026-12-02 11:06:00+00'),
    (43, 13, 9,  84, 4, '2026-12-01 12:00:00+00'),
    (44, 13, 10, 90, 4, '2026-12-01 12:01:00+00'),
    (45, 13, 11, 87, 4, '2026-12-01 12:02:00+00'),
    (46, 13, 15,  0, 4, '2026-12-01 12:03:00+00'),
    (47, 6,  5,  72, 2, '2026-12-02 13:00:00+00'),
    (48, 6,  9,  80, 2, '2026-12-02 13:01:00+00'),
    (49, 10, 6,  75, 3, '2026-12-06 13:00:00+00'),
    (50, 10, 7,  82, 3, '2026-12-06 13:01:00+00'),
    (51, 14, 9,  78, 4, '2026-12-06 14:00:00+00');

-- Transcript values are derived from Graded assignments only, never hand-entered.
INSERT INTO obs_transcripts (id, enrollment_id, course_grade, source, updated_at)
SELECT
    ROW_NUMBER() OVER (ORDER BY e.id),
    e.id,
    ROUND(AVG(g.score)::numeric, 2),
    'LMS',
    '2026-12-15 15:00:00+00'
FROM obs_enrollments e
JOIN lms_assignments a
  ON a.course_id = e.course_id
 AND a.status = 'Graded'
JOIN lms_grades g
  ON g.assignment_id = a.id
 AND g.student_id = e.student_id
WHERE e.status = 'APPROVED'
GROUP BY e.id;

-- Publish notifications are present for every approved student and every non-Draft assignment.
INSERT INTO notifications (id, user_id, message, is_read, created_at)
SELECT
    ROW_NUMBER() OVER (ORDER BY e.student_id, a.id),
    e.student_id,
    c.code || ': "' || a.title || '" was published. Deadline: '
        || to_char(a.deadline AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    ((e.student_id + a.id) % 2 = 0),
    '2026-12-15 16:00:00+00'::timestamptz + (ROW_NUMBER() OVER (ORDER BY e.student_id, a.id) * INTERVAL '1 second')
FROM obs_enrollments e
JOIN obs_courses c ON c.id = e.course_id
JOIN lms_assignments a ON a.course_id = e.course_id
WHERE e.status = 'APPROVED'
  AND a.status <> 'Draft';

-- One transcript notification per transcript row, using the demo-spec wording.
INSERT INTO notifications (id, user_id, message, is_read, created_at)
SELECT
    (SELECT COALESCE(MAX(id), 0) FROM notifications) + ROW_NUMBER() OVER (ORDER BY t.id),
    e.student_id,
    'Your transcript for ' || c.code || ' has been updated.',
    (t.id % 2 = 0),
    '2026-12-15 17:00:00+00'::timestamptz + (ROW_NUMBER() OVER (ORDER BY t.id) * INTERVAL '1 second')
FROM obs_transcripts t
JOIN obs_enrollments e ON e.id = t.enrollment_id
JOIN obs_courses c ON c.id = e.course_id;

INSERT INTO notifications (id, user_id, message, is_read, created_at) VALUES
    ((SELECT MAX(id) + 1 FROM notifications), 5, 'Your enrollment request for CENG303 is ready for review.', FALSE, '2026-12-15 18:00:00+00'),
    ((SELECT MAX(id) + 2 FROM notifications), 6, 'Enrollment approved: SENG330.', TRUE, '2026-12-15 18:01:00+00');

SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users), TRUE);
SELECT setval(pg_get_serial_sequence('notifications', 'id'), (SELECT MAX(id) FROM notifications), TRUE);
SELECT setval(pg_get_serial_sequence('obs_courses', 'id'), (SELECT MAX(id) FROM obs_courses), TRUE);
SELECT setval(pg_get_serial_sequence('obs_course_schedules', 'id'), (SELECT MAX(id) FROM obs_course_schedules), TRUE);
SELECT setval(pg_get_serial_sequence('obs_enrollments', 'id'), (SELECT MAX(id) FROM obs_enrollments), TRUE);
SELECT setval(pg_get_serial_sequence('obs_transcripts', 'id'), (SELECT MAX(id) FROM obs_transcripts), TRUE);
SELECT setval(pg_get_serial_sequence('obs_terms', 'id'), (SELECT MAX(id) FROM obs_terms), TRUE);
SELECT setval(pg_get_serial_sequence('lms_course_materials', 'id'), (SELECT MAX(id) FROM lms_course_materials), TRUE);
SELECT setval(pg_get_serial_sequence('lms_assignments', 'id'), (SELECT MAX(id) FROM lms_assignments), TRUE);
SELECT setval(pg_get_serial_sequence('lms_submissions', 'id'), (SELECT MAX(id) FROM lms_submissions), TRUE);
SELECT setval(pg_get_serial_sequence('lms_grades', 'id'), (SELECT MAX(id) FROM lms_grades), TRUE);

COMMIT;
