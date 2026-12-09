from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health, name="health"),
    path("models/", views.models, name="models"),
    path("dashboard/", views.dashboard, name="dashboard"),
    path("predict/", views.health_predict, name="health_predict"),
]

for model in views.MODELS:
    urlpatterns.append(path(f"{model}/predict/", views.predict, {"model": model}, name=f"{model}-predict"))
    for route, resource in [("model-info", "model_information"), ("metrics", "evaluation"), ("analytics", "analytics")]:
        urlpatterns.append(path(f"{model}/{route}/", views.model_data, {"model": model, "resource": resource},
                                name=f"{model}-{route}"))
