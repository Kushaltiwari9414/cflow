# Finance Tracker App

A production-minded Django finance tracker built as a recruitment assignment.

The application supports authenticated cashflow tracking, category-wise budgets, monthly reporting, notifications, multi-currency conversion, and Google OAuth login.

## What This Project Demonstrates

- End-to-end Django MTV implementation using class-based views and ModelForms.
- User-scoped data security across CRUD operations.
- Production-oriented concerns: secure settings, upload validation, rate limiting, social auth, and deployment configuration.
- Practical architecture evolution under iterative milestones (including currency normalization and performance refactors).

## Core Features

- Authentication
	- Username/password registration and login
	- Google OAuth via `django-allauth`
	- Logout
- Transactions
	- Create, update, delete, list, and detail view
	- CSV import (date, amount, description, type, optional category)
	- Optional receipt upload (restricted file types)
	- Category/type validation
	- Multi-currency entries (`INR`, `USD`, `EUR`)
- Dashboard
	- Total income, total expense, net savings
	- Category breakdown
- Reporting
	- Monthly income/expense/net aggregates
- Budgets
	- Per-category limits
	- Near-limit/exceeded detection
	- Currency-aware budget comparisons
- Notifications
	- In-app alert history
	- Read/clear controls
	- Suppression logic to avoid immediate re-creation
	- Optional email notifications (Resend)

## Tech Stack

- Python 3.11
- Django 5.2.x
- SQLite (local default), PostgreSQL via `DATABASE_URL` (deployment)
- Django Templates + CSS
- `django-allauth` (Google OAuth)
- `django-anymail` + Resend
- WhiteNoise for static files in production

## Project Structure

- `finance_tracker/` – project settings and URL config
- `cflow/` – domain app (models, forms, views, urls, migrations)
- `templates/` – active templates
- `static/` – static assets
- `media/` – uploaded receipts

## Local Setup

### 1) Create and activate environment

PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 2) Install dependencies

```powershell
pip install --require-hashes -r backend/requirements.lock
```

Update `backend/requirements.txt` for dependency changes, then from `backend/`
regenerate the lock using Python 3.11:

```bash
pip-compile --generate-hashes --allow-unsafe --output-file requirements.lock requirements.txt
```

### 3) Configure environment variables

Start from the checked-in template:

```powershell
Copy-Item .env.example .env
```

Minimum for local development:

```powershell
$env:DJANGO_SECRET_KEY = "replace-with-long-random-secret"
$env:DEBUG = "true"
$env:ALLOWED_HOSTS = "127.0.0.1,localhost"
$env:EXCHANGE_RATE_API_KEY = "replace-with-exchange-rate-api-key"
$env:RESEND_API_KEY = "replace-with-resend-api-key"
```

Optional (Google OAuth locally):

```powershell
$env:GOOGLE_OAUTH_CLIENT_ID = "replace-with-google-client-id"
$env:GOOGLE_OAUTH_CLIENT_SECRET = "replace-with-google-client-secret"
$env:SITE_ID = "1"
```

### 4) Migrate and run

```powershell
python manage.py migrate
python manage.py runserver
```

If you want to run Python explicitly from the project venv, use:

```powershell
".\.venv\Scripts\python.exe" manage.py runserver
```

App runs at `http://127.0.0.1:8000/`.

## Environment Variables Reference

- `DJANGO_SECRET_KEY` (required)
- `DEBUG` (`true/false`)
- `ALLOWED_HOSTS` (comma-separated)
- `CSRF_TRUSTED_ORIGINS` (comma-separated HTTPS origins)
- `DATABASE_URL` (PostgreSQL URL for deployment)
- `EXCHANGE_RATE_API_KEY`
- `RESEND_API_KEY`
- `SITE_ID` (default `1`)
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`

## Security Notes

- Receipt uploads restricted by extension and MIME checks.
- Login/register endpoints have app-level rate limiting.
- Secure cookie/HSTS settings supported via environment toggles.
- User-scoped querysets enforced across private data routes.

## Currency & Performance Architecture

- Transactions and budgets persist normalized USD values (`amount_in_usd`, `limit_amount_in_usd`) for reliable cross-currency aggregation.
- Dashboard/report/budget calculations use DB-level aggregation.
- Conversion logic distinguishes precision-safe storage vs two-decimal display.

## Deployment (Render + Supabase)

This project is configured to run on Render with Supabase PostgreSQL using `DATABASE_URL`.

Suggested Render build command:

```bash
pip install --require-hashes -r requirements.lock && python manage.py migrate && python manage.py collectstatic --noinput
```

Suggested start command:

```bash
gunicorn finance_tracker.wsgi:application
```

Health endpoint for monitoring/keep-alive:

- `GET /healthz` → `ok`

## Assignment Scope / Known Tradeoffs

- This is a server-rendered Django app (no separate frontend SPA/API split).
- Local file storage is used for receipts (sufficient for assignment scope; object storage is recommended for large-scale production).
- Free-tier hosting may experience cold starts.

## Author Note

This repository reflects iterative development with emphasis on correctness, maintainability, and production-readiness under assignment constraints.
