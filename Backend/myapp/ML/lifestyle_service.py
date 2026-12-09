from pathlib import Path

from .fields import LIFESTYLE_FIELDS
from .model_service import ModelService


service = ModelService(
    Path(__file__).resolve().parent / "lifestyle/v2.0.0",
    "lifestyle",
    LIFESTYLE_FIELDS,
    {
        "source": "CDC BRFSS 2020 · Personal Key Indicators of Heart Disease (cleaned extract)",
        "source_url": "https://www.cdc.gov/brfss/annual_data/annual_2020.html",
        "target": "Chronic_Disease identifies self-reported history of at least one of six selected conditions: heart disease, stroke, definite diabetes, asthma, kidney disease or skin cancer.",
        "limitations": "The data are self-reported and cross-sectional. Reported-condition prevalence is an unweighted summary of this extract. The model describes reported history and has no validated prospective interpretation.",
        "preprocessing": "Median imputation and standardization for numerical values. Most-frequent imputation and one-hot encoding for categories.",
    },
    ["LightGBM"],
)
