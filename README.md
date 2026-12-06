# COMP3123 Assignment 2: Full Stack Employee Manager (MERN)

**Student ID:** 101572409
**Repository:** `101572409_comp3123_assignment2_reactjs`

A full stack app: a **React** frontend talks through **Axios** to the secure **Express + MongoDB** API from Assignment 1, which now also supports **search**, **profile picture upload** and **CORS**. The whole system runs with **Docker Compose**.

> MongoDB is reached **only by the backend**. The frontend never connects to the database: it only calls the REST API.

## Contents

- [Technologies](#technologies)
- [Project structure](#project-structure)
- [Run it with Docker Compose](#run-it-with-docker-compose)
- [Run it without Docker (development)](#run-it-without-docker-development)
- [Features](#features)
- [How it works (evaluation notes)](#how-it-works-evaluation-notes)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Backend API reference](backend/README.md)

## Technologies

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, `react-router-dom` 7, Axios, **TanStack Query** 5, custom CSS |
| Backend | Node.js 22, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Helmet, `express-rate-limit`, Winston, **Multer**, **cors** |
| Database | MongoDB 7, database **`comp3123_assignment2`** |
| Deployment | Docker Compose (3 containers: `mongo`, `backend`, `frontend`) |
| Tests | Backend: `node:test` + supertest (real MongoDB) and a Postman collection. Frontend: Vitest + React Testing Library |

## Project structure

```
101572409_comp3123_assignment2_reactjs/
├── docker-compose.yml        # mongo + backend + frontend
├── README.md                 # you are here
├── .gitignore
├── backend/                  # Express API (Assignment 1, updated)
│   ├── Dockerfile
│   ├── .env.example
│   ├── server.js / app.js
│   ├── config/  controllers/  middleware/  models/  routes/  services/  validators/  utils/
│   ├── uploads/              # profile pictures (Docker volume, git-ignored)
│   ├── logs/                 # app.log + error.log (git-ignored) + sample.log
│   ├── postman/              # Postman collection
│   ├── test/                 # API integration tests
│   └── README.md             # full API reference
└── frontend/                 # React app
    ├── Dockerfile            # build with Node, serve with nginx
    ├── nginx.conf
    ├── .env.example
    ├── test/
    └── src/
        ├── api/              # Axios client + one function per endpoint + error helpers
        ├── auth/             # token storage, AuthContext, ProtectedRoute
        ├── hooks/            # TanStack Query hooks (useEmployees.js)
        ├── components/       # Layout, FormField, ErrorBanner, EmployeeAvatar
        ├── pages/            # Login, Signup, EmployeeList (+search), EmployeeForm (add/edit), EmployeeDetails
        ├── utils/            # formatters
        └── styles/app.css
```

## Run it with Docker Compose

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
# 1. Backend settings (only needed once)
cp backend/.env.example backend/.env
#    then set JWT_SECRET to a long random value:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 2. Build and start everything
docker compose up --build
```

| Open | What |
|---|---|
| http://localhost:5173 | the React app |
| http://localhost:3000/health | API health check (should say `"database": "connected"`) |

Stop with `Ctrl+C` or `docker compose down`. Data (MongoDB and uploaded pictures) is kept in Docker volumes. `docker compose down -v` wipes it.

## Run it without Docker (development)

Needs Node 20+ and a MongoDB (local `mongod`, Atlas, or just `docker compose up mongo` with its port uncommented in `docker-compose.yml`).

```bash
# Terminal 1: API on http://localhost:3000
cd backend
cp .env.example .env      # set JWT_SECRET; MONGODB_URI=mongodb://127.0.0.1:27017 for a local mongod
npm install
npm run dev

# Terminal 2: React on http://localhost:5173 (hot reload)
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

## Features

- Sign up, log in (username **or** email), log out
- Protected pages: employee list, details, add, edit, delete (with a confirm step)
- **Search** by department and/or position (partial, case-insensitive), kept in the URL so it survives a refresh
- **Profile picture upload** with a preview, shown in the list and on the details page
- Client-side validation for quick feedback, plus the backend's validation messages shown next to each field
- Clear messages for 401 (session expired, back to login), 403, 404, 409, 429 (with "try again in N minutes") and "server unreachable"

## How it works (evaluation notes)

### How the frontend and backend communicate
The browser loads the React app from `localhost:5173`. Every data call goes through **one Axios instance** (`frontend/src/api/client.js`) with `baseURL = VITE_API_URL + /api/v1`. Functions in `api/employeeApi.js` wrap each endpoint, and **TanStack Query** hooks (`hooks/useEmployees.js`) call them, cache the results, show loading/error states and refetch after a create/update/delete (`invalidateQueries(['employees'])`). The backend answers JSON shaped `{ status, message, ... }`.

### How JWT authentication works and where the token is stored
1. `POST /api/v1/user/login` checks the password with bcrypt and returns a signed **JWT** (HS256, expires after `JWT_EXPIRES_IN`).
2. The frontend saves it in **`localStorage`** (`auth/tokenStorage.js`) so a page refresh keeps you logged in.
3. An Axios **request interceptor** adds `Authorization: Bearer <token>` to every call.
4. The backend's `authenticate` middleware verifies the signature and expiry on every protected request.
5. The frontend decodes the token's `exp` (without trusting it for security) to log out automatically at expiry.

Trade-off: `localStorage` is readable by JavaScript, so an XSS bug could steal the token. React escapes everything it renders and we never inject raw HTML, which keeps that risk low. An httpOnly cookie would hide the token from JS but would need CSRF protection on the API.

### How protected routes work
`auth/ProtectedRoute.jsx` wraps the employee pages in `App.jsx`. With no valid token it redirects to `/login` and remembers the page you wanted, then sends you back after login. This is **only UX**: the real protection is the backend returning 401 to any request without a valid JWT.

### How employee ownership is enforced on the server
Each employee has a `user` field set from the **verified JWT** (`req.user.id`), never from the request body (the validators reject a `user` field). Every query filters by owner: list and search include `{ user: req.user.id }`, and get/update/delete/upload load the employee first and return **404** if it doesn't exist or **403** if it belongs to someone else. The React app can't bypass this because it only ever sends the token.

### How search and picture upload work end to end
- **Search:** the list page puts the terms in the URL (`/employees?department=eng`). The query hook sees them and calls `GET /api/v1/emp/employees/search?department=eng`. The backend validates them, **escapes regex characters**, and runs a case-insensitive match that always includes the owner filter.
- **Upload:** the form builds a `FormData` with the file in `profile_picture` and Axios sends it as `multipart/form-data` to `POST /api/v1/emp/employees/:eid/picture`, after the employee JSON is saved. The backend checks the JWT and ownership **before** accepting the file, then **Multer** saves it under a **random name**, checks type, size and the real file signature, stores the file name on the employee, and returns `profile_picture_url` (`/uploads/<name>`). The frontend shows `VITE_API_URL + profile_picture_url` in an `<img>`.

### Why CORS is needed and how it's configured
`localhost:5173` and `localhost:3000` are different origins, so the browser refuses to let the React app read API responses unless the API allows it. `app.js` uses the `cors` package with an **allow-list** (`CORS_ORIGINS`, default `http://localhost:5173`), only our methods and headers (`Content-Type`, `Authorization`), and exposes `Retry-After` so the UI can read it. It runs before the rate limiter so even 429 errors are readable. CORS is a browser rule, not security for the data: the JWT is.

### How Docker Compose connects the services
Three services on Compose's private network: `mongo` (no port published, only the backend can reach it at `mongodb://mongo:27017`), `backend` (port 3000, waits until mongo's healthcheck passes) and `frontend` (nginx on port 5173 serving the built React files). The **browser** calls the API at `localhost:3000`, which is why `VITE_API_URL` is `localhost`, not `backend`. Named volumes keep the database and uploads; `backend/logs` is mounted so log files appear on your machine.

### How errors, 401s and rate limits are handled in the UI
`api/errors.js` turns any Axios error into one message: the backend's `message`, a "try again in N minutes" hint for **429** (from `Retry-After`), or "cannot reach the server" when there's no response (server down or CORS refused). Validation errors (`errors: [{ field, message }]`) appear under the matching input. A **401** on a protected call triggers the Axios **response interceptor**: it clears the token and `AuthContext` sends you to the login page with the reason. TanStack Query doesn't retry 4xx errors, so a 429 isn't made worse.

### Security still in force from Assignment 1
JWT auth, bcrypt hashing, per-user ownership, express-validator on every input, Helmet headers, rate limits (login, signup, all `/api`), Winston logs in `backend/logs`, `/health`, and a central error handler that never leaks stack traces.

## Testing

```bash
# Backend integration tests (needs MongoDB on 127.0.0.1:27017; uses the separate comp3123_assignment2_test DB)
cd backend && npm test          # 11 tests: search, upload, CORS, ownership

# Frontend unit/component tests
cd frontend && npm test         # 12 tests: token handling, error messages, protected route, 401 logout, search

# Postman: import backend/postman/COMP3123_Assignment2.postman_collection.json and Run collection
#   60 requests / 117 assertions (see backend/README.md)
```

## Screenshots

Taken from the Docker Compose stack running on `localhost:5173` / `localhost:3000`.

**Sign up (client-side validation mirrors the backend rules)**

![Sign up (client-side validation mirrors the backend rules)](screenshots/01-signup.png)

**Log in with username or email**

![Log in with username or email](screenshots/02-login.png)

**Protected employee list, empty state**

![Protected employee list, empty state](screenshots/03-empty-list.png)

**Add employee with a profile picture preview**

![Add employee with a profile picture preview](screenshots/04-add-employee-with-picture.png)

**Details page: picture served from the backend /uploads**

![Details page: picture served from the backend /uploads](screenshots/05-employee-details.png)

**List with pictures (one employee without a picture shows initials)**

![List with pictures (one employee without a picture shows initials)](screenshots/06-employee-list.png)

**Edit: change position and add a picture**

![Edit: change position and add a picture](screenshots/07-edit-employee.png)

**After saving the edit**

![After saving the edit](screenshots/08-after-edit.png)

**Search by department: "engin" finds Engineering (partial, case-insensitive)**

![Search by department: "engin" finds Engineering (partial, case-insensitive)](screenshots/09-search-department.png)

**Search by position: "designer"**

![Search by position: "designer"](screenshots/10-search-position.png)

**Client-side validation errors under each field**

![Client-side validation errors under each field](screenshots/11-validation-errors.png)

**Server 409: duplicate employee email**

![Server 409: duplicate employee email](screenshots/12-duplicate-email-409.png)

**Delete with a confirm step**

![Delete with a confirm step](screenshots/13-delete-confirm.png)

**After delete**

![After delete](screenshots/14-after-delete.png)

**Ownership: opening another user's employee gives the server's 403**

![Ownership: opening another user's employee gives the server's 403](screenshots/15-other-users-employee-403.png)

**Tampered token: API answers 401, the UI logs out and shows why**

![Tampered token: API answers 401, the UI logs out and shows why](screenshots/16-invalid-token-401.png)

**Not logged in: protected page redirects to login**

![Not logged in: protected page redirects to login](screenshots/17-protected-route-redirect.png)

**Rate limit: too many failed logins gives 429 with the wait time**

![Rate limit: too many failed logins gives 429 with the wait time](screenshots/18-rate-limit-429.png)

**Docker Compose: `docker compose up` creating the network and the mongo, backend and frontend containers**

![docker compose up](screenshots/19-docker-compose-up.png)

**MongoDB data: the `comp3123_assignment2` database inside the mongo container (passwords stored as bcrypt hashes, each employee linked to its owner by `user`)**

![MongoDB data](screenshots/20-mongodb-data.png)

### Postman API tests

**Postman: GET /health (200, database connected)**

![Postman: GET /health (200, database connected)](screenshots/21-postman-health.png)

**Postman: signup (201)**

![Postman: signup (201)](screenshots/22-postman-signup.png)

**Postman: login returns the JWT (200)**

![Postman: login returns the JWT (200)](screenshots/23-postman-login.png)

**Postman: create employee (201), owner set from the token**

![Postman: create employee (201), owner set from the token](screenshots/24-postman-create-employee.png)

**Postman: list my employees (200)**

![Postman: list my employees (200)](screenshots/25-postman-get-all-employees.png)

**Postman: update employee (200)**

![Postman: update employee (200)](screenshots/26-postman-update-employee.png)

**Postman: User A reading User B's employee is refused (403)**

![Postman: User A reading User B's employee is refused (403)](screenshots/27-postman-ownership-403.png)

**Postman: search by department, partial and case-insensitive (200)**

![Postman: search by department, partial and case-insensitive (200)](screenshots/28-postman-search.png)

**Postman: profile picture upload with multipart/form-data (200)**

![Postman: profile picture upload with multipart/form-data (200)](screenshots/29-postman-upload-picture.png)

**Postman: delete employee (204)**

![Postman: delete employee (204)](screenshots/30-postman-delete-employee.png)

**Postman Collection Runner: 117/117 tests passing**

![Postman Collection Runner: 117/117 tests passing](screenshots/31-postman-run-all-passing.png)
