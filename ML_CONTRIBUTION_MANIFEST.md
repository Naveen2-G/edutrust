# EduTrust Attendance Risk Prediction, Multi-Model ML & Academic Early Warning — Contribution Manifest

**Source Repository:** `https://github.com/omsainandanreddy14/edutrust` (backup commit preserved locally at `113aef590bec2a236e2c13601b51d7976d3426b6`)  
**Destination Repository:** `https://github.com/Naveen2-G/edutrust`  
**Destination Branch:** `feature/ml-risk-prediction` (addition-only branch created cleanly from `upstream/main` `29782b8`)  

---

## 1. Contribution Summary & Governance

- **Total New Files Added (`A`):** `218` files total:
  - `164` direct new contribution files across `ml-service/`, `server/`, `client/`, and documentation/reports.
  - `26` full reference copies of modified shared files under `attendance-risk-ml-contribution/`.
  - `26` unified diff patch files under `attendance-risk-ml-contribution/patches/`.
  - `2` integration & manifest documents (`attendance-risk-ml-contribution/INTEGRATION_GUIDE.md` and `ML_CONTRIBUTION_MANIFEST.md`).
- **Existing Destination Files Modified / Deleted / Renamed:** `0` modified, `0` deleted, `0` renamed, `0` removed lines against `upstream/main`.
- **Governance Status:** `DEMO_ONLY` — All ML models are trained strictly on synthetic `edutrust_risk_dev` data; operational student risk classification preserves validated deterministic institutional rules and rule-based fallback when FastAPI is unavailable.

---

## 2. ML Models & Evaluation Summary (`model_version: 2.0.0`)

| Objective | Algorithm | CV Selected | CV Composite Score | Test Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | AP | Brier | Artifact Path |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Attendance Risk Prediction (`future_attendance_shortage`) | Random Forest | No | 0.8147 | 0.8500 | 0.8077 | 0.8400 | 0.8235 | 0.9406 | 0.9281 | 0.9307 | 0.1034 | `ml-service/models/random_forest_attendance.joblib` |
| Attendance Risk Prediction (`future_attendance_shortage`) | Logistic Regression | No | 0.7877 | 0.8167 | 0.7917 | 0.7600 | 0.7755 | 0.8606 | 0.8617 | 0.8672 | 0.1390 | `ml-service/models/logistic_regression_attendance.joblib` |
| Attendance Risk Prediction (`future_attendance_shortage`) | Decision Tree | **Yes** | 0.8152 | 0.7833 | 0.7143 | 0.8000 | 0.7547 | 0.8497 | 0.8087 | 0.7834 | 0.1714 | `ml-service/models/decision_tree_attendance.joblib` |
| Academic Risk Prediction (`future_academic_difficulty`) | Random Forest | **Yes** | 0.8844 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9394 | 0.6886 | 0.7248 | 0.0580 | `ml-service/models/random_forest_academic.joblib` |
| Academic Risk Prediction (`future_academic_difficulty`) | Logistic Regression | No | 0.8561 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9214 | 0.5803 | 0.6109 | 0.0813 | `ml-service/models/logistic_regression_academic.joblib` |
| Academic Risk Prediction (`future_academic_difficulty`) | Decision Tree | No | 0.8357 | 0.9333 | 0.7647 | 1.0000 | 0.8667 | 0.9574 | 0.6083 | 0.7647 | 0.0590 | `ml-service/models/decision_tree_academic.joblib` |

- Selected-model operational aliases also included: `ml-service/models/attendance_risk_model.joblib` (Decision Tree) and `ml-service/models/academic_risk_model.joblib` (Random Forest).

---

## 3. Dataset Summary (`dataset_version: 1.0.0`)

- **Total Snapshots:** `300` snapshots (`3` per student across `100` synthetic students; `50` `RISK_ALPHA`, `50` `RISK_BETA`), `36` columns, `25` canonical historical input features.
- **Eligible Records:** `294` (`234` train across `78` students / `60` test across `20` students, zero student overlap); `6` missing-target snapshots (`STUDENT_001` & `STUDENT_099`) cleanly excluded.
- **Class Balance:** Attendance shortage `119 / 294` (`40.48%` positive); Academic difficulty `52 / 294` (`17.69%` positive, `4.65:1` ratio).
- **Observation Horizon Audit:** Both targets in `dataset v1.0.0` span complete 14-day post-cutoff windows across `SNAP_1..SNAP_3` (`Oct 26–Nov 08`, `Nov 02–Nov 15`, `Nov 09–Nov 22`) within the 8-week recorded semester.

