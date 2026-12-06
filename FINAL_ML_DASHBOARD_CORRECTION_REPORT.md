# EduTrust – Final ML Dashboard Correction & Verification Report

**Date:** December 6, 2026  
**Scope:** End-to-end root-cause analysis, correction, mathematical re-verification, multi-role Browser QA, outage fallback testing, and regression verification of the EduTrust Multi-Model ML Performance & Comparison Dashboard (`DEMO_ONLY`).

---

## 1. Root Causes Identified

1. **Live ML Service Unreachable (`Offline Report (persisted-report)` / `ML service unreachable: fetch failed`):**
   - `server/.env` was configured with `ML_SERVICE_URL=http://127.0.0.1:8000`, `ML_ENABLED=true`, `ML_DEMO_MODE=true`, `ML_REQUEST_TIMEOUT_MS=3000`, and optional empty `ML_SERVICE_API_KEY`.
   - However, port `8000` (Python FastAPI/Uvicorn) was not running while Node.js (`5000`) and Vite (`5173`) were active.
   - Because FastAPI was down, Node `fetch('http://127.0.0.1:8000/models/comparison')` failed with `TypeError: fetch failed`, triggering read-only fallback to `ml-service/reports/model_comparison_metrics.json` (`source: "persisted-report"`), while `POST /api/risk/ml/compare-predict` returned `mlServiceAvailable: false`.
   - In addition, the backend lacked a dedicated `GET /api/risk/ml/health` endpoint and `MLComparisonPage.jsx` lacked loaded-model count (`6 / 6`), last health check timestamp, retry controls, and explicit visual separation between static historical evaluation artifacts and real-time live inference.

2. **Prediction Horizon Documentation Discrepancy:**
   - The dashboard (`MLComparisonPage.jsx`) previously described Academic Difficulty Prediction flatly as `"30-day"` / `"30-Day Lookahead"`, while the Dataset Exploratory Audit Summary (`ml-service/eda.py`) correctly reported `"Future outcome windows span 14 days following each cutoff."`
   - Direct inspection of `server/scripts/export-risk-dataset.js`, `ml-service/datasets/dataset_summary.json`, and `edutrust_risk_dev` confirmed why (detailed in Section 3 below).

3. **Data Sufficiency Threshold Mismatch & Feature Placeholder Explanation Bug:**
   - `server/services/mlPrediction.service.js` (`formatFeaturesForMl`) set `missing_attendance_indicator = totalEligible < 5 ? 1 : 0`, conflicting with `ml-service/predict.py` (`total_eligible_sessions >= 3 and missing_attendance_indicator == 0`) and `riskEngine.service.js` (`totalClasses < 3`). Newly onboarded eligible students with `3–4` sessions were wrongly flagged `INSUFFICIENT_DATA` by the ML comparison pipeline.
   - `client/src/pages/admin/MLComparisonPage.jsx` (`handleFeatureFieldChange`) also used `>= 5` for `is_data_sufficient` and did not dynamically recalculate `attended_sessions`, `absent_sessions`, `absence_frequency`, `assessment_participation_rate`, and `is_trend_declining` when core feature inputs changed.
   - `ml-service/explain.py` (`generate_descriptive_observations`) checked `avg_marks < 40.0` and `overall_att < 75.0` without checking sufficiency flags, producing `"Average assessment performance (0.0%) falls below the 40% academic passing threshold"` on insufficient-data profiles where `0.0` represented missing records (`completed_assessments_count = 0`).
   - On narrow 3-column Prediction Comparison cards (`MLComparisonPage.jsx`), repeated `INSUFFICIENT_DATA` status text beside the `INSUFFICIENT_DATA` badge slightly overflowed card borders.

---

## 2. Issues Corrected

1. **Started & Verified FastAPI ML Service (`127.0.0.1:8000`):**
   - Verified all `6 / 6` `.joblib` classification pipelines load cleanly (`Random Forest`, `Logistic Regression`, and `Decision Tree` for both `attendance` and `academic`).
   - Kept `ml-service`, `server` (`5000`), and `client` (`5173`) running dynamically and verified Vite proxy -> Express -> FastAPI round trips (`HTTP 200 OK`).

