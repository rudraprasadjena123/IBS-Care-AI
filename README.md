# IBS Care AI

A diary for tracking IBS symptoms, food, sleep and bowel patterns, with charts, export and private user accounts.

> **Not a medical product.** It does not diagnose or treat. It has not had a legal, clinical or independent security review, so use made-up data only.

![Dashboard](./ibs2.png)
![Assistant](./IBS1.png)

## Features
- Register with email confirmation, sign in, reset password, delete account
- Private diaries: symptoms, food, lifestyle and bowel movements
- Charts, CSV export and print to PDF
- Groups similar days using K-Means (needs 14 days with pain, bloating and sleep)
- Rule-based educational assistant (not a live AI model)

## Technology
| Part | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Recharts |
| Backend | Java 21, Spring Boot 4.2, Spring Security |
| Database | MySQL 8.4, Flyway |
| Analysis | Python, FastAPI, scikit-learn |
| Runtime | Docker Compose, Nginx, Mailpit (test mailbox) |

## Run it
1. Install Docker Desktop.
2. Copy `.env.example` to `.env` and set two different, strong database passwords.
3. Start the app:

```sh
docker compose up --build -d --wait
```

- App: http://localhost:8088
- Test mailbox: http://localhost:8025 (emails are caught here, not delivered)

## Tests
```sh
pnpm install --frozen-lockfile
pnpm test
```

With the app running (PowerShell):

```powershell
docker run --rm --network ibs-care-ai-demo_public -v "${PWD}\tests:/tests" python:3.12-slim python /tests/api_test.py http://frontend:8080
```

Java and Python tests run when the Docker images are built.

## Still needed before real users
- HTTPS hosting and a real email provider
- Encrypted automatic backups and monitoring
- Legal review of the privacy notice and consent
- Review of health content by a doctor or dietitian
- Independent security test
