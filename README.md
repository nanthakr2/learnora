# Study Material Sharing Portal

A full-stack student study-material portal with JWT authentication, role-based admin moderation, Multer uploads and SQLite storage.

## Structure

- `frontend/`: React/Vite responsive interface
- `backend/`: Express REST API, SQLite, authentication and private uploads
- `backend/uploads/`: private uploaded files (never exposed as static files)
- `backend/database/db.js`: creates and initializes all tables

## Prerequisites

- Node.js 18+
- npm

Windows PowerShell may block `npm.ps1`. Use `npm.cmd` as shown below.

## Run locally

Easy Windows launch:

- Double-click `start-study-portal.bat` in File Explorer.
- This starts both servers and opens `http://127.0.0.1:5173/`.
- Use `stop-study-portal.bat` to stop them.
- A `Study Portal` shortcut is created on the Desktop. A Startup shortcut may start the portal automatically when Windows signs in.

From the project root, start frontend and backend together:

```powershell
npm.cmd install
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Student and admin login use the same hostname and frontend proxy.

```powershell
cd Study-Material-Portal\backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd start
```

In a second terminal:

```powershell
cd Study-Material-Portal\frontend
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173`.

Set strong values for `JWT_SECRET` and `ADMIN_SETUP_KEY` in `backend/.env`. Create the initial admin by opening `http://localhost:5173/admin/setup`, entering the configured setup key, and submitting the setup form. Setup is disabled after the first admin exists.

## Database

SQLite creates `backend/database/portal.sqlite` and required tables automatically on API startup. Foreign keys are enabled.

## Main API groups

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/admin/login`
- Student: `/api/student/*`
- Approved library/download: `/api/materials*`
- Admin: `/api/admin/*`

All protected routes require `Authorization: Bearer <JWT>`. Admin routes enforce the `admin` role in backend middleware.

## Security notes

- Passwords use bcrypt.
- JWT secrets and admin setup keys come from environment variables.
- Upload MIME names/extensions are allowlisted and files are size-limited (15 MB).
- Uploaded files are stored outside public/static routes.
- Downloads are authenticated and only approved materials are downloadable.
- SQLite parameterized queries prevent SQL injection.
- CORS is restricted to `CLIENT_ORIGIN`.

## AI/RAG architecture (future)

The Study Assistant uses approved PDFs only. PDFs are extracted and chunked in SQLite, the relevant chunks are retrieved for the selected material, and grounded answers are sent to an LLM.

Default provider: Ollama

```powershell
ollama pull llama3.2
ollama serve
```

Set `AI_PROVIDER=ollama`, `OLLAMA_URL=http://localhost:11434`, and `OLLAMA_MODEL=llama3.2` in `backend/.env`.

Optional Hugging Face provider:

```text
AI_PROVIDER=huggingface
HF_MODEL=<inference-model-id>
HF_TOKEN=<hugging-face-token>
HF_API_URL=https://router.huggingface.co/hf-inference/models
```

The student assistant is at `/student/assistant`. The backend exposes approved-material AI endpoints under `/api/student/ai/*`.
