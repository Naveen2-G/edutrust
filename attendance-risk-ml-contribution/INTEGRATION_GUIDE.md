# EduTrust Attendance Risk Prediction, Multi-Model ML & Academic Early Warning Integration Guide

This directory (`attendance-risk-ml-contribution/`) preserves **all contribution changes to shared/existing files** without modifying, overwriting, renaming, or deleting any existing file in `Naveen2-G/edutrust` (`main`).

Every brand-new file (`164` files across `ml-service/`, `server/`, `client/`, and documentation/reports) has been placed directly at its original relative path on branch `feature/ml-risk-prediction`. Every shared file that already existed on `main` (`26` files) is provided here in two forms:
1. **Full Reference File:** `attendance-risk-ml-contribution/<original-relative-path>`
2. **Unified Git Patch:** `attendance-risk-ml-contribution/patches/<original-relative-path>.patch`

> **Governance Note:** All Machine Learning models remain in `DEMO_ONLY` mode (trained on 300 synthetic snapshots / 100 students). Operational student risk scoring uses validated deterministic rules with automatic rule-based fallback if FastAPI (`127.0.0.1:8000`) is unavailable.

---

## 1. Shared Files Stored Separately (`26` Files)

### A. Backend Express & Database Wiring (`11` Files)
| Original Relative Path | Purpose of Integration Changes |
|---|---|
| `server/app.js` | Mounts `/api/risk`, `/api/warnings`, and `/api/interventions` routers on Express app. |
| `server/package.json` | Adds Phase 1/2/3 & multi-model test and audit scripts (`test:risk`, `test:early-warnings`, `test:interventions`, `test:ml-comparison`, `test:ml-fallback`, `seed:risk`, `audit:dataset`). |
| `server/package-lock.json` | Dependency lockfile alignment (`+0 / -1` diff). |
| `server/models/User.js` | Adds `registrationNumber` indexing / support used by risk and student lookup flows. |
| `server/middleware/auth.js` | Ensures authenticated role/institution context & token extraction supports risk/warning routes cleanly. |
| `server/utils/jwt.js` | Cookie/JWT verification compatibility for API and download flows. |
| `server/controllers/auth.controller.js` | Login/session cookie handling compatibility across Vite proxy and multi-role switching. |
| `server/controllers/academic.controller.js` | Triggers automatic dynamic risk recalculation hook (`riskRecalculation.service.js`) when attendance sessions/records change. |
| `server/controllers/allocation.controller.js` | Triggers dynamic risk/term synchronization and section-assignment updates cleanly. |
| `server/controllers/module3.controller.js` | Synchronizes attendance/assessment grade changes dynamically with student risk & early warnings. |
| `server/seed/seed-demo.js` | Aligns demo seed emails (`@abc.edu`, etc.) and demo password helpers (`LOCAL_DEV_SEED_PASSWORD`). |

### B. Frontend React Routes, Dashboards & Navigation (`13` Files)
| Original Relative Path | Purpose of Integration Changes |
|---|---|
| `client/package-lock.json` | Lockfile alignment. |
| `client/src/App.jsx` | Registers `/super-admin/ml-comparison`, `/admin/ml-comparison`, and `/faculty/ml-comparison` routes (`MLComparisonPage`). |
| `client/src/components/layout/Sidebar.jsx` | Adds `ML Comparison` menu link for `SUPER_ADMIN`, `INSTITUTION_ADMIN`, and `FACULTY` (excluded for `STUDENT`). |
| `client/src/components/layout/Header.jsx` | Integrates `NotificationBell` component displaying active early warnings in header. |
| `client/src/context/AuthContext.jsx` | Preserves multi-role auth session restoration cleanly across portals. |
| `client/src/services/api.js` | API client configuration for risk/ML/warning endpoints. |
| `client/src/pages/admin/AdminDashboard.jsx` | Embeds Admin Risk & Early Warning analytics widgets (`RiskSummary`, `AtRiskStudents`, `EarlyWarnings`, `InterventionPanel`). |
| `client/src/pages/faculty/FacultyDashboard.jsx` | Embeds Faculty section-scoped Risk, Early Warnings, and Intervention widgets. |
| `client/src/pages/student/StudentDashboard.jsx` | Embeds Student personal Attendance Recovery, Trend, Warnings, and Personalized Recommendations views. |
| `client/src/pages/academic/AcademicActivityPage.jsx` | Ensures live attendance/assessment updates refresh student risk indicators. |
| `client/src/pages/academic/AcademicManagement.jsx` | Term/enrollment management refinements aligned with multi-term risk scoping. |
| `client/src/pages/academic/SemesterManagement.jsx` | Deterministic active semester resolution for dynamic risk calculations. |
| `client/src/pages/auth/LoginPage.jsx` | Updated demo quick-login emails (`@abc.edu`) and role-switch UX. |

### C. Workspace Config & Root Documentation (`2` Files)
| Original Relative Path | Purpose of Integration Changes |
|---|---|
| `.vscode/settings.json` | Configures `ml-service/.venv` interpreter and Pylance paths (preserves existing keys). |
| `README.md` | Documents Attendance Risk Prediction, Multi-Model ML (`RF`, `LR`, `DT`), FastAPI service, and Early Warning APIs. |

---

## 2. Step-by-Step Integration Procedure

### Step 1: Review Differences Before Applying
Inspect any `.patch` file cleanly without modifying working tree files:
```bash
git apply --stat attendance-risk-ml-contribution/patches/server/app.js.patch
```

### Step 2: Apply Shared Patches (or Merge Manually)
To apply all backend + frontend integration patches cleanly onto an integration branch created from `main`:
```bash
git checkout -b integrate/ml-risk-prediction feature/ml-risk-prediction
for p in $(find attendance-risk-ml-contribution/patches -name "*.patch" | sort); do
  git apply --check "$p" && git apply "$p"
done
```
*(Or inspect each `.patch` and copy changes from `attendance-risk-ml-contribution/<path>` manually if `main` has diverged in future commits.)*

### Step 3: Environment Variables (Do Not Commit `.env`)
Copy `server/.env.example` values into your local `server/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/edutrust_risk_dev
ML_SERVICE_URL=http://127.0.0.1:8000
ML_ENABLED=true
ML_DEMO_MODE=true
ML_REQUEST_TIMEOUT_MS=3000
ML_SERVICE_API_KEY=
```

### Step 4: Set Up & Run `ml-service` (FastAPI)
```bash
cd ml-service
python -m venv .venv
# Windows: .\.venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
pytest -v
uvicorn app:app --host 127.0.0.1 --port 8000
```

### Step 5: Verify Integrated Backend, Frontend & Tests
```bash
cd server
npm install
npm run test:risk
npm run test:ml-comparison
npm run test:ml-fallback
npm run dev

# In a second terminal:
cd client
npm install
npm run build
npm run dev
```

---

## 3. Standalone vs Full Integration Note

Because existing shared files (`server/app.js`, `server/package.json`, `client/src/App.jsx`, `client/src/components/layout/Sidebar.jsx`, etc.) are intentionally kept untouched on `feature/ml-risk-prediction`:
- `ml-service/` runs **100% standalone** immediately (`pytest` passes `12/12`).
- Express routes (`/api/risk/*`, `/api/warnings/*`, `/api/interventions/*`) and React routes (`/*/ml-comparison`) activate only after applying the patches in `attendance-risk-ml-contribution/patches/`.
