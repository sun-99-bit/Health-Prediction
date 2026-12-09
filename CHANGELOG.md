# Changelog

## Unreleased

- Updated the runtime to Django 5.2.20 and Next.js 16.5.1. Addressed frontend dependency advisories with targeted updates and removal of unused packages.
- Enabled production HSTS for the Render API hostname and pinned the blueprint to the feature branch.
- Corrected bar chart axis rendering and added regression coverage for axes and nonzero bars.
- Recovered the original lifestyle and kidney training code from VS Code backups and excluded saved notebook outputs.

## 2.0.0

- Exported the saved LightGBM lifestyle pipeline with independent held-out evaluation, feature importances, and aggregate analytics.
- Integrated the locked kidney ensemble and reproduced the holdout benchmark. Added a complete-input audit, class distributions, missingness summaries, and curve points.
- Added Django model information, evaluation, analytics, and stateless prediction APIs with strict validation and checksum verification.
- Replaced the synthetic dashboard with dataset views, benchmark comparisons, and separate lifestyle and kidney input forms. Retained the teal theme, dark sidebar, and dark mode.
- Retired the legacy synthetic prediction route with HTTP 410 and retained both historical pickle files.
- Added backend tests, browser integration checks, environment examples, and a separate Render blueprint.
