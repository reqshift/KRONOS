# KRONOS

### Integrated OBS and LMS Web Application

KRONOS is a web-based application that integrates a Student Information System (OBS) and a Learning Management System (LMS) into a single platform.

The project aims to provide students, professors, and administrators with a unified environment for academic processes, course management, learning materials, assignments, submissions, grading, and transcript tracking.

## Project Objectives

- Integrate OBS and LMS functionalities in one application.
- Provide role-based access for students, professors, and administrators.
- Manage courses, schedules, and student enrollments.
- Allow professors to share learning materials and manage assignments.
- Support assignment submissions and grading.
- Synchronize published LMS grades with OBS transcripts.

## Technology Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express.js |
| Frontend | React (Vite) |
| Database | PostgreSQL |
| API | REST API |
| Version Control | Git, GitHub |

## System Architecture

KRONOS follows a modular monolith architecture with separate OBS and LMS modules.

```text
KRONOS
├── backend/
│   └── Node.js + Express
├── frontend/
│   └── React
└── docs/
    ├── database-design.md
    ├── api-contract.md
    └── CHANGES-v1.3.md
```

## User Roles

- **STUDENT:** Course enrollment, learning materials, assignment submissions, and transcript viewing.
- **PROFESSOR:** Course materials, assignment management, and grading.
- **ADMIN:** Course administration, enrollment management, and closing the term.

## Core Features

- Authentication and role-based authorization
- Course and schedule management
- Student enrollment management with schedule-conflict check
- Learning material management (PDF or link)
- Assignment creation and submission (PDF)
- Grade management and publication
- OBS transcript integration (transcript scenario and official transcript)
- In-app notifications

## Database

The application uses PostgreSQL with a single database and a single `public` schema.

Database tables are organized by module:

- Core: users, notifications
- OBS: courses, schedules, enrollments, transcripts (scenario), terms, final transcripts
- LMS: course materials, assignments, submissions, grades

See [`docs/database-design.md`](docs/database-design.md) for the database design.

## Getting Started

Requirements: Node.js 22 and PostgreSQL (16 or newer; the target is 18).

```sh
# backend
cd backend
cp .env.example .env        # set DATABASE_URL and JWT_SECRET
npm install
npm run db:reset            # creates the tables and loads the synthetic seed data
npm run dev                 # API on http://127.0.0.1:3000/api

# frontend (second terminal)
cd frontend
npm install
npm run dev                 # http://127.0.0.1:5173
```

The seed data is synthetic. All seed accounts use the password `Kronos2026!` (local development only).

## Project Documentation

- Database Design: [`docs/database-design.md`](docs/database-design.md)
- API Contract: [`docs/api-contract.md`](docs/api-contract.md)
- Contract change log: [`docs/CHANGES-v1.3.md`](docs/CHANGES-v1.3.md)

## Development Team

**Team:** Falcons
**Course:** SENG 330 – Software Project Management

| Team Member | Role |
|---|---|
| Arda Fidancı | Product Owner |
| Merve Terzioğlu | Customer Representative |
| Emire Güngör | Scrum Master |
| Hatice Nisa Güngör | Developer 1 – Backend |
| Senanur Helvacı | Developer 2 – Frontend |

## Project Status

The project is under active development as part of the SENG 330 course (Sprint 1: 15–20 December 2026).

## Scope

The MVP focuses on the core academic workflow, including authentication, course enrollment, learning materials, assignment submissions, grading, and transcript integration.

External identity providers, MFA, mobile applications, and third-party university integrations are outside the current MVP scope. Login uses a mock identity provider for the demo. E-mail notifications and course sections are planned for Sprint 2.