---

## 4. Direct Contribution Files Added (`164` Files)

| # | Original Relative Path | Phase Classification | Purpose |
|---|---|---|---|
| 1 | `EduTrust_ML_Model_Comparison.xlsx` | Phase 2+ (Multi-Model ML) | Root export of 14-sheet Excel comparative workbook / full multi-model evaluation JSON. |
| 2 | `FINAL_ACCEPTANCE_TEST_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 3 | `FINAL_DASHBOARD_REFINEMENT_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 4 | `FINAL_FULL_STACK_DYNAMIC_AUDIT_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 5 | `FINAL_ML_DASHBOARD_CORRECTION_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 6 | `FINAL_MULTI_INSTITUTION_CONSISTENCY_AUDIT_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 7 | `FINAL_MULTI_MODEL_VERIFICATION_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 8 | `MULTI_MODEL_ML_IMPLEMENTATION_REPORT.md` | Phase 2+ / QA Audit | Multi-model ML implementation, mathematical verification, and dashboard correction audit report. |
| 9 | `PHASE1_ATTENDANCE_RISK_IMPLEMENTATION.md` | Phase 1 (Rule-Based Risk) | Phase 1 attendance risk prediction architecture & audit documentation. |
| 10 | `PHASE2_ML_IMPLEMENTATION.md` | Phase 2 (ML Risk) | Phase 2 ML integration & hybrid risk fallback documentation. |
| 11 | `PHASE3_EARLY_WARNING_IMPLEMENTATION.md` | Phase 3 (Early Warning) | Phase 3 early warning & multi-role dashboard integration documentation. |
| 12 | `client/src/components/earlyWarning/AcademicPerformanceAlerts.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 13 | `client/src/components/earlyWarning/AtRiskStudents.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 14 | `client/src/components/earlyWarning/AttendanceRecovery.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 15 | `client/src/components/earlyWarning/AttendanceTrend.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 16 | `client/src/components/earlyWarning/EarlyWarnings.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 17 | `client/src/components/earlyWarning/InterventionPanel.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 18 | `client/src/components/earlyWarning/NotificationBell.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 19 | `client/src/components/earlyWarning/Recommendations.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 20 | `client/src/components/earlyWarning/RiskSummary.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 21 | `client/src/components/earlyWarning/SubjectShortages.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 22 | `client/src/components/earlyWarning/WarningHistory.jsx` | Phase 3 (Early Warning UI) | Early warning dashboard UI component (alerts, trends, attendance recovery, recommendations, interventions, bell). |
| 23 | `client/src/pages/admin/MLComparisonPage.jsx` | Phase 2+ / Phase 3 (Frontend UI) | 5-tab ML Model Performance & Live Multi-Model Prediction Comparison React page (Admin, Super Admin, Faculty). |
| 24 | `ml-service/.gitignore` | Phase 2+ (Multi-Model ML) | Excludes Python virtualenvs, caches, and .env secrets while preserving reproducible models, datasets, and reports. |
| 25 | `ml-service/app.py` | Phase 2+ (Multi-Model ML) | FastAPI prediction microservice exposing /health, /model/info, /models/comparison, /models/selected, /reports/graphs, /predict, /predict/compare, and /predict/batch. |
| 26 | `ml-service/config.py` | Phase 2+ (Multi-Model ML) | Canonical paths, 25 feature list, leakage exclusions, horizons, and pre-test CV composite selection weights. |
| 27 | `ml-service/datasets/dataset_summary.json` | Phase 1 & 2 (Synthetic Data) | Leakage-free historical feature & target dataset (300 snapshots, 100 students, 36 columns) and audit summary. |
| 28 | `ml-service/datasets/risk_features_dataset.csv` | Phase 1 & 2 (Synthetic Data) | Leakage-free historical feature & target dataset (300 snapshots, 100 students, 36 columns) and audit summary. |
| 29 | `ml-service/datasets/risk_features_dataset.json` | Phase 1 & 2 (Synthetic Data) | Leakage-free historical feature & target dataset (300 snapshots, 100 students, 36 columns) and audit summary. |
| 30 | `ml-service/datasets/risk_features_dataset.xlsx` | Phase 1 & 2 (Synthetic Data) | Leakage-free historical feature & target dataset (300 snapshots, 100 students, 36 columns) and audit summary. |
| 31 | `ml-service/eda.py` | Phase 2+ (Multi-Model ML) | Programmatic Exploratory Data Analysis (distributions, correlations, missingness, collinearity, and data quality notes). |
| 32 | `ml-service/evaluate_model.py` | Phase 2+ (Multi-Model ML) | Evaluation metrics computation, 5-fold StratifiedGroupKFold summary, classification reports, and student-grouped bootstrap CIs. |
| 33 | `ml-service/explain.py` | Phase 2+ (Multi-Model ML) | TreeSHAP local explainability, MDI/coefficient extraction, and missing-data-safe contextual observations. |
| 34 | `ml-service/export_excel.py` | Phase 2+ (Multi-Model ML) | Multi-sheet Excel report builder generating EduTrust_ML_Model_Comparison.xlsx (14 sheets). |
| 35 | `ml-service/models/.gitkeep` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 36 | `ml-service/models/academic_risk_model.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 37 | `ml-service/models/attendance_risk_model.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 38 | `ml-service/models/decision_tree_academic.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 39 | `ml-service/models/decision_tree_attendance.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 40 | `ml-service/models/feature_schema.json` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 41 | `ml-service/models/logistic_regression_academic.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 42 | `ml-service/models/logistic_regression_attendance.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 43 | `ml-service/models/model_metadata.json` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 44 | `ml-service/models/random_forest_academic.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 45 | `ml-service/models/random_forest_attendance.joblib` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 46 | `ml-service/models/selected_models.json` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 47 | `ml-service/models/training_config.json` | Phase 2+ (Multi-Model ML) | Trained Scikit-learn pipeline artifact (.joblib), feature schema, training config, model selection, or metadata JSON. |
| 48 | `ml-service/predict.py` | Phase 2+ (Multi-Model ML) | Singleton inference engine loading all 6 models with independent attendance/academic sufficiency gating. |
| 49 | `ml-service/preprocess.py` | Phase 2+ (Multi-Model ML) | Leakage-free preprocessing pipelines (median imputation + StandardScaler for LR) and student-grouped splitting. |
| 50 | `ml-service/pyrightconfig.json` | Phase 2+ (Multi-Model ML) | Pyright/Pylance type-checking configuration targeting ml-service/.venv. |
| 51 | `ml-service/reports/future_academic_difficulty_evaluation_report.json` | Phase 2+ (Multi-Model ML) | Structured JSON evaluation metrics across RF, LR, DT, CV folds, and bootstrap confidence intervals. |
| 52 | `ml-service/reports/future_attendance_shortage_evaluation_report.json` | Phase 2+ (Multi-Model ML) | Structured JSON evaluation metrics across RF, LR, DT, CV folds, and bootstrap confidence intervals. |
| 53 | `ml-service/reports/graphs/academic_balanced_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 54 | `ml-service/reports/graphs/academic_brier_score_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 55 | `ml-service/reports/graphs/academic_calibration_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 56 | `ml-service/reports/graphs/academic_combined_metrics.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 57 | `ml-service/reports/graphs/academic_cv_scores.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 58 | `ml-service/reports/graphs/academic_f1_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 59 | `ml-service/reports/graphs/academic_fp_fn_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 60 | `ml-service/reports/graphs/academic_learning_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 61 | `ml-service/reports/graphs/academic_log_loss_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 62 | `ml-service/reports/graphs/academic_model_size_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 63 | `ml-service/reports/graphs/academic_pr_auc_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 64 | `ml-service/reports/graphs/academic_pr_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 65 | `ml-service/reports/graphs/academic_precision_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 66 | `ml-service/reports/graphs/academic_prediction_time_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 67 | `ml-service/reports/graphs/academic_recall_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 68 | `ml-service/reports/graphs/academic_roc_auc_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 69 | `ml-service/reports/graphs/academic_roc_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 70 | `ml-service/reports/graphs/academic_specificity_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 71 | `ml-service/reports/graphs/academic_test_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 72 | `ml-service/reports/graphs/academic_train_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 73 | `ml-service/reports/graphs/academic_train_vs_test_accuracy.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 74 | `ml-service/reports/graphs/academic_training_time_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 75 | `ml-service/reports/graphs/attendance_balanced_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 76 | `ml-service/reports/graphs/attendance_brier_score_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 77 | `ml-service/reports/graphs/attendance_calibration_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 78 | `ml-service/reports/graphs/attendance_combined_metrics.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 79 | `ml-service/reports/graphs/attendance_cv_scores.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 80 | `ml-service/reports/graphs/attendance_f1_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 81 | `ml-service/reports/graphs/attendance_fp_fn_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 82 | `ml-service/reports/graphs/attendance_learning_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 83 | `ml-service/reports/graphs/attendance_log_loss_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 84 | `ml-service/reports/graphs/attendance_model_size_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 85 | `ml-service/reports/graphs/attendance_pr_auc_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 86 | `ml-service/reports/graphs/attendance_pr_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 87 | `ml-service/reports/graphs/attendance_precision_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 88 | `ml-service/reports/graphs/attendance_prediction_time_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 89 | `ml-service/reports/graphs/attendance_recall_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 90 | `ml-service/reports/graphs/attendance_roc_auc_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 91 | `ml-service/reports/graphs/attendance_roc_curves.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 92 | `ml-service/reports/graphs/attendance_specificity_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 93 | `ml-service/reports/graphs/attendance_test_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 94 | `ml-service/reports/graphs/attendance_train_accuracy_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 95 | `ml-service/reports/graphs/attendance_train_vs_test_accuracy.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 96 | `ml-service/reports/graphs/attendance_training_time_comparison.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 97 | `ml-service/reports/graphs/cm_all_models.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 98 | `ml-service/reports/graphs/cm_decision_tree_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 99 | `ml-service/reports/graphs/cm_decision_tree_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 100 | `ml-service/reports/graphs/cm_logistic_regression_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 101 | `ml-service/reports/graphs/cm_logistic_regression_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 102 | `ml-service/reports/graphs/cm_random_forest_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 103 | `ml-service/reports/graphs/cm_random_forest_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 104 | `ml-service/reports/graphs/dataset_academic_distribution.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 105 | `ml-service/reports/graphs/dataset_attendance_distribution.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 106 | `ml-service/reports/graphs/dataset_consecutive_absences.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 107 | `ml-service/reports/graphs/dataset_correlation_heatmap.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 108 | `ml-service/reports/graphs/dataset_missing_values.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 109 | `ml-service/reports/graphs/dataset_target_distribution.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 110 | `ml-service/reports/graphs/dt_feature_importance_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 111 | `ml-service/reports/graphs/dt_feature_importance_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 112 | `ml-service/reports/graphs/dt_tree_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 113 | `ml-service/reports/graphs/dt_tree_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 114 | `ml-service/reports/graphs/lr_coefficients_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 115 | `ml-service/reports/graphs/lr_coefficients_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 116 | `ml-service/reports/graphs/rf_feature_importance_academic.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 117 | `ml-service/reports/graphs/rf_feature_importance_attendance.png` | Phase 2+ (Multi-Model ML) | High-resolution Matplotlib evaluation, EDA, ROC, PR, calibration, learning curve, or model interpretability graph PNG. |
| 118 | `ml-service/reports/model_comparison_metrics.json` | Phase 2+ (Multi-Model ML) | Structured JSON evaluation metrics across RF, LR, DT, CV folds, and bootstrap confidence intervals. |
| 119 | `ml-service/requirements.txt` | Phase 2+ (Multi-Model ML) | Python FastAPI, scikit-learn, shap, pandas, numpy, matplotlib, seaborn, openpyxl dependencies. |
| 120 | `ml-service/schemas.py` | Phase 2+ (Multi-Model ML) | Pydantic v2 request/response validation schemas with numeric bounds enforcement. |
| 121 | `ml-service/tests/test_ml_service.py` | Phase 2+ (Multi-Model ML) | Pytest FastAPI & ML pipeline test suite (12 automated tests covering health, schemas, bounds, grouping, leakage, and predictions). |
| 122 | `ml-service/train_model.py` | Phase 2+ (Multi-Model ML) | GridSearchCV + 5-fold StratifiedGroupKFold training, pre-test selection, untouched test & temporal evaluation. |
| 123 | `ml-service/visualize.py` | Phase 2+ (Multi-Model ML) | Visualization generator producing all 65 high-resolution EDA, comparison, confusion matrix, ROC/PR, and interpretability PNGs. |
| 124 | `model_comparison_metrics.json` | Phase 2+ (Multi-Model ML) | Root export of 14-sheet Excel comparative workbook / full multi-model evaluation JSON. |
| 125 | `server/.env.example` | Phase 1–3 (Backend Config/Utils) | Safe `.env.example` template, active term resolver, or DB security allowlist validator. |
| 126 | `server/controllers/intervention.controller.js` | Phase 1 & Phase 3 (Backend API) | RBAC & multi-tenant scoped Express controller endpoints. |
| 127 | `server/controllers/risk.controller.js` | Phase 1 & Phase 3 (Backend API) | RBAC & multi-tenant scoped Express controller endpoints. |
| 128 | `server/controllers/warning.controller.js` | Phase 1 & Phase 3 (Backend API) | RBAC & multi-tenant scoped Express controller endpoints. |
| 129 | `server/models/EarlyWarning.js` | Phase 1 & Phase 3 (Backend Models) | Mongoose schema for StudentRisk / EarlyWarning / Intervention persistence. |
| 130 | `server/models/Intervention.js` | Phase 1 & Phase 3 (Backend Models) | Mongoose schema for StudentRisk / EarlyWarning / Intervention persistence. |
| 131 | `server/models/StudentRisk.js` | Phase 1 & Phase 3 (Backend Models) | Mongoose schema for StudentRisk / EarlyWarning / Intervention persistence. |
| 132 | `server/routes/intervention.routes.js` | Phase 1 & Phase 3 (Backend Routes) | Authenticated Express route definitions with role enforcement. |
| 133 | `server/routes/risk.routes.js` | Phase 1 & Phase 3 (Backend Routes) | Authenticated Express route definitions with role enforcement. |
| 134 | `server/routes/warning.routes.js` | Phase 1 & Phase 3 (Backend Routes) | Authenticated Express route definitions with role enforcement. |
| 135 | `server/scripts/audit-dates.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 136 | `server/scripts/audit-evaluation.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 137 | `server/scripts/export-risk-dataset.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 138 | `server/scripts/generate-early-warnings.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 139 | `server/scripts/reset-risk-passwords.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 140 | `server/scripts/update-student-emails.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 141 | `server/seed/seed-risk-data.js` | Phase 1 & Phase 2 (Data & Audit Scripts) | Synthetic seeding, date audit, evaluation verification, and leakage-free dataset export script. |
| 142 | `server/services/attendanceRecovery.service.js` | Phase 1 (Risk Core Services) | Attendance recovery calculator, risk rule engine, feature extraction, and dynamic recalculation service. |
| 143 | `server/services/earlyWarning.service.js` | Phase 3 (Early Warning Services) | Early warning sync, faculty intervention workflow, and personalized student recommendations. |
| 144 | `server/services/hybridRisk.service.js` | Phase 2 (ML Backend Integration) | FastAPI ML HTTP integration service with DEMO_ONLY guardrails and rule-based fallback. |
| 145 | `server/services/intervention.service.js` | Phase 3 (Early Warning Services) | Early warning sync, faculty intervention workflow, and personalized student recommendations. |
| 146 | `server/services/mlPrediction.service.js` | Phase 2 (ML Backend Integration) | FastAPI ML HTTP integration service with DEMO_ONLY guardrails and rule-based fallback. |
| 147 | `server/services/recommendation.service.js` | Phase 3 (Early Warning Services) | Early warning sync, faculty intervention workflow, and personalized student recommendations. |
| 148 | `server/services/riskEngine.service.js` | Phase 1 (Risk Core Services) | Attendance recovery calculator, risk rule engine, feature extraction, and dynamic recalculation service. |
| 149 | `server/services/riskFeature.service.js` | Phase 1 (Risk Core Services) | Attendance recovery calculator, risk rule engine, feature extraction, and dynamic recalculation service. |
| 150 | `server/services/riskRecalculation.service.js` | Phase 1 (Risk Core Services) | Attendance recovery calculator, risk rule engine, feature extraction, and dynamic recalculation service. |
| 151 | `server/tests/e2eAcceptance.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 152 | `server/tests/earlyWarning.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 153 | `server/tests/hybridRisk.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 154 | `server/tests/intervention.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 155 | `server/tests/liveDynamicAcceptance.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 156 | `server/tests/mlFallback.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 157 | `server/tests/multiInstitutionConsistency.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 158 | `server/tests/multiModelMlIntegration.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 159 | `server/tests/phase3Refinements.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 160 | `server/tests/riskPrediction.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 161 | `server/tests/riskRecalculation.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 162 | `server/tests/warningSecurity.test.js` | Phase 1–3 (Automated Tests) | Automated backend integration, security/RBAC, outage fallback, consistency, or acceptance test suite. |
| 163 | `server/utils/academicTerm.js` | Phase 1–3 (Backend Config/Utils) | Safe `.env.example` template, active term resolver, or DB security allowlist validator. |
| 164 | `server/utils/dbSecurity.js` | Phase 1–3 (Backend Config/Utils) | Safe `.env.example` template, active term resolver, or DB security allowlist validator. |

