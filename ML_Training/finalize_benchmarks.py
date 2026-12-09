"""Evaluate saved pipelines and export aggregate artifacts. No estimators are fitted."""

import argparse
import hashlib
import json
import math
import platform
import shutil
from importlib.metadata import version
from pathlib import Path

import joblib
import matplotlib
import numpy as np
import pandas as pd
from sklearn import metrics as sk

matplotlib.use("Agg")
import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parent
DATA = ROOT / "dataset"
MODELS = ROOT.parent / "Backend/myapp/ML"
RESULTS = ROOT / "results"
LIFESTYLE = MODELS / "lifestyle/v2.0.0"
KIDNEY = MODELS / "kidney/v1.0.0"
LIFESTYLE_TARGET = ["HeartDisease", "Stroke", "Diabetic", "Asthma", "KidneyDisease", "SkinCancer"]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(folder, filename, data):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / filename).write_text(json.dumps(data, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def verify(condition, message):
    if not condition:
        raise ValueError(message)


def splits(path, expected, records, groups=None):
    with np.load(path) as archive:
        indices = {name: archive[name] for name in expected}
    verify({name: len(values) for name, values in indices.items()} == expected, "Unexpected split sizes")
    verify(np.array_equal(np.sort(np.concatenate(list(indices.values()))), np.arange(records)),
           "Split indices must partition the original rows")
    if groups is not None:
        seen = set()
        for values in indices.values():
            current = set(groups.iloc[values])
            verify(seen.isdisjoint(current), "A record group spans multiple partitions")
            seen.update(current)
    return indices


def assess(model, frame, target):
    predicted = model.predict(frame)
    scores = model.predict_proba(frame)[:, list(model.classes_).index(1)]
    both_classes = target.nunique() == 2
    matrix = sk.confusion_matrix(target, predicted, labels=[0, 1]).tolist()
    return {
        "confusion_matrix": matrix,
        "test_metrics": {
            "accuracy": sk.accuracy_score(target, predicted),
            "balanced_accuracy": sk.balanced_accuracy_score(target, predicted) if both_classes else None,
            "precision": sk.precision_score(target, predicted, zero_division=np.nan),
            "recall": sk.recall_score(target, predicted, zero_division=np.nan),
            "f1": sk.f1_score(target, predicted, zero_division=np.nan),
            "roc_auc": sk.roc_auc_score(target, scores) if both_classes else None,
            "average_precision": sk.average_precision_score(target, scores) if both_classes else None,
        },
    }, predicted, scores


def json_metrics(values):
    return {key: value if value is not None and math.isfinite(value) else None for key, value in values.items()}


def wilson(correct, total):
    z = 1.959963984540054
    p = correct / total
    factor = 1 + z**2 / total
    center = (p + z**2 / (2 * total)) / factor
    margin = z * math.sqrt(p * (1 - p) / total + z**2 / (4 * total**2)) / factor
    return {"lower": max(0, center - margin), "upper": min(1, center + margin)}


def curve_points(x, y):
    # Export bounded chart data without per-record decision thresholds.
    indices = np.linspace(0, len(x) - 1, min(len(x), 501), dtype=int)
    return [{"x": float(x[i]), "y": float(y[i])} for i in indices]


def curves(target, scores):
    fpr, tpr, _ = sk.roc_curve(target, scores)
    precision, recall, _ = sk.precision_recall_curve(target, scores, drop_intermediate=True)
    return {"roc": curve_points(fpr, tpr), "precision_recall": curve_points(recall[::-1], precision[::-1])}


def counts(series, labels=None):
    frequencies = series.value_counts()
    order = list(labels) if labels else sorted(frequencies.index)
    return [{"label": str(labels[key] if labels else key), "value": int(frequencies.get(key, 0))} for key in order]


def distribution(series, edges):
    values, _ = np.histogram(series.dropna(), bins=edges)
    return [{"label": f"{left:g}–{right:g}" if np.isfinite(right) else f"{left:g}+", "value": int(value)}
            for left, right, value in zip(edges, edges[1:], values)]


def chart(title, rows, unit="count"):
    return {"title": title, "unit": unit, "rows": rows}


def prevalence(frame, column):
    summary = frame.groupby(column)["target"].agg(["mean", "size"])
    return [{"label": str(key), "value": float(row["mean"] * 100), "total": int(row["size"])}
            for key, row in summary.iterrows()]


def analytics(frame, target, labels, features, cohorts):
    return {
        "records": len(frame),
        "original_columns": len(frame.columns),
        "class_distribution": counts(target, labels),
        "missing_values": [{"label": name, "value": int(frame[name].isna().sum())} for name in features],
        "cohorts": cohorts,
    }


def lifestyle_analytics(frame, target, labels, features):
    cohorts = []
    for label, selection in [("All records", frame.index == frame.index),
                             ("Female", frame.Sex.eq("Female")), ("Male", frame.Sex.eq("Male"))]:
        part = frame.loc[selection].assign(target=target.loc[selection])
        charts = [chart(title, prevalence(part, name), "percent") for name, title in [
            ("AgeCategory", "Reported condition prevalence by age"),
            ("Smoking", "Reported condition prevalence by smoking history"),
            ("PhysicalActivity", "Reported condition prevalence by physical activity"),
        ]]
        charts.extend([
            chart("BMI distribution (kg/m²)", distribution(part.BMI, [0, 18.5, 25, 30, 35, 40, 50, np.inf])),
            chart("Sleep duration (hours)", counts(part.SleepTime)),
            chart("General health", counts(part.GenHealth)),
            chart("Poor physical health days", counts(part.PhysicalHealth)),
            chart("Poor mental health days", counts(part.MentalHealth)),
        ])
        cohorts.append({"label": label, "records": len(part), "charts": charts})
    return analytics(frame, target, labels, features, cohorts)


def kidney_analytics(frame, target, labels, features):
    cohorts = []
    for label, selection in [("All records", target.notna()), ("CKD", target.eq(1)), ("Non-CKD", target.eq(0))]:
        part = frame.loc[selection]
        charts = [
            chart("Class distribution", counts(target.loc[selection], labels)),
            chart("Missing laboratory and urine measurements", [
                {"label": name, "value": int(part[name].isna().sum())}
                for name in ["sg", "al", "su", "rbc", "pc", "pcc", "ba", "bgr", "bu", "sc", "sod", "pot",
                             "hemo", "pcv", "wc", "rc"]
            ]),
            chart("Age (years)", distribution(part.age, [0, 18, 30, 45, 60, 75, np.inf])),
            chart("Serum creatinine (mg/dL)", distribution(part.sc, [0, 1, 2, 4, 8, 16, np.inf])),
            chart("Blood urea (mg/dL)", distribution(part.bu, [0, 20, 40, 80, 160, 320, np.inf])),
            chart("Haemoglobin (g/dL)", distribution(part.hemo, [0, 5, 8, 11, 14, 17, np.inf])),
            chart("Urine albumin grade", counts(part.al)),
        ]
        cohorts.append({"label": label, "records": len(part), "charts": charts})
    return analytics(frame, target, labels, features, cohorts)


def export_lifestyle():
    # Lock the winner using validation average precision before accessing test labels.
    comparison = pd.read_csv(RESULTS / "advanced_model_comparison.csv")
    winner = comparison.loc[comparison.average_precision.idxmax()].to_dict()
    candidate = ROOT / "models/advanced" / (winner["model"].lower().replace(" ", "_") + ".joblib")
    model = joblib.load(candidate)
    features = model.feature_names_in_.tolist()
    preprocess = model.named_steps["preprocessing"]
    numeric = [column for _, _, columns in preprocess.transformers_ for column in columns if column in features[:4]]
    verify(numeric == features[:4] and list(model.classes_) == [0, 1], "Unexpected lifestyle pipeline schema")
    categorical = features[4:]

    dataset_path = DATA / "raw/heart_2020_cleaned.csv"
    split_path = DATA / "processed/dataset_split_indices.npz"
    frame = pd.read_csv(dataset_path)
    target = frame[LIFESTYLE_TARGET].eq("Yes").any(axis=1).astype(int)
    processed = pd.read_csv(DATA / "processed/healthml_processed.csv")
    verify(processed.Chronic_Disease.equals(target) and processed.drop(columns="Chronic_Disease").equals(
        frame[processed.columns[:-1]]), "Raw rows or target differ from the saved processed dataset")
    groups = pd.read_csv(DATA / "processed/record_groups.csv", index_col=0).record_group
    verify(groups.index.equals(frame.index) and groups.notna().all(), "Record-group rows do not align")
    split_summary = pd.read_csv(RESULTS / "dataset_split_summary.csv").set_index("Dataset")
    expected = {key: int(split_summary.loc[name, "Records"])
                for key, name in [("train_idx", "Training"), ("val_idx", "Validation"), ("test_idx", "Testing")]}
    split = splits(split_path, expected, len(frame), groups)
    valid = split["val_idx"]
    validation, _, _ = assess(model, frame.iloc[valid][features], target.iloc[valid])
    verify(all(math.isclose(value, winner[key], abs_tol=1e-10)
               for key, value in validation["test_metrics"].items()), "Saved lifestyle validation metrics could not be reproduced")

    test = split["test_idx"]
    y = target.iloc[test]
    evaluation, predicted, scores = assess(model, frame.iloc[test][features], y)
    labels = {0: "No selected condition reported", 1: "At least one selected condition reported"}
    correct = int((predicted == y).sum())
    evaluation.update({
        "model_name": winner["model"],
        "training_samples": len(split["train_idx"]),
        "validation_samples": len(valid),
        "testing_samples": len(test),
        "correct_predictions": correct,
        "incorrect_predictions": len(test) - correct,
        "accuracy_confidence_interval": wilson(correct, len(test)),
        "validation_metrics": validation["test_metrics"],
        "curves": curves(y, scores),
        "comparison": comparison.to_dict(orient="records"),
        "comparison_stage": "Validation",
        "selection_criterion": "Highest validation average precision among advanced candidates",
        "split_method": "Saved group-disjoint train, validation and test partitions in original row order.",
        "training_seconds": winner["training_seconds"],
    })
    metadata = {
        "model_name": winner["model"],
        "model_type": "LightGBM classifier",
        "model_version": "2.0.0",
        "dataset": "Lifestyle Health Dataset",
        "dataset_records": len(frame),
        "input_features": len(features),
        "features": features,
        "numeric_features": numeric,
        "categorical_features": categorical,
        "categories": {name: sorted(frame.iloc[split["train_idx"]][name].unique().tolist()) for name in categorical},
        "classes": labels,
        "model_size_mb": round(candidate.stat().st_size / 1024**2, 3),
        "model_sha256": digest(candidate),
        "dataset_sha256": digest(dataset_path),
        "split_sha256": digest(split_path),
        "python_version": platform.python_version(),
        "dependencies": {name: version(name) for name in
                         ["scikit-learn", "numpy", "pandas", "scipy", "joblib", "threadpoolctl", "lightgbm"]},
        "disclaimer": "Educational classification of reported condition history. The score has no validated prospective or diagnostic interpretation.",
    }
    LIFESTYLE.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(candidate, LIFESTYLE / "lifestyle_model.joblib")
    save(LIFESTYLE, "model_metadata.json", metadata)
    save(LIFESTYLE, "final_evaluation.json", evaluation)
    save(LIFESTYLE, "analytics.json", lifestyle_analytics(frame, target, labels, features))

    report = sk.classification_report(y, predicted, labels=[0, 1], target_names=list(labels.values()), output_dict=True)
    pd.DataFrame(report).transpose().to_csv(LIFESTYLE / "classification_report.csv")
    display = sk.ConfusionMatrixDisplay(np.array(evaluation["confusion_matrix"]), display_labels=["Negative", "Positive"])
    display.plot(cmap="Blues", colorbar=False, values_format="d")
    display.figure_.savefig(LIFESTYLE / "final_confusion_matrix.png", dpi=140, bbox_inches="tight")
    plt.close(display.figure_)
    importance = model.named_steps["model"].feature_importances_
    transformed = preprocess.get_feature_names_out()
    save(LIFESTYLE, "feature_importance.json", {
        "importance_type": model.named_steps["model"].importance_type,
        "transformed_features": [{"feature": name, "importance": int(value)}
                                 for name, value in zip(transformed, importance, strict=True)],
    })
    print("Lifestyle validation reproduced. Held-out metrics:", evaluation["test_metrics"])


def audit_kidney():
    metadata = read(KIDNEY / "model_metadata.json")
    baseline = read(KIDNEY / "final_evaluation.json")
    model_path = KIDNEY / "kidney_model.joblib"
    dataset_path = DATA / "kidney/kidney_disease.csv"
    split_path = DATA / "kidney/kidney_split_indices.npz"
    verify(digest(dataset_path) == metadata["dataset_sha256"], "Kidney dataset checksum mismatch")
    verify(digest(model_path) == metadata["model_sha256"], "Kidney model checksum mismatch")
    model = joblib.load(model_path)
    model.named_steps["model"].named_estimators_["extra"].n_jobs = 1
    features = metadata["features"]
    verify(model.feature_names_in_.tolist() == features and list(model.classes_) == [0, 1],
           "Unexpected kidney pipeline schema")
    frame = pd.read_csv(dataset_path, na_values=["?"])
    for name in metadata["numeric_features"]:
        frame[name] = pd.to_numeric(frame[name].astype("string").str.strip(), errors="coerce").astype(float)
    for name in metadata["categorical_features"]:
        frame[name] = frame[name].astype("string").str.strip().str.lower().replace({"?": pd.NA, "": pd.NA})
        verify(set(frame[name].dropna()).issubset(metadata["categories"][name]), f"Unexpected category for {name}")
        # Match sklearn's missing-value sentinel and the original object-dtype presentation.
        frame[name] = frame[name].to_numpy(dtype=object, na_value=np.nan)
    target = frame.classification.astype("string").str.strip().map({"notckd": 0, "ckd": 1})
    verify(target.notna().all(), "Unrecognized kidney target")
    labels = {int(key): label for key, label in metadata["classes"].items()}
    split = splits(split_path, {"train_idx": baseline["training_samples"], "test_idx": baseline["testing_samples"]}, len(frame))
    test = split["test_idx"]
    x = frame.iloc[test][features]
    y = target.iloc[test]
    evaluation, _, scores = assess(model, x, y)
    verify(evaluation["confusion_matrix"] == baseline["confusion_matrix"] and
           all(math.isclose(value, baseline["test_metrics"][key], abs_tol=1e-10)
               for key, value in evaluation["test_metrics"].items()), "Original kidney benchmark could not be reproduced")
    complete = x.notna().all(axis=1)
    complete_y = y.loc[complete]
    audit = {"samples": int(complete.sum()), "class_distribution": counts(complete_y, labels),
             "limitation": "Small descriptive subset of the same held-out split. External clinical performance remains unknown."}
    if audit["samples"]:
        audit_result, _, _ = assess(model, x.loc[complete], complete_y)
        audit_result["test_metrics"] = json_metrics(audit_result["test_metrics"])
        audit.update(audit_result)
        matrix = audit["confusion_matrix"]
        audit["accuracy_confidence_interval"] = wilson(matrix[0][0] + matrix[1][1], audit["samples"])
    if complete_y.nunique() < 2:
        audit["limitation"] += " At least one class is absent, which prevents measuring class separation."

    save(KIDNEY, "benchmark_details.json", {
        "curves": curves(y, scores),
        "comparison": pd.read_csv(RESULTS / "kidney/final_model_comparison.csv").to_dict(orient="records"),
        "comparison_stage": "Cross-validation",
        "selection_criterion": "Cross-validation comparison on the training partition",
        "split_method": "Saved 320-row training and 80-row held-out partitions.",
        "split_sha256": digest(split_path),
        "complete_input_audit": audit,
    })
    save(KIDNEY, "analytics.json", kidney_analytics(frame, target, labels, features))
    print("Kidney complete-input audit:", audit)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=["lifestyle", "kidney"])
    selected = parser.parse_args().model
    if selected != "kidney":
        export_lifestyle()
    if selected != "lifestyle":
        audit_kidney()
