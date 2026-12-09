from pathlib import Path

from .fields import KIDNEY_FIELDS
from .model_service import ModelService


MODEL_VERSION = "1.0.0"
MODEL_DIR = Path(__file__).resolve().parent / "kidney" / f"v{MODEL_VERSION}"
MODEL_PATH = MODEL_DIR / "kidney_model.joblib"
METADATA_PATH = MODEL_DIR / "model_metadata.json"
EVALUATION_PATH = MODEL_DIR / "final_evaluation.json"

service = ModelService(
    MODEL_DIR,
    "kidney",
    KIDNEY_FIELDS,
    {
        "source": "UCI Chronic Kidney Disease dataset · Rubini, Soundarapandian and Eswaran (2015), CC BY 4.0",
        "source_url": "https://doi.org/10.24432/C5G020",
        "target": "The annotated CKD versus Non-CKD class in the source dataset.",
        "limitations": "Small hospital dataset with substantial missingness and no external clinical validation. Specific gravity and urine grades are ordered numerical inputs in the deployed pipeline.",
        "preprocessing": "Median imputation and standardization for numerical values. Most-frequent imputation and one-hot encoding for categories. The prediction form requires complete input.",
    },
    ["Support Vector Machine", "Logistic Regression", "Extra Trees Classifier"],
)


def load_metadata():
    return service.metadata


def load_evaluation():
    return service.evaluation


def load_model():
    return service.load_model()


def validate_input(data):
    return service.validate(data)


def predict_kidney(data):
    result = service.predict(data)
    return {**result, "ckd_score": round(result["score"] * 100, 2),
            "non_ckd_score": round((1 - result["score"]) * 100, 2)}


def model_information():
    return service.model_information


def model_performance():
    return service.evaluation