---

## 5. Conflicting / Shared Files Preserved Under `attendance-risk-ml-contribution/` (`26` Reference Files + `26` Patches)

| # | Reference File Path | Patch File Path | Original Target Path |
|---|---|---|---|
| 1 | `attendance-risk-ml-contribution/.vscode/settings.json` | `attendance-risk-ml-contribution/patches/.vscode/settings.json.patch` | `.vscode/settings.json` |
| 2 | `attendance-risk-ml-contribution/README.md` | `attendance-risk-ml-contribution/patches/README.md.patch` | `README.md` |
| 3 | `attendance-risk-ml-contribution/client/package-lock.json` | `attendance-risk-ml-contribution/patches/client/package-lock.json.patch` | `client/package-lock.json` |
| 4 | `attendance-risk-ml-contribution/client/src/App.jsx` | `attendance-risk-ml-contribution/patches/client/src/App.jsx.patch` | `client/src/App.jsx` |
| 5 | `attendance-risk-ml-contribution/client/src/components/layout/Header.jsx` | `attendance-risk-ml-contribution/patches/client/src/components/layout/Header.jsx.patch` | `client/src/components/layout/Header.jsx` |
| 6 | `attendance-risk-ml-contribution/client/src/components/layout/Sidebar.jsx` | `attendance-risk-ml-contribution/patches/client/src/components/layout/Sidebar.jsx.patch` | `client/src/components/layout/Sidebar.jsx` |
| 7 | `attendance-risk-ml-contribution/client/src/context/AuthContext.jsx` | `attendance-risk-ml-contribution/patches/client/src/context/AuthContext.jsx.patch` | `client/src/context/AuthContext.jsx` |
| 8 | `attendance-risk-ml-contribution/client/src/pages/academic/AcademicActivityPage.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/academic/AcademicActivityPage.jsx.patch` | `client/src/pages/academic/AcademicActivityPage.jsx` |
| 9 | `attendance-risk-ml-contribution/client/src/pages/academic/AcademicManagement.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/academic/AcademicManagement.jsx.patch` | `client/src/pages/academic/AcademicManagement.jsx` |
| 10 | `attendance-risk-ml-contribution/client/src/pages/academic/SemesterManagement.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/academic/SemesterManagement.jsx.patch` | `client/src/pages/academic/SemesterManagement.jsx` |
| 11 | `attendance-risk-ml-contribution/client/src/pages/admin/AdminDashboard.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/admin/AdminDashboard.jsx.patch` | `client/src/pages/admin/AdminDashboard.jsx` |
| 12 | `attendance-risk-ml-contribution/client/src/pages/auth/LoginPage.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/auth/LoginPage.jsx.patch` | `client/src/pages/auth/LoginPage.jsx` |
| 13 | `attendance-risk-ml-contribution/client/src/pages/faculty/FacultyDashboard.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/faculty/FacultyDashboard.jsx.patch` | `client/src/pages/faculty/FacultyDashboard.jsx` |
| 14 | `attendance-risk-ml-contribution/client/src/pages/student/StudentDashboard.jsx` | `attendance-risk-ml-contribution/patches/client/src/pages/student/StudentDashboard.jsx.patch` | `client/src/pages/student/StudentDashboard.jsx` |
| 15 | `attendance-risk-ml-contribution/client/src/services/api.js` | `attendance-risk-ml-contribution/patches/client/src/services/api.js.patch` | `client/src/services/api.js` |
| 16 | `attendance-risk-ml-contribution/server/app.js` | `attendance-risk-ml-contribution/patches/server/app.js.patch` | `server/app.js` |
| 17 | `attendance-risk-ml-contribution/server/controllers/academic.controller.js` | `attendance-risk-ml-contribution/patches/server/controllers/academic.controller.js.patch` | `server/controllers/academic.controller.js` |
| 18 | `attendance-risk-ml-contribution/server/controllers/allocation.controller.js` | `attendance-risk-ml-contribution/patches/server/controllers/allocation.controller.js.patch` | `server/controllers/allocation.controller.js` |
| 19 | `attendance-risk-ml-contribution/server/controllers/auth.controller.js` | `attendance-risk-ml-contribution/patches/server/controllers/auth.controller.js.patch` | `server/controllers/auth.controller.js` |
| 20 | `attendance-risk-ml-contribution/server/controllers/module3.controller.js` | `attendance-risk-ml-contribution/patches/server/controllers/module3.controller.js.patch` | `server/controllers/module3.controller.js` |
| 21 | `attendance-risk-ml-contribution/server/middleware/auth.js` | `attendance-risk-ml-contribution/patches/server/middleware/auth.js.patch` | `server/middleware/auth.js` |
| 22 | `attendance-risk-ml-contribution/server/models/User.js` | `attendance-risk-ml-contribution/patches/server/models/User.js.patch` | `server/models/User.js` |
| 23 | `attendance-risk-ml-contribution/server/package-lock.json` | `attendance-risk-ml-contribution/patches/server/package-lock.json.patch` | `server/package-lock.json` |
| 24 | `attendance-risk-ml-contribution/server/package.json` | `attendance-risk-ml-contribution/patches/server/package.json.patch` | `server/package.json` |
| 25 | `attendance-risk-ml-contribution/server/seed/seed-demo.js` | `attendance-risk-ml-contribution/patches/server/seed/seed-demo.js.patch` | `server/seed/seed-demo.js` |
| 26 | `attendance-risk-ml-contribution/server/utils/jwt.js` | `attendance-risk-ml-contribution/patches/server/utils/jwt.js.patch` | `server/utils/jwt.js` |

