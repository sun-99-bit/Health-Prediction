# Changelog

## 2.0.0

- Exported the saved LightGBM lifestyle pipeline with independent held-out evaluation, feature importances, and aggregate analytics.
- Integrated the locked kidney ensemble and reproduced the holdout benchmark. Added a complete-input audit, class distributions, missingness summaries, and curve points.
- Added Django model information, evaluation, analytics, and stateless prediction APIs with strict validation and checksum verification.
- Replaced the synthetic dashboard with dataset views, benchmark comparisons, and separate lifestyle and kidney input forms. Retained the teal theme, dark sidebar, and dark mode.
- Retired the legacy synthetic prediction route with HTTP 410 and retained both historical pickle files.
- Added backend tests, browser integration checks, environment examples, and a separate Render blueprint.