2. **Added Live ML Health Telemetry & Retry UX:**
   - Enhanced `checkMlServiceHealth()` and `getMlComparisonData()` in `server/services/mlPrediction.service.js` to return `loadedModelsCount`, `totalExpectedModels`, `serviceVersion`, `modelReadiness`, `checkedAt`, and fallback reasons.
   - Added authenticated staff/admin route `GET /api/risk/ml/health` (`getMlServiceHealthController`) in `server/routes/risk.routes.js` and `server/controllers/risk.controller.js`.
   - Upgraded `client/src/pages/admin/MLComparisonPage.jsx` header and governance panel to display:
     - `Live ML Service Connected` vs `ML Service Unavailable`
     - `Source: Live API Data (ml-service)` vs `Source: Persisted Evaluation Report (persisted-report)`
     - `6 / 6 Models Loaded`
     - `Model v2.0.0 · Schema v1.0.0 · Dataset v1.0.0`, Training date, `DEMO_ONLY` badge, and `Last Health Check` timestamp
     - `Retry ML Service` / `Retry Live Prediction` buttons when unavailable
     - Explicit visual separation between **Historical Evaluation Metrics (Tabs 1–4)** and **Live Student Predictions (Prediction Comparison Tab)**
     - Compact `INSUFFICIENT_DATA` / `WITHHELD` card badge layout preventing border overflow.

3. **Aligned Data Sufficiency & Missing-Value Handling:**
   - Updated `missing_attendance_indicator` and `is_data_sufficient` in `server/services/mlPrediction.service.js` (`totalEligible < 3` and `totalEligible >= 3 && completedAssessments >= 1`) and `client/src/pages/admin/MLComparisonPage.jsx` (`handleFeatureFieldChange`, plus `newly_onboarded` preset).
   - Fixed `generate_descriptive_observations()` in `ml-service/explain.py` to distinguish missing data (`total_eligible_sessions < 3` / `completed_assessments_count == 0`) from genuine `0.0%` performance.

4. **Reconciled Horizon Descriptions Without Altering Verified v2.0.0 Models:**
   - Updated `MLComparisonPage.jsx` (header subtitle, Academic objective banner, and Prediction Comparison card title) and `server/scripts/export-risk-dataset.js` comments so Academic Risk transparently reports **`14-day observed evaluation window (within 30-day lookahead design)`**, matching `ml-service/eda.py` and `ml-service/train_model.py` without overwriting or fabricating existing `v2.0.0` evaluation results.

---

## 3. Actual Prediction Horizon Verification

Inspection of `server/scripts/export-risk-dataset.js`, `ml-service/datasets/dataset_summary.json`, `ml-service/datasets/risk_features_dataset.csv`, and MongoDB `edutrust_risk_dev` confirmed:

| Snapshot | Cutoff Date | Attendance Future Window | Academic Future Window | Future Sessions / Snapshot | Future Assessments / Snapshot | Eligible / Total |
|---|---|---|---|---|---|---|
| `SNAP_1` | `2026-10-25T23:59:59.999Z` | `Oct 26 – Nov 08` (**14 days**) | `Oct 26 – Nov 08` (**14 days**, Nov 04 exam) | `0`–`30` (`30` for 98 active students) | `0`–`5` (`5` for 98 active students) | `98 / 100` |
| `SNAP_2` | `2026-11-01T23:59:59.999Z` | `Nov 02 – Nov 15` (**14 days**) | `Nov 02 – Nov 15` (**14 days**, Nov 04 exam) | `0`–`30` (`30` for 98 active students) | `0`–`5` (`5` for 98 active students) | `98 / 100` |
| `SNAP_3` | `2026-11-08T23:59:59.999Z` | `Nov 09 – Nov 22` (**14 days**) | `Nov 09 – Nov 22` (**14 days**, Nov 22 exam) | `0`–`30` (`30` for 98 active students) | `0`–`5` (`5` for 98 active students) | `98 / 100` |