- Integration guide: `attendance-risk-ml-contribution/INTEGRATION_GUIDE.md`
- Contribution manifest: `ML_CONTRIBUTION_MANIFEST.md`

---

## 6. Testing, Security & Git Verification Results

- **Standalone Verification in Isolated Worktree (`upstream/main` + Addition-Only Files):**
  - `pyright --pythonpath .../ml-service/.venv/Scripts/python.exe ml-service`: **`0 errors, 0 warnings, 0 informations`**
  - `pytest -v` in isolated `ml-service/`: **`12 passed, 0 failed`**
  - Standalone Node syntax (`node --check` on all `143` `.js` files in worktree `server/`) and pure unit assertions (`attendanceRecovery.service.js`, `riskEngine.service.js`): **Passed**
  - *Scope Distinction:* Express routes and React app routes in `Naveen2-G/edutrust` remain unwired on `feature/ml-risk-prediction` until the repository owner applies `attendance-risk-ml-contribution/INTEGRATION_GUIDE.md`.
- **Full Integrated Project Verification (Performed on Integrated Reference Copy `113aef5`):**
  - `cd server && npm run test:ml-comparison`: **6 passed, 0 failed**
  - `cd server && npm run test:risk`: **30 passed, 0 failed**
  - `cd server && npm run test:ml-fallback`: **5 passed, 0 failed**
  - `cd client && npm run build`: **Passed** (`1599 modules transformed` in `7.28s`)
- **Security & Exclusion Verification:**
  - Verified `.env`, credentials, API keys, `node_modules`, `.venv`, `__pycache__`, `.pytest_cache`, `dist`, logs, and temporary files are excluded; automated secret regex scan returned **`0 hits`**.
- **Git Verification (`git diff upstream/main HEAD`):**
  - Added files: `218` (`A`) | Modified: `0` | Deleted: `0` | Renamed: `0` | Removed lines: `0`.
