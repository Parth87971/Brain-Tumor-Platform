
  # NeuroVision – AI-Powered Brain Tumor Platform

  NeuroVision is a full‑stack web application that helps doctors and patients manage brain MRI scans and run AI‑powered tumor detection.

  The frontend is a modern React + Vite dashboard, and the backend is a Flask API that loads an EfficientNet‑based brain‑tumor model.

  ---

  ## Features

  - Doctor and patient roles with email/password authentication
  - Doctor dashboard for managing patients and uploading MRI scans
  - AI‑powered tumor detection using a TensorFlow EfficientNet B4 model (with a development fallback when TF is unavailable)
  - Scan history views with confidence scores and timestamps
  - Basic health‑check endpoint and CORS‑enabled API for local development

  ---

  ## Tech Stack

  ### Frontend

  - React 18 with TypeScript
  - Vite
  - Tailwind CSS and custom theme files
  - shadcn‑style UI components (Radix UI primitives, Sonner toasts, Lucide icons)
  - React Router for routing and protected routes

  ### Backend

  - Python 3 / Flask
  - SQLite via SQLAlchemy (manual session management)
  - TensorFlow / Keras EfficientNet B4 model
  - Flask‑CORS

  Model file used in this repo:

  - `backend/models/best_efficientnet_b4_br35h.h5`

  ---

  ## Project Structure (high level)

  - `src/` – React frontend
    - `main.tsx` – Vite entry point
    - `app/App.tsx` – Router and providers
    - `app/context/AppContext.tsx` – Global user/patient/scan state
    - `app/pages/` – Pages (login, register, dashboards, history, upload)
    - `app/components/` – Reusable UI (sidebar, file upload, etc.)
    - `styles/` – Tailwind and theme styles
  - `backend/` – Flask API
    - `app.py` – Flask app and blueprint registration
    - `config.py` – Configuration (currently not wired into app.py)
    - `routes/` – API blueprints
      - `auth_routes.py` – Register/login
      - `detect_routes.py` – MRI upload and tumor detection
      - `history_routes.py` – Scan history
      - `patient_routes.py` – Patient CRUD for doctors
      - `health_routes.py` – Health check
    - `database/db.py` – SQLAlchemy models and helper functions
    - `services/model_service.py` – TensorFlow model loading and inference
    - `uploads/` – Folder where MRI files are stored

  For additional UX and product context, see `guidelines/Guidelines.md`.

  ---

  ## Getting Started

  ### Prerequisites

  - Node.js (18+ recommended)
  - npm (comes with Node)
  - Python 3.10+ (for Flask backend and TensorFlow model)
  - Git (optional, for cloning)

  ### 1. Clone the repository

  ```bash
  git clone <your-repo-url>
  cd AI-Powered Brain Tumor Platform vud
  ```

  > Replace `<your-repo-url>` with the actual Git URL if you publish this repo.

  ### 2. Backend setup (Flask + SQLite)

  From the project root:

  ```bash
  cd backend

  # (recommended) create and activate a virtual environment on Windows
  python -m venv .venv
  .venv\Scripts\activate

  # install Python dependencies
  pip install -r requirements.txt
  ```

  Environment (optional but recommended):

  - `SECRET_KEY` – Flask secret key used in `config.py` (the app currently uses a default development key when this is not set).

  Start the backend API:

  ```bash
  python app.py
  ```

  This runs Flask on `http://localhost:5000` with CORS enabled for the Vite dev server.

  ### 3. Frontend setup (React + Vite)

  From the project root in another terminal:

  ```bash
  npm install
  npm run dev
  ```

  By default, Vite serves the app at `http://localhost:5173`.

  ---

  ## Application Overview

  ### Authentication

  Backend: `backend/routes/auth_routes.py`

  - `POST /auth/register`
    - Request JSON: `{ "name"?, "email", "password", "role" }`
    - Response: created user (id, name, email, role)
  - `POST /auth/login`
    - Request JSON: `{ "email", "password" }`
    - Response: user (id, name, email, role) on success

  Frontend: `src/app/pages/LoginPage.tsx`, `src/app/pages/RegisterPage.tsx`, `src/app/context/AppContext.tsx`

  - Stores the authenticated user in context and `localStorage`.
  - Uses protected routes in `App.tsx` to gate doctor vs patient dashboards.

  ### Doctor workflow

  - Login as a Doctor.
  - The frontend loads patients via `GET /api/patients?doctor_id=<doctorId>`.
  - From the Doctor dashboard you can:
    - View and manage patients.
    - Navigate to Upload Scan and History pages.

  #### Uploading and analyzing an MRI scan

  Backend: `backend/routes/detect_routes.py`, `backend/services/model_service.py`, `backend/database/db.py`

  - `POST /api/detect`
    - Request: `multipart/form-data` with keys:
      - `file` – MRI image file
      - `user_id` – id of the logged‑in user (doctor)
      - `patient_id` – id of the patient
    - Behavior:
      - Saves the uploaded file under `backend/uploads/`.
      - Calls `detect_tumor()` from `model_service.py`.
      - Persists a new `Scan` record via `save_scan()` (see **Known Issues** below for current schema mismatch).
      - Returns JSON: `{ "tumor_detected": boolean, "confidence": number }`.

  Frontend: `src/app/pages/UploadScanPage.tsx`

  - Loads the doctor’s patients.
  - Lets the doctor choose a patient and upload an MRI.
  - Shows a progress bar and final AI result (tumor detected + confidence).

  #### Viewing scan history

  Backend: `backend/routes/history_routes.py`

  - `GET /api/history`
    - Expected query params: `user_id`, `role` (`doctor` or `patient`).
    - For doctors: aggregates scans across their patients.
    - Returns a list of scans with id, image path, tumor flag, confidence, timestamp, and patient id.

  Frontend: `src/app/pages/HistoryPage.tsx`

  - Fetches scans for the current user.
  - Displays confidence, timestamp and image path.

  ### Patient workflow

  - Patients can log in and see a patient‑specific dashboard (`PatientDashboard.tsx`).
  - The current implementation mainly focuses on the doctor’s workflow; the patient side can be extended.

  ### Health check

  Backend: `backend/routes/health_routes.py`

  - `GET /health` → `{ "status": "ok" }`

  ---

  ## Known Issues and Faults to Fix

  This section documents concrete issues observed directly from the current codebase, along with suggested fixes.

  ### Backend

  - **Scan model vs helper mismatch**
    - `database/db.py` defines `Scan` without a `user_id` column, but `get_user_scans(user_id)` filters by `Scan.user_id`.
    - `save_scan()` signature is `(patient_id, image_path, tumor_detected, confidence)`, but `detect_routes.py` calls it with `user_id` and `patient_id`.
    - **Impact:** History queries by user cannot work correctly; data is saved with wrong argument ordering.
    - **Improvement:** Align the schema and helpers:
      - Add a `user_id` column to `Scan` *or* remove `get_user_scans` and always derive via doctor/patient relations.
      - Fix `save_scan()` signature and its call site so parameters line up.

  - **History API parameter mismatch and role casing**
    - `history_routes.py` expects both `user_id` **and** `role` query params and compares `role == 'doctor'`.
    - The frontend History page currently calls `/api/history?user_id=<id>` only (no `role`), and the app uses `role` values `'Doctor'` / `'Patient'` (capitalized).
    - **Improvement:**
      - Either make `role` optional (derive from `user_id`) or update the frontend to send a normalized `role` value.
      - Normalize role values across backend and frontend (`Doctor` vs `doctor`).

  - **Config not wired into Flask app**
    - `backend/config.py` defines `Config` with `SECRET_KEY` and SQLAlchemy settings, but `app.py` does not use it.
    - **Improvement:** In `app.py`, load config via `app.config.from_object(Config)` or remove unused config to avoid confusion.

  - **Database session usage and error handling**
    - Most helpers in `database/db.py` open a session, run a query, and close it without `try/finally`.
    - **Improvement:** Use context managers / `try/finally` blocks to ensure sessions are always closed on exceptions.

  - **Uploads folder existence and file validation**
    - `detect_routes.py` assumes the uploads folder exists and does not validate file type.
    - **Improvement:** Ensure the uploads directory is created on startup and restrict accepted file types/extensions.

  - **Development settings used in production**
    - `app.py` starts Flask with `debug=True` and binds to `0.0.0.0` by default.
    - **Improvement:** Move host/port/debug flags to environment variables or a proper WSGI/ASGI server for production.

  ### Frontend

  - **HistoryPage imports missing**
    - `src/app/pages/HistoryPage.tsx` uses `React`, `useApp`, `DoctorSidebar`, `Input`, `Select`, `Progress`, `Calendar`, `Search`, `Card` components, and `format` from `date-fns` but does not import them.
    - **Impact:** The app will not compile.
    - **Improvement:** Add the required imports at the top of the file, following patterns from other pages.

  - **History API usage inconsistent with backend**
    - The History page calls `/api/history?user_id=${user.id}` without `role` (see backend issue above).
    - **Improvement:** Include `role` in the query string and ensure the value matches what the backend expects (or relax the backend requirement).

  - **Type alignment between frontend and backend models**
    - `AppContext.Scan` includes `patientName`, `tumorType`, etc., which are not returned by the backend.
    - **Improvement:** Either extend the backend to return these fields or simplify the frontend types to match the actual API responses.

  ### Security & Architecture

  - **No session/token‑based authentication**
    - The backend returns plain user objects, and the frontend stores them in `localStorage` without any token.
    - **Improvement:** Add proper session or JWT‑based auth, password reset flows, and role‑based authorization checks on the backend.

  - **CORS restricted to localhost**
    - `CORS(app, origins=["http://localhost:5173", "http://localhost:5174"], supports_credentials=True)` is hard‑coded.
    - **Improvement:** Make allowed origins configurable via environment variables for deployment.

  - **Model loading and performance**
    - The TensorFlow model is loaded once at import time, which is good for reuse, but there is no warm‑up, batching, or explicit GPU/CPU configuration.
    - **Improvement:** Consider adding basic monitoring/logging around inference time and exposing model version metadata.

  ### UX & Nice‑to‑Have Enhancements

  - Add inline patient details and filtering in the History view (the comment already notes that patient names are not present yet).
  - Display actual MRI thumbnails instead of only file paths (this requires serving static files from the backend securely).
  - Provide seed data or demo accounts for easier local testing.

  ---

  ## How to Contribute / Extend

  - Align backend models and endpoints with the current frontend expectations (or vice‑versa), starting with the scan/history flow.
  - Add tests for critical flows (auth, upload, detection, history retrieval).
  - Harden authentication, CORS, and deployment configuration before using this in any real clinical or production‑like setting.

  ---

  ## Disclaimer

  This codebase is for educational and prototyping purposes only. It is **not** a certified medical device and must not be used for real clinical decision‑making without proper validation, regulatory approval, and oversight by qualified medical professionals.
  