- **Database Boundary Facts (`edutrust_risk_dev`, verified via `audit-dates.js` & direct MongoDB query):**
  - `RISK_ALPHA` & `RISK_BETA` sessions span `2026-10-07` to `2026-11-29` (240 sessions/institution).
  - `RISK_ALPHA` & `RISK_BETA` assessments occur strictly on `2026-10-15`, `2026-11-04`, and `2026-11-22`.
  - A full **30-day** post-cutoff observation window cannot be closed on `SNAP_2` (`Nov 01 + 30d = Dec 01`) or `SNAP_3` (`Nov 08 + 30d = Dec 08`) because zero assessments exist after `2026-11-22` and zero sessions exist after `2026-11-29`.
  - Therefore, both objectives in `dataset v1.0.0` empirically use complete **14-day** post-cutoff observation windows (`30` sessions and `5` subject assessments for every eligible snapshot). In accordance with the instruction not to fabricate data or silently modify `v2.0.0` evaluation results, existing models were preserved and dashboard/documentation wording was corrected to state **14-day observed evaluation window (within the 30-day lookahead design)** while preserving `academic_horizon_days = 30` in API schemas for backward test compatibility.

---

## 4. Dataset Quality Findings

Verified directly on `ml-service/datasets/risk_features_dataset.csv`:
- **Dimensions:** `300` snapshots, `36` total columns, `100` unique students (`50` `RISK_ALPHA`, `50` `RISK_BETA`), `25` canonical historical input features.
- **Missing Targets & Eligible Cohort:** `6` rows (`2.0%` — `STUDENT_001` & `STUDENT_099` across `SNAP_1..SNAP_3`, having `0` future sessions and `0` future assessments) have `NaN` targets and are strictly excluded (`294` eligible records -> `234` train across `78` students / `60` test across `20` students, **0 student overlap**).
- **Duplicate / Identical Feature Pairs (3 pairs):**
  - `total_eligible_sessions == attendance_records_count`
  - `completed_assessments_count == assessment_results_count`
  - `missing_attendance_indicator == missing_academic_indicator`
- **Four Constant Features in Eligible Subset (`n=294`):**
  - `assessment_participation_rate = 1`, `missing_attendance_indicator = 0`, `missing_academic_indicator = 0`, `is_data_sufficient = 1`.
  - **Verified Impact on Models:** Inspection of all 6 trained `.joblib` pipelines confirmed all 4 constant features have exact **`0.0` importance (RF/DT) and exact `0.0` standardized coefficient (LR)** in every model. Tree ensembles and L1/L2 regularized Logistic Regression distribute weights cleanly across the non-constant identical pairs without harming generalization (`Train-Test Accuracy Gap` remains `0.0026–0.0197` academic and `0.0081–0.1099` attendance). No unnecessary retraining was performed.
- **Academic Target Class Imbalance:** In `294` eligible records, `52` positive (`17.69%`) vs `242` negative (`82.31%`), ratio `4.65:1` (`RISK_BETA: 46 positives`, `RISK_ALPHA: 6 positives`), handled via `StratifiedGroupKFold` and `class_weight` tuning (`balanced` / `balanced_subsample`).
- **Zero-Session Subjects & `STUDENT_001` Anomaly:** In the legacy exported CSV, `STUDENT_001` (`2` total sessions, insufficient data) carried historical `subjects_below_threshold_count = 4` and `lowest_subject_attendance_pct = 0.0` from prior unrecorded-subject zero coercion. Current runtime extraction (`server/services/riskFeature.service.js`) sets `subPercentage = null` when `subTotal === 0` (`isBelow = false`), preventing zero-session subjects from triggering false attendance shortages, and preserves `null` when attendance is unrecorded.
- **Zero Genuine vs Missing Attendance Distinction:** Verified live that a student with `0.0%` attendance across `10` recorded sessions (`missing_attendance_indicator = 0`) receives `HIGH_RISK` predictions (`RF 89.57%`, `LR 100.0%`, `DT 65.55%`), whereas `< 3` sessions (`missing_attendance_indicator = 1`) withholds probabilities cleanly (`INSUFFICIENT_DATA` / `WITHHELD`).

---

## 5. Mathematical Metric & Selected Candidate Verification

