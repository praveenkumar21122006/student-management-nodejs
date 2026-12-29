# Student Management REST API

A full Student Management application with a web UI and REST API, built with **Node.js**, **Express.js**, and **MySQL** (also works with MariaDB). Includes a browser interface for CRUD operations, database setup scripts, input validation, centralized error handling, and a Postman collection with automated assertions.

## Features

- Register, retrieve (all / by ID / search with pagination), update, and delete students
- Dedicated `/api/health` endpoint that verifies live MySQL connectivity
- Parameterized SQL queries (protection against SQL injection)
- Validation with clear field-level error messages and proper HTTP status codes (200, 201, 400, 404, 409, 503)
- Unique email enforcement and automatic `created_at` / `updated_at` timestamps
- Postman collection + Newman command for repeatable API testing

## Project Structure

```
.
├── package.json
├── .env.example                 # Configuration template
├── sql/schema.sql               # Database & students table definition
├── scripts/setup-db.js          # Creates DB, table, and app user (npm run db:setup)
├── public/                      # Web UI (HTML/CSS/vanilla JS, no build step)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── server.js                # Entry point; verifies DB before listening
│   ├── app.js                   # Express app + static file serving
│   ├── config/db.js             # mysql2 connection pool & connectivity check
│   ├── routes/studentRoutes.js  # Route definitions
│   ├── controllers/studentController.js
│   ├── middleware/errorHandler.js
│   └── utils/{errors,validation}.js
└── postman/
    ├── Student-Management-API.postman_collection.json
    └── Local.postman_environment.json
```

## Setup

Requirements: Node.js >= 18 and a running MySQL 8+ / MariaDB 10.11+ server.

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your MySQL credentials. `DB_ADMIN_USER` / `DB_ADMIN_PASSWORD` are only used by the one-time setup script; the API itself uses the least-privilege `DB_USER` / `DB_PASSWORD`.

3. **Create database, table, and app user**
   ```bash
   npm run db:setup
   ```
   This executes `sql/schema.sql` (creating `student_management` and the `students` table) and creates `student_app` with `SELECT, INSERT, UPDATE, DELETE` privileges.

   Alternatively, import `sql/schema.sql` directly with the `mysql` CLI:
   ```bash
   mysql -u root -p < sql/schema.sql
   ```

4. **Start the server**
   ```bash
   npm start          # or npm run dev for auto-reload
   ```
   On startup the server pings MySQL and confirms the `students` table exists before accepting requests.

5. **Open the web UI**
   Visit **http://localhost:3000** in your browser. The page shows live MySQL connectivity, a searchable student table, and forms to add, edit, and delete students via the API below.

## API Reference

Base URL: `http://localhost:3000/api`

| Method | Endpoint | Description | Success |
| ------ | -------- | ----------- | ------- |
| GET | `/api/health` | Verify API and MySQL connectivity | 200 |
| POST | `/api/students` (or `/api/students/register`) | Register a new student | 201 |
| GET | `/api/students` | Retrieve all students (`?search=&limit=&offset=`) | 200 |
| GET | `/api/students/:id` | Retrieve a single student | 200 |
| PUT | `/api/students/:id` (or `PATCH`) | Update one or more fields | 200 |
| DELETE | `/api/students/:id` | Delete a student | 200 |

### Student fields

| Field | Type | Rules |
| ----- | ---- | ----- |
| `name` | string | Required on create, 1–100 chars |
| `email` | string | Required on create, valid format, unique, max 150 chars |
| `age` | integer | Optional, 1–120 (nullable) |
| `course` | string | Optional, max 100 chars (nullable) |

### Examples

**Register** — `POST /api/students`
```json
{
  "name": "Alice Johnson",
  "email": "alice@example.com",
  "age": 21,
  "course": "Computer Science"
}
```
```json
{
  "success": true,
  "message": "Student registered successfully",
  "data": {
    "id": 1,
    "name": "Alice Johnson",
    "email": "alice@example.com",
    "age": 21,
    "course": "Computer Science",
    "created_at": "2026-12-29T05:00:00.000Z",
    "updated_at": "2026-12-29T05:00:00.000Z"
  }
}
```

**Retrieve all** — `GET /api/students?search=alice&limit=10&offset=0`
```json
{
  "success": true,
  "count": 1,
  "total": 1,
  "limit": 10,
  "offset": 0,
  "data": [ { "id": 1, "name": "Alice Johnson", "...": "..." } ]
}
```

**Update** — `PUT /api/students/1`
```json
{ "name": "Alice Smith", "course": "Data Engineering" }
```

**Delete** — `DELETE /api/students/1`
```json
{ "success": true, "message": "Student deleted successfully", "deletedId": 1 }
```

**Error responses** use a consistent shape:
```json
{ "success": false, "message": "Validation failed", "details": { "email": "..." } }
```

## Testing with Postman

1. Open Postman → **Import** → select both files in `postman/`:
   - `Student-Management-API.postman_collection.json`
   - `Local.postman_environment.json`
2. Select the **Student Management - Local** environment (default `baseUrl` = `http://localhost:3000/api`).
3. Run the **Student Management API** collection using the Collection Runner. The collection creates a student with a unique email, captures its `id`, tests retrieval, update, duplicate-email conflict (409), validation errors (400), not-found (404), and deletion, then verifies deletion.

Run the same Postman collection headlessly via Newman:
```bash
npm run test:api
```

## Deploy to Vercel

`vercel.json` serves `public/` as static assets and runs `src/server.js` as a serverless Express function for `/api/*`.

1. Import the GitHub repository into Vercel (or run `vercel --prod`), or use the direct deployment created for this repo.
2. Add these **Production / Preview / Development** environment variables for a hosted MySQL-compatible database:
   - `DB_HOST`, `DB_PORT` (default `3306`), `DB_NAME`, `DB_USER`, `DB_PASSWORD`
   - For TLS-required hosts such as TiDB Cloud Starter: `DB_SSL=true` and `DB_PORT=4000`
   - Optional: `NODE_ENV=production`
3. Create the schema once against your hosted DB (`mysql -h "$DB_HOST" -u "$DB_USER" -p < sql/schema.sql` or run `npm run db:setup` with admin credentials).
4. Without DB env vars, the web UI loads and `/api/health` reports `503 Database unavailable` until credentials are configured.

## Verification Results

Verified against a local MariaDB 10.11.14 server on `127.0.0.1:3306` using database `student_management` and app user `student_app`:

- `npm run db:setup` created the database, `students` table, and application user successfully
- Web UI at `http://localhost:3000` serves `index.html`, `styles.css`, `app.js` (200 OK) with live DB status, searchable table, and add/edit/delete forms
- `/api/health` reported `database: "connected"` with server version
- Postman collection via Newman: **10 requests, 18 assertions, 0 failures**
- Alias endpoints (`POST /api/students/register`, `PATCH /api/students/:id`) and `?search=` filtering verified manually
