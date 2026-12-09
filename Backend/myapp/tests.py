import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.test import Client, SimpleTestCase

from .ML import kidney_service, lifestyle_service
from .ML.model_service import ModelService


# Independently constructed examples for testing the API contract.
LIFESTYLE = {
    "BMI": 24.5, "SleepTime": 7, "PhysicalHealth": 1, "MentalHealth": 2, "AgeCategory": "35-39",
    "Sex": "Female", "Smoking": "No", "AlcoholDrinking": "No", "PhysicalActivity": "Yes",
    "DiffWalking": "No", "GenHealth": "Good",
}
KIDNEY = {
    "age": 45, "bp": 75, "sg": 1.020, "al": 0, "su": 0, "rbc": "normal", "pc": "normal",
    "pcc": "notpresent", "ba": "notpresent", "bgr": 112, "bu": 32, "sc": 0.9, "sod": 140, "pot": 4.2,
    "hemo": 13.8, "pcv": 42, "wc": 7600, "rc": 4.7, "htn": "no", "dm": "no", "cad": "no",
    "appet": "good", "pe": "no", "ane": "no",
}


class ModelTests(SimpleTestCase):
    def test_models_cache_and_feature_order(self):
        for service in (kidney_service.service, lifestyle_service.service):
            with self.subTest(model=service.slug):
                model = service.load_model()
                self.assertIs(model, service.load_model())
                self.assertEqual(list(model.feature_names_in_), service.metadata["features"])
                self.assertEqual(list(model.classes_), [0, 1])

    def test_invalid_checksum_rejected_before_deserialization(self):
        with TemporaryDirectory() as path:
            directory = Path(path)
            (directory / "kidney_model.joblib").write_bytes(b"untrusted")
            (directory / "model_metadata.json").write_text('{"model_sha256":"invalid"}', encoding="utf-8")
            service = ModelService(directory, "kidney", [], {}, [])
            with patch("myapp.ML.model_service.joblib.load") as load:
                with self.assertRaisesRegex(RuntimeError, "checksum"):
                    service.load_model()
                load.assert_not_called()


class ApiTests(SimpleTestCase):
    def post_sample(self, name, body):
        return self.client.post(f"/api/{name}/predict/", body, content_type="application/json")

    def test_health_models_dashboard(self):
        self.assertEqual(self.client.get("/api/health/").json(), {"status": "ok"})
        self.assertEqual(len(self.client.get("/api/models/").json()["models"]), 2)
        dashboard = self.client.get("/api/dashboard/").json()
        self.assertEqual(dashboard["record_count"], sum(entry["metadata"]["dataset_records"] for entry in dashboard["models"]))
        self.assertEqual(dashboard["model_count"], 2)

    def test_metadata_metrics_and_analytics_match_artifacts(self):
        for service in (kidney_service.service, lifestyle_service.service):
            with self.subTest(model=service.slug):
                prefix = f"/api/{service.slug}/"
                metadata = self.client.get(prefix + "model-info/").json()
                evaluation = self.client.get(prefix + "metrics/").json()
                analytics = self.client.get(prefix + "analytics/").json()
                matrix = service.read("final_evaluation.json")["confusion_matrix"]
                self.assertEqual(metadata["features"], service.metadata["features"])
                self.assertEqual(evaluation["confusion_matrix"], matrix)
                self.assertEqual(sum(map(sum, matrix)), evaluation["testing_samples"])
                self.assertEqual(analytics, service.read("analytics.json"))
                self.assertTrue(evaluation["curves"]["roc"])
                self.assertTrue(evaluation["curves"]["precision_recall"])

    def test_valid_predictions(self):
        for name, fixture in [("lifestyle", LIFESTYLE), ("kidney", KIDNEY)]:
            with self.subTest(model=name):
                response = self.post_sample(name, fixture)
                self.assertEqual(response.status_code, 200, response.content)
                result = response.json()
                self.assertIn(result["prediction"], (0, 1))
                self.assertGreaterEqual(result["score"], 0)
                self.assertLessEqual(result["score"], 1)
                self.assertEqual(response["Cache-Control"], "no-store")

    def test_invalid_inputs(self):
        for name, fixture, numeric, category in [
            ("lifestyle", LIFESTYLE, "BMI", "GenHealth"),
            ("kidney", KIDNEY, "sc", "rbc"),
        ]:
            incomplete = {key: value for key, value in fixture.items() if key != numeric}
            for body in [
                {}, "null", "[]", "", "{", incomplete, {**fixture, "extra": 1}, {**fixture, category: "unsupported"},
                {**fixture, numeric: "12"}, {**fixture, numeric: True}, {**fixture, numeric: None},
                {**fixture, numeric: -1}, {**fixture, numeric: 10**500}, {**fixture, numeric: float("nan")},
                {**fixture, numeric: float("inf")}, '{"x":1,"x":2}', '{"v":1e1000}',
            ]:
                with self.subTest(model=name, body=body):
                    self.assertEqual(self.post_sample(name, body).status_code, 400)
        self.assertEqual(self.post_sample("kidney", {**KIDNEY, "sg": 1.03}).status_code, 400)
        self.assertEqual(self.post_sample("lifestyle", {**LIFESTYLE, "MentalHealth": 1.5}).status_code, 400)

    def test_method_content_type_size_and_legacy_errors(self):
        response = self.client.get("/api/kidney/predict/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")
        self.assertEqual(self.client.post("/api/kidney/predict/", "text", content_type="text/plain").status_code, 415)
        self.assertEqual(self.post_sample("kidney", " " * 8193).status_code, 413)
        self.assertEqual(self.client.post("/api/predict/").status_code, 410)

    def test_prediction_failure_hides_internals(self):
        with patch.object(kidney_service.service, "load_model", side_effect=ValueError("private internal detail")):
            response = self.post_sample("kidney", KIDNEY)
        self.assertEqual(response.status_code, 503)
        self.assertNotIn(b"private", response.content)

    def test_cors_and_stateless_prediction(self):
        client = Client(enforce_csrf_checks=True)
        response = client.options("/api/lifestyle/predict/", headers={
            "origin": "http://localhost:3000", "access-control-request-method": "POST",
            "access-control-request-headers": "content-type",
        })
        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:3000")
        response = client.post("/api/lifestyle/predict/", json.dumps(LIFESTYLE), content_type="application/json")
        self.assertEqual(response.status_code, 200)