Independently reloaded all 6 saved `.joblib` pipelines (`ml-service/models/*.joblib`) and the identical `GroupShuffleSplit(test_size=0.20, random_state=42)` untouched test partitions (`n=60`, `20` students) and ran `compute_binary_metrics`: **0 mismatches** across all 6 models, JSON reports (`ml-service/reports/model_comparison_metrics.json` == root `model_comparison_metrics.json`), Excel workbook (`EduTrust_ML_Model_Comparison.xlsx`, 14 sheets verified), and 65 PNG graphs (`65/65` present).

| Objective | Algorithm | CV Selected | CV Composite | Train Acc | Test Acc | Prec | Recall | F1 | Spec | Bal Acc | ROC-AUC | PR-AUC | AP | MCC | Kappa | Brier | Log Loss | CM (TP/TN/FP/FN) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Attendance | **Decision Tree** | **Yes** | **0.8152** | 0.8932 | 0.7833 | 0.7143 | 0.8000 | 0.7547 | 0.7714 | 0.7857 | 0.8497 | 0.8087 | 0.7834 | 0.5647 | 0.5618 | 0.1714 | 2.0907 | `20 / 27 / 8 / 5` |
| Attendance | Random Forest | No | 0.8147 | 0.9573 | **0.8500** | **0.8077** | **0.8400** | **0.8235** | **0.8571** | **0.8486** | **0.9406** | **0.9281** | **0.9307** | **0.6936** | **0.6932** | **0.1034** | **0.3210** | `21 / 30 / 5 / 4` |
| Attendance | Logistic Regression | No | 0.7877 | 0.8248 | 0.8167 | 0.7917 | 0.7600 | 0.7755 | **0.8571** | 0.8086 | 0.8606 | 0.8617 | 0.8672 | 0.6211 | 0.6207 | 0.1390 | 0.4339 | `19 / 30 / 5 / 6` |
| Academic | **Random Forest** | **Yes** | **0.8844** | 0.9530 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9149 | 0.9574 | 0.9394 | **0.6886** | 0.7248 | 0.8364 | 0.8233 | **0.0580** | **0.1899** | `13 / 43 / 4 / 0` |
| Academic | Logistic Regression | No | 0.8561 | 0.9359 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9149 | 0.9574 | 0.9214 | 0.5803 | 0.6109 | 0.8364 | 0.8233 | 0.0813 | 0.3739 | `13 / 43 / 4 / 0` |
| Academic | Decision Tree | No | 0.8357 | 0.9402 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9149 | 0.9574 | **0.9574** | 0.6083 | **0.7647** | 0.8364 | 0.8233 | 0.0590 | 0.1952 | `13 / 43 / 4 / 0` |

- **Pre-Test Candidate Selection Preserved:**
  - **Attendance Risk:** `Decision Tree` selected pre-test via highest 5-fold StratifiedGroupKFold CV composite score (`0.8152` vs `Random Forest` `0.8147`, **Δ = 0.0005**), even though `Random Forest` achieved the highest untouched test-set F1 (`0.8235`) and PR-AUC (`0.9281`). Test metrics were never used to alter selection.
  - **Academic Risk:** `Random Forest` selected pre-test via highest 5-fold CV composite score (`0.8844` vs `Logistic Regression` `0.8561` and `Decision Tree` `0.8357`).
  - **Note on Precision-Recall Curves:** Re-verification also confirmed why naive unsorted `sklearn.metrics.auc(recall, precision)` produces different numbers for step/tied DT probabilities (`0.8328` / `0.8824`) vs `evaluate_model.py` (`0.8087` / `0.6083`), which explicitly sorts recall ascending via `np.argsort(rec_curve)` before trapezoidal integration; all persisted artifacts match `evaluate_model.py` with `0` discrepancies.

---

## 6. Service Health & Live Prediction Matrix

### Service Health Responses (Verified Live)
- **FastAPI `GET http://127.0.0.1:8000/health`:**
  ```json
  {"status": "healthy", "service_version": "2.0.0", "attendance_model_loaded": true, "academic_model_loaded": true, "loaded_models_count": 6, "total_expected_models": 6, "model_readiness": "DEMO_ONLY"}
  ```
- **Node/Vite Proxy `GET http://localhost:5173/api/risk/ml/health` (during normal operation):**
  - `success: true`, `available: true`, `status: "healthy"`, `loadedModelsCount: 6`, `totalExpectedModels: 6`, `modelReadiness: "DEMO_ONLY"`.
