import json
from functools import wraps

from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

from .ML import kidney_service, lifestyle_service
from .ML.model_service import InvalidInput


MODELS = {"lifestyle": lifestyle_service.service, "kidney": kidney_service.service}


def error(message, status):
    return JsonResponse({"error": message}, status=status)


def endpoint(method):
    def wrap(view):
        @wraps(view)
        def dispatch(request, *args, **kwargs):
            if request.method != method:
                response = error(f"Use {method} for this endpoint.", 405)
                response["Allow"] = method
                return response
            try:
                response = view(request, *args, **kwargs)
            except InvalidInput as exc:
                response = error(str(exc), 400)
            except RequestDataTooBig:
                response = error("The request body is too large.", 413)
            except Exception:
                response = error("The model service is temporarily unavailable.", 503)
            response["Cache-Control"] = "no-store"
            return response
        return dispatch
    return wrap


def json_object(pairs):
    result = {}
    for name, value in pairs:
        if name in result:
            raise ValueError("Duplicate JSON key")
        result[name] = value
    return result


def invalid_constant(_value):
    raise ValueError("Invalid JSON constant")


@endpoint("GET")
def health(_request):
    return JsonResponse({"status": "ok"})


@endpoint("GET")
def models(_request):
    return JsonResponse({"models": [service.model_information for service in MODELS.values()]})


@endpoint("GET")
def model_data(_request, model, resource):
    return JsonResponse(getattr(MODELS[model], resource))


@endpoint("GET")
def dashboard(_request):
    summaries = []
    for service in MODELS.values():
        evaluation = service.evaluation
        summaries.append({
            "metadata": service.model_information,
            "class_distribution": service.analytics["class_distribution"],
            "validation_accuracy": evaluation.get("validation_metrics", {}).get("accuracy"),
            "cross_validation_accuracy": evaluation.get("cross_validation_accuracy"),
            "testing_accuracy": evaluation["test_metrics"]["accuracy"],
            "testing_samples": evaluation["testing_samples"],
        })
    return JsonResponse({"dataset_count": len(summaries), "model_count": len(summaries), "models": summaries,
                         "record_count": sum(item["metadata"]["dataset_records"] for item in summaries)})


# Public inference has no cookie/session authentication and performs no database writes.
@csrf_exempt
@endpoint("POST")
def predict(request, model):
    body = request.body
    if not body:
        return error("Provide a JSON object with your measurements.", 400)
    if request.content_type != "application/json":
        return error("Content-Type must be application/json.", 415)
    if len(body) > 8192:
        return error("The request body is too large.", 413)
    try:
        data = json.loads(body.decode("utf-8"), object_pairs_hook=json_object, parse_constant=invalid_constant)
    except (ValueError, RecursionError):
        return error("Provide valid JSON with unique field names and finite numbers.", 400)
    action = kidney_service.predict_kidney if model == "kidney" else MODELS[model].predict
    return JsonResponse(action(data))


@csrf_exempt
@endpoint("POST")
def health_predict(_request):
    return error("The legacy prediction endpoint is retired. Use /api/lifestyle/predict/.", 410)
