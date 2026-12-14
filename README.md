\# KRONOS

\### Integrated OBS and LMS Web Application



KRONOS is a web-based application that integrates a Student Information System (OBS) and a Learning Management System (LMS) into a single platform.



The project aims to provide students, professors, and administrators with a unified environment for academic processes, course management, learning materials, assignments, submissions, grading, and transcript tracking.



\## Project Objectives



\- Integrate OBS and LMS functionalities in one application.

\- Provide role-based access for students, professors, and administrators.

\- Manage courses, schedules, and student enrollments.

\- Allow professors to share learning materials and manage assignments.

\- Support assignment submissions and grading.

\- Synchronize published LMS grades with OBS transcripts.



\## Technology Stack



| Layer | Technology |

|---|---|

| Backend | Node.js, Express.js |

| Frontend | React |

| Database | PostgreSQL |

| API | REST API |

| Version Control | Git, GitHub |



\## System Architecture



KRONOS follows a modular monolith architecture with separate OBS and LMS modules.



```text

KRONOS

├── backend/

│   └── Node.js + Express

├── frontend/

│   └── React

└── docs/

&#x20;   ├── database-design.md

&#x20;   └── api-contract.md

```



\## User Roles



\- \*\*STUDENT:\*\* Course enrollment, learning materials, assignment submissions, and transcript viewing.

\- \*\*PROFESSOR:\*\* Course materials, assignment management, and grading.

\- \*\*ADMIN:\*\* User and course administration and enrollment management.



\## Core Features



\- Authentication and role-based authorization

\- Course and schedule management

\- Student enrollment management

\- Learning material management

\- Assignment creation and submission

\- Grade management and publication

\- OBS transcript integration

\- Notifications



\## Database



The application uses PostgreSQL with a single database and a single `public` schema.



Database tables are organized by module:

\- Core: users, notifications

\- OBS: courses, schedules, enrollments, transcripts

\- LMS: course materials, assignments, submissions, grades



See `docs/database-design.md` for the database design.



\## Project Documentation



\- Database Design: `docs/database-design.md`

\- API Contract: `docs/api-contract.md` (in progress)



\## Development Team



\*\*Team:\*\* Falcons  

\*\*Course:\*\* SENG 330 – Software Project Management



| Team Member | Role |

|---|---|

| Arda Fidancı | Product Owner |

| Merve Terzioğlu | Customer Representative |

| Emire Güngör | Scrum Master |

| Hatice Nisa Güngör | Developer 1 – Backend |

| Senanur Helvacı | Developer 2 – Frontend |



\## Project Status



The project is under active development as part of the SENG 330 course.



\## Scope



The MVP focuses on the core academic workflow, including authentication, course enrollment, learning materials, assignment submissions, grading, and transcript integration.



External identity providers, MFA, mobile applications, and third-party university integrations are outside the current MVP scope.