- **Outage Fallback Verification (FastAPI stopped on `:8000`):**
  - `GET /api/risk/ml/health` → `status: "UNREACHABLE"`, `available: false`, `loadedModelsCount: 0`.
  - `GET /api/risk/ml/comparison` → `mlServiceLive: false`, `source: "persisted-report"` (read-only offline JSON loaded cleanly).
  - `POST /api/risk/ml/compare-predict` → `mlServiceAvailable: false`, `fallbackReason: "ML service unreachable: fetch failed"`, `ruleBasedReference.riskLevel: "HIGH"`.

### Live 6-Model Prediction Verification Results

| Profile / Student | Attendance Sufficient | Attendance Predictions (RF / LR / DT Prob & Label) | Academic Sufficient | Academic Predictions (RF / LR / DT Prob & Label) |
|---|---|---|---|---|
| **High-Risk Declining Preset** | `True` | `88.05%` (`HIGH`) / `99.37%` (`HIGH`) / `100.0%` (`HIGH`) | `True` | `72.81%` (`HIGH`) / `99.06%` (`HIGH`) / `93.30%` (`HIGH`) |
| **Borderline Moderate Preset** | `True` | `74.94%` (`HIGH`) / `71.66%` (`HIGH`) / `100.0%` (`HIGH`) | `True` | `44.41%` (`LOW`) / `46.60%` (`LOW`) / `93.30%` (`HIGH`) |
| **On-Track Low-Risk Preset** | `True` | `29.15%` (`LOW`) / `9.48%` (`LOW`) / `19.04%` (`LOW`) | `True` | `0.14%` (`LOW`) / `1.04%` (`LOW`) / `0.00%` (`LOW`) |
| **Insufficient Data (`<3` sessions, `0` exams)** | `False` | `None` (`INSUFFICIENT_DATA` / `WITHHELD`) × 3 | `False` | `None` (`INSUFFICIENT_DATA` / `WITHHELD`) × 3 |
| **Newly Onboarded Eligible (`4` sessions, `1` exam)** | `True` | `55.56%` (`ELEVATED`) / `97.97%` (`HIGH`) / `5.84%` (`LOW`) | `True` | `21.90%` (`LOW`) / `25.63%` (`LOW`) / `0.00%` (`LOW`) |
| **Independent Attendance-Only (`12` sessions, `0` exams)** | `True` | `81.33%` (`HIGH`) / `98.48%` (`HIGH`) / `65.55%` (`HIGH`) | `False` | `None` (`INSUFFICIENT_DATA`) × 3 |
| **Genuine 0% Attendance (`10/10` absent, `0` exams)** | `True` | `89.57%` (`HIGH`) / `100.0%` (`HIGH`) / `65.55%` (`HIGH`) | `False` | `None` (`INSUFFICIENT_DATA`) × 3 |
| **Eva Green (ABC Univ Real Student, `HIGH`)** | `True` | `99.65%` (`HIGH`) / `98.06%` (`HIGH`) / `100.0%` (`HIGH`) | `True` | `51.40%` (`ELEVATED`) / `93.05%` (`HIGH`) / `93.30%` (`HIGH`) |
| **Alice Smith (ABC Univ Real Student, `MEDIUM`)** | `True` | `51.28%` (`ELEVATED`) / `47.09%` (`LOW`) / `65.55%` (`HIGH`) | `True` | `0.69%` (`LOW`) / `9.29%` (`LOW`) / `0.00%` (`LOW`) |
| **Charlie Brown (ABC Univ Real Student, `MEDIUM`)** | `True` | `47.43%` (`LOW`) / `98.25%` (`HIGH`) / `5.84%` (`LOW`) | `True` | `3.26%` (`LOW`) / `26.04%` (`LOW`) / `0.00%` (`LOW`) |

---

## 7. Browser QA & Live Screenshots

