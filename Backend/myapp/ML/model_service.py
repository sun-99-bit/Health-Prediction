import hashlib
import io
import json
import math
from functools import cached_property
from threading import Lock

import joblib
import pandas as pd


class InvalidInput(ValueError):
    pass


class ModelService:
    def __init__(self, directory, slug, fields, dataset, components):
        self.directory = directory
        self.slug = slug
        self.fields = fields
        self.dataset = dataset
        self.components = components
        self._model = None
        self._model_lock = Lock()

    def read(self, filename):
        return json.loads((self.directory / filename).read_text(encoding="utf-8"))

    @cached_property
    def metadata(self):
        return self.read("model_metadata.json")

    @cached_property
    def model_information(self):
        metadata = self.metadata
        schema = [{**field, "options": metadata["categories"].get(field["name"], field["options"])}
                  for field in self.fields]
        if {field["name"] for field in schema} != set(metadata["features"]) or len(schema) != len(metadata["features"]):
            raise RuntimeError("Input schema differs from the model feature list")
        return {**metadata, "id": self.slug, "field_schema": schema, "dataset_info": self.dataset,
                "components": self.components}

    @cached_property
    def evaluation(self):
        evaluation = self.read("final_evaluation.json")
        if self.slug == "kidney":
            evaluation.update(self.read("benchmark_details.json"))
        return evaluation

    @cached_property
    def analytics(self):
        return self.read("analytics.json")

    def load_model(self):
        if self._model is not None:
            return self._model
        with self._model_lock:
            if self._model is None:
                data = (self.directory / f"{self.slug}_model.joblib").read_bytes()
                if hashlib.sha256(data).hexdigest() != self.metadata["model_sha256"]:
                    raise RuntimeError("Model checksum mismatch")
                model = joblib.load(io.BytesIO(data))
                if list(model.feature_names_in_) != self.metadata["features"] or list(model.classes_) != [0, 1]:
                    raise RuntimeError("Model feature order or class order differs from metadata")
                estimator = model.named_steps["model"]
                if self.slug == "kidney":
                    estimator.named_estimators_["extra"].n_jobs = 1
                else:
                    estimator.n_jobs = 1
                self._model = model
        return self._model

    def validate(self, data):
        if not isinstance(data, dict):
            raise InvalidInput("The request body must be a JSON object.")
        features = self.metadata["features"]
        missing = [key for key in features if key not in data]
        if missing:
            raise InvalidInput(f"Missing fields: {', '.join(missing)}.")
        if set(data) - set(features):
            raise InvalidInput("The request contains unsupported fields.")
        numeric = self.metadata["numeric_features"]
        values = {}
        for field in self.model_information["field_schema"]:
            name = field["name"]
            label = field["label"]
            value = data[name]
            options = field["options"]
            if name in numeric:
                if type(value) not in (int, float) or abs(value) > 1e10 or not math.isfinite(value):
                    raise InvalidInput(f"{label} must be a finite JSON number.")
                if options is None:
                    if not field["minimum"] <= value <= field["maximum"]:
                        unit = field["unit"]
                        raise InvalidInput(f"{label} must be between {field['minimum']} and {field['maximum']} {unit}.")
                    if field["integer"] and value != int(value):
                        raise InvalidInput(f"{label} must be a whole number.")
                values[name] = float(value)
            else:
                if not isinstance(value, str):
                    raise InvalidInput(f"{label} must be a category.")
                values[name] = value
            if options is not None and value not in options:
                raise InvalidInput(f"{label} has an unsupported value.")
        return pd.DataFrame([values], columns=features)

    def predict(self, data):
        frame = self.validate(data)
        model = self.load_model()
        prediction = int(model.predict(frame)[0])
        score = float(model.predict_proba(frame)[0, 1])
        if not 0 <= score <= 1:
            raise RuntimeError("Invalid model score")
        return {"success": True, "prediction": prediction, "classification": self.metadata["classes"][str(prediction)],
                "score": score, "score_class": self.metadata["classes"]["1"], "model_name": self.metadata["model_name"],
                "model_version": self.metadata["model_version"], "disclaimer": self.metadata["disclaimer"]}
