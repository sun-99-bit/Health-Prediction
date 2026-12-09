from os import environ
from pathlib import Path
from secrets import token_urlsafe

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

def env_list(name, default=""):
    return [value.strip() for value in environ.get(name, default).split(",") if value.strip()]


production = environ.get("RENDER") == "true" or environ.get("DJANGO_ENV") == "production"
SECRET_KEY = environ.get("DJANGO_SECRET_KEY")
if not SECRET_KEY and production:
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be configured in production.")
SECRET_KEY = SECRET_KEY or token_urlsafe(48)
DEBUG = not production and environ.get("DJANGO_DEBUG") == "1"
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "" if production else "localhost,127.0.0.1,[::1]")
if render_hostname := environ.get("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(render_hostname)
DATA_UPLOAD_MAX_MEMORY_SIZE = 8192
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https") if environ.get("RENDER") == "true" else None
SECURE_SSL_REDIRECT = production
SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]
SECURE_HSTS_SECONDS = 0
if production:
    hsts_seconds = environ.get("DJANGO_HSTS_SECONDS", "3600")
    try:
        SECURE_HSTS_SECONDS = int(hsts_seconds)
    except ValueError as exc:
        raise ImproperlyConfigured("DJANGO_HSTS_SECONDS must be a nonnegative integer.") from exc
    if SECURE_HSTS_SECONDS < 0:
        raise ImproperlyConfigured("DJANGO_HSTS_SECONDS must be a nonnegative integer.")
SESSION_COOKIE_SECURE = production
CSRF_COOKIE_SECURE = production

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "myapp",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = 'Backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {'context_processors': [
            'django.template.context_processors.request',
            'django.contrib.auth.context_processors.auth',
            'django.contrib.messages.context_processors.messages',
        ]},
    },
]

WSGI_APPLICATION = 'Backend.wsgi.application'

# No database needed
DATABASES = {}

# CORS
CORS_ALLOWED_ORIGINS = env_list("DJANGO_CORS_ORIGINS", "" if production else "http://localhost:3000,http://127.0.0.1:3000")
CORS_URLS_REGEX = r"^/api/"

STATIC_URL = 'static/'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