Verified dynamically in live Chromium at `http://localhost:5173` across **Institution Admin** (`admin@abc.edu`), **Faculty** (`alan@abc.edu`), **Super Admin** (`superadmin@edutrust.edu`), and **Student** (`eva@abc.edu`) with **0 console errors** and **all API/graph requests returning HTTP 200**:
- All 5 tabs (`Overview`, `Attendance Risk`, `Academic Risk`, `Model Comparison`, `Prediction Comparison`) rendered accurately across Super Admin, Institution Admin, and Faculty dashboards.
- Student role (`eva@abc.edu`) showed no ML Comparison menu item and direct URL navigation to `/admin/ml-comparison` cleanly redirected to `/student/dashboard`.
- Verified live Eva Green prediction cards ([final_step_31.png](file:///C:/Users/putlu/.gemini/antigravity/brain/c256b368-3752-42b4-a137-376039f51398/browser_evidence/b30ad060-6132-4345-954e-dc23b9960c0d/final_step_31.png)) and fixed `INSUFFICIENT_DATA` / `WITHHELD` card layout ([final_step_60.png](file:///C:/Users/putlu/.gemini/antigravity/brain/c256b368-3752-42b4-a137-376039f51398/browser_evidence/b30ad060-6132-4345-954e-dc23b9960c0d/final_step_60.png)).

---

## 8. Post-Edit Automated Test & Build Results

All checks below ran cleanly after the final code edit:

| Check | Command | Outcome |
|---|---|---|
| Python Static Type Audit | `ml-service\.venv\Scripts\pyright.exe` | **Passed** (`0 errors, 0 warnings, 0 informations`) |
| Python ML Unit & API Suite | `ml-service\.venv\Scripts\python.exe -m pytest -v` | **Passed** (`12 passed, 0 failed`) |
| Multi-Model Integration & RBAC | `cd server && npm run test:ml-comparison` | **Passed** (`6 passed, 0 failed`) |
| Risk Engine, Recovery & RBAC | `cd server && npm run test:risk` | **Passed** (`30 passed, 0 failed`) |
| ML Service Outage Fallback | `cd server && npm run test:ml-fallback` | **Passed** (`5 passed, 0 failed`) |
| Frontend Production Build | `cd client && npm run build` | **Passed** (`1599 modules transformed`, built in `4.38s`) |

---

## 9. Modified Files

- `ml-service/explain.py` — Guarded `generate_descriptive_observations()` against insufficient-data (`0.0%`) placeholders.
- `server/services/mlPrediction.service.js` — Aligned `missing_attendance_indicator` threshold (`< 3` sessions) and added loaded-model & timestamp health telemetry.
- `server/controllers/risk.controller.js` — Added `getMlServiceHealthController` and `mlHealth` payload on `getMlModelComparison`.
- `server/routes/risk.routes.js` — Registered `GET /api/risk/ml/health` for authorized staff/admin roles.
- `server/scripts/export-risk-dataset.js` — Documented actual DB session/assessment dates and 14-day future observation horizons.
- `client/src/pages/admin/MLComparisonPage.jsx` — Added live health/source/loaded-model status badges, retry controls, historical-vs-live banner, reconciled 14-day/30-day lookahead horizon descriptions, CV margin note (`Δ = 0.0005`), newly onboarded preset, dynamic derived input updates, and non-overflowing `WITHHELD` insufficient-data cards.

---

## 10. Remaining Limitations

1. **Synthetic Data Governance (`DEMO_ONLY`):** All six models remain trained on the 300-snapshot / 100-student synthetic cohort from `edutrust_risk_dev` and are blocked in production (`NODE_ENV === 'production'`); live operational risk scoring continues to rely on validated deterministic rules.
2. **Academic 14-Day Window Bound:** Because seeded assessments in `edutrust_risk_dev` span 8 weeks ending `2026-11-22`, an empirical complete 30-day academic observation window requires a longer historical semester before future model retraining (`v2.1.0+`).
3. **External FastAPI Process Dependency:** Node (`5000`) automatically starts its Express API, whereas FastAPI (`127.0.0.1:8000`) runs as a separate Python Uvicorn process (`ml-service\.venv\Scripts\uvicorn.exe app:app --host 127.0.0.1 --port 8000`). If Uvicorn is stopped locally, the dashboard gracefully reverts to `Persisted Evaluation Report` and rule-based fallback until restarted and retried.
