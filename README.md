# HealthML 2.0

HealthML provides educational classification, model evaluation, and aggregate dataset exploration. The app uses Next.js and Django with two versioned pipelines. [Production dashboard on Vercel](https://health-prediction-eta.vercel.app/) · [Production API on Render](https://healthml-v2-api.onrender.com)

## Local development

Use Python 3.11.9, Node.js 20.9 or later, and pnpm. On Windows PowerShell, start the API from the repository root.

```powershell
python -m venv Backend/.venv
Backend/.venv/Scripts/python.exe -m pip install -r Backend/requirements.txt
Set-Location Backend
.venv/Scripts/python.exe -B manage.py runserver 127.0.0.1:8000 --noreload
```

Start Next.js in a second terminal at the repository root.

```powershell
Set-Location Frontend
Copy-Item .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open the dashboard at [http://127.0.0.1:3000](http://127.0.0.1:3000). On Linux or macOS use `Backend/.venv/bin/python` for the virtual environment interpreter. Django accepts localhost and 127.0.0.1 by default. The `DJANGO_DEBUG` setting accepts `1` for local development. Django settings read environment variables from the process.

## Datasets and evaluation

| Dataset | Records | Partition sizes | Selected pipeline |
| --- | ---: | --- | --- |
| Lifestyle Health | 319,795 | 223,878 training, 48,014 validation, 47,903 held-out | LightGBM Advanced v2.0.0 |
| Chronic Kidney Disease | 400 | 320 training, 80 held-out | Soft Voting Ensemble v1.0.0 |

The lifestyle extract has 201,583 negative and 118,212 positive records. The binary target is reported history of heart disease, stroke, definite diabetes, asthma, kidney disease or skin cancer. Analytics are unweighted summaries of a self-reported, cross-sectional dataset. The classification describes reported history. Prospective disease risk and clinical diagnostic performance were outside this benchmark. [CDC BRFSS 2020](https://www.cdc.gov/brfss/annual_data/annual_2020.html) · [Personal Key Indicators of Heart Disease extract](https://www.kaggle.com/datasets/kamilpytlak/personal-key-indicators-of-heart-disease)

The kidney dataset has 250 CKD and 150 Non-CKD records. The deployed model uses 14 numerical and 10 categorical inputs. Specific gravity, albumin and sugar grades are encoded numerically in the pipeline. The original benchmark includes held-out rows with missing measurements. The API requires complete input. The small hospital dataset has no external clinical validation. [Rubini, Soundarapandian and Eswaran, 2015, UCI, CC BY 4.0](https://doi.org/10.24432/C5G020)

### Dataset attribution and distribution

- Kamil Pytlak’s *Personal Key Indicators of Heart Disease* data card lists CC0. HealthML uses the 2020 extract from CDC BRFSS, derives a composite target, and publishes a fitted pipeline and aggregate results. [Kaggle data card](https://www.kaggle.com/datasets/kamilpytlak/personal-key-indicators-of-heart-disease) · [CDC BRFSS 2020](https://www.cdc.gov/brfss/annual_data/annual_2020.html)
- The source for the kidney pipeline and aggregate results is *Chronic Kidney Disease* by L. Rubini, P. Soundarapandian, and P. Eswaran (2015), UCI Machine Learning Repository. HealthML normalizes categories, imputes missing values, and trains an ensemble from the source measurements. Retain the citation, license link, and description of these changes when redistributing derived artifacts. [UCI dataset](https://doi.org/10.24432/C5G020) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Both saved pipelines use median imputation and scaling for numerical features, and most-frequent imputation and one-hot encoding for categorical features. The kidney classifier averages the class scores from SVM, logistic regression, and Extra Trees with equal weights.

| Benchmark | Accuracy | Balanced accuracy | Precision | Recall | F1 | ROC-AUC | Average precision |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lifestyle validation | 70.94% | 66.10% | 64.91% | 47.31% | 0.5473 | 0.7451 | 0.6357 |
| Lifestyle held-out | 71.42% | 66.64% | 65.36% | 48.30% | 0.5555 | 0.7515 | 0.6442 |
| Kidney held-out | 100% | 100% | 100% | 100% | 1.0000 | 1.0000 | 1.0000 |

LightGBM won by validation average precision. Gradient Boosting had the highest validation accuracy. The export confirms that saved lifestyle groups do not cross the three partitions, verifies the raw row order against the processed records, and reproduces validation metrics before evaluating the unchanged test indices. The held-out matrix is `[[25655,4535],[9157,8556]]`, with a descriptive Wilson accuracy interval of 71.01%–71.82%. Clustering within the held-out split is not accounted for by this interval.

Kidney cross-validation accuracy was 100%. A model using only the missingness pattern achieved 81.56% in cross-validation, which indicates that measurement availability can carry label information. The held-out matrix is `[[30,0],[0,50]]`, with a Wilson accuracy interval of 95.42%–100%. The complete-input subset comprised 35 rows with 24 Non-CKD and 11 CKD. Its matrix was `[[24,0],[0,11]]`, with 100% accuracy and a Wilson interval of 90.11%–100%. Both matrices use actual classes as rows and predicted classes as columns, in Non-CKD then CKD order. The complete-input audit is descriptive and uses the same held-out split.

The versioned runtime bundles are under `Backend/myapp/ML/lifestyle/v2.0.0` and `Backend/myapp/ML/kidney/v1.0.0`. They include checksums, evaluation data, and precomputed aggregates. Both models are loaded on first inference and cached per worker. Training datasets and local candidate pipelines stay outside the deployed API.

### Reproduce the aggregate exports

Use the original local datasets, saved split archives, and candidate pipelines in the locations documented in `ML_Training/finalize_benchmarks.py`. This script uses saved artifacts and performs no fitting.

VS Code recovery restored 35 lifestyle and 40 kidney training cells. The recovered copies preserve the source code and exclude saved outputs and execution counts. The original empty notebook files and raw editor backups stay local. [Lifestyle notebook](ML_Training/recovered/HealthML_Local.ipynb) · [Kidney notebook](ML_Training/recovered/KidneyML_Local.ipynb)

```powershell
ML_Training/.venv/Scripts/python.exe -B ML_Training/finalize_benchmarks.py
```

`--model kidney` reproduces only the kidney audit and aggregates. `--model lifestyle` reproduces only the lifestyle release artifacts. For a fresh training virtual environment, install `ML_Training/requirements-training.txt` before reproducing the exports.

## API

All requests and responses use JSON. The prediction payload is a flat object keyed by feature names. The model info endpoint exposes the exact features, units, supported ranges and category codes. The frontend converts height and weight to BMI before sending lifestyle inputs. Numeric fields use JSON numbers, including specific gravity and urine grades.

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health/` | API process health |
| GET | `/api/models/` | Both versioned model schemas |
| GET | `/api/dashboard/` | Record counts, class distributions and benchmark summary |
| GET | `/api/{lifestyle,kidney}/model-info/` | Model schema, metadata and provenance |
| GET | `/api/{lifestyle,kidney}/metrics/` | Split, evaluation, comparison, confusion matrix and curves |
| GET | `/api/{lifestyle,kidney}/analytics/` | Counts, missing values and precomputed chart cohorts |
| POST | `/api/{lifestyle,kidney}/predict/` | Classification, positive-class model score on a 0–1 scale and version |

Prediction errors include a JSON `error` field with HTTP 400 for invalid input, 413 for oversized bodies, 415 for incorrect content type, or 503 if inference is unavailable. The public inference requests omit credentials and write no measurements to storage. CSRF protection remains active outside the two stateless POST handlers and the retired legacy handler.

`POST /api/predict/` returns 410. The legacy pickles are retained in the repository. The synthetic pipeline depends on an older scikit-learn internal type and the RFC pickle requires imbalanced-learn. Existing clients should migrate to a versioned model endpoint with its published input schema.

## Verification

```powershell
# From Backend
.venv/Scripts/python.exe -B manage.py test -v 2

# From Frontend with NEXT_PUBLIC_API_URL set to the local backend
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright install chromium
$env:HEALTHML_PYTHON = (Resolve-Path '../Backend/.venv/Scripts/python.exe').Path
pnpm test:e2e
```

Set `HEALTHML_BROWSER=chrome` to use an installed Chrome browser. The integration suite starts a local Django API and serves the production Next.js build. It checks both model requests, artifact-backed confusion matrices, all cohort charts, layouts, navigation, theme switching, and the offline state.

## Deployment

The Render blueprint defines a separate `healthml-v2-api` service on `feature/healthml-v2` with manual deployments and a generated `DJANGO_SECRET_KEY`. Set `DJANGO_CORS_ORIGINS` to the exact frontend origin or a comma-separated list of origins. Render supplies `RENDER`, `RENDER_EXTERNAL_HOSTNAME` and `PORT`. Set `DJANGO_ALLOWED_HOSTS` for any custom hostnames. `DJANGO_ENV=production` disables debug and enables HTTPS redirection outside the health check. [Render blueprint reference](https://render.com/docs/blueprint-spec)

The blueprint sets `DJANGO_HSTS_SECONDS=3600`. Django returns `Strict-Transport-Security: max-age=3600` on production requests marked HTTPS by Render’s proxy. Verify the header on the deployed health and API routes before increasing the duration to `31536000`. HSTS applies to the API hostname. Include subdomains or preload only after verifying HTTPS coverage for the entire domain. If another edge supplies HSTS, set `DJANGO_HSTS_SECONDS=0` and verify the edge's header instead. [Django HSTS guidance](https://docs.djangoproject.com/en/5.2/ref/middleware/#http-strict-transport-security)

The build and start commands run from `Backend`. Prediction and health routes use no database or Django static assets. The service build requires zero migrations, static collection, raw datasets, or training notebooks.

```sh
python -m pip install -r requirements.txt
gunicorn Backend.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 2
```

Set the Vercel project root to `Frontend` and build with `NEXT_PUBLIC_API_URL` set to `https://healthml-v2-api.onrender.com`. Rebuild when the public API URL changes. After deployment, check `/api/health/` and both prediction endpoints.

For branch previews, configure `NEXT_PUBLIC_API_URL` in Vercel under **Settings → Environment Variables**. Select **Preview** and scope it to `feature/healthml-v2`. Use the intended preview API origin and include the resulting Vercel preview origin in that API's `DJANGO_CORS_ORIGINS`. Environment variable changes take effect on the next deployment. [Vercel preview environment variables](https://vercel.com/docs/environment-variables#preview-environment-variables)
