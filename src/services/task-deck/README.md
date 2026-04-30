# Task Deck service

Backend for the **task-deck** frontend (Jira-like task management).

## Routes (under `/api`)

- **Projects**: `GET/POST /api/projects`, `GET/PATCH /api/projects/:id`
- **Tickets (issues)**: `GET/POST /api/tickets`, `GET/PATCH /api/tickets/:id`, `POST /api/tickets/:id/messages`

## Dependencies

- Uses shared **User** and **Company** (from shared/management). Organization members for assignee dropdown: `GET /api/companies/:id/members` (management).

## Models

- **Project**: name, key (unique per company), description, company, createdBy
- **Ticket**: title, description, category, priority, status, project, company, createdBy, assignedTo, messages
