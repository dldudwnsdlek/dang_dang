"""댕댕트립 백엔드 설정"""

import os
from datetime import timedelta
from pathlib import Path

from corsheaders.defaults import default_headers
from django.core.exceptions import ImproperlyConfigured
from django.core.management.utils import get_random_secret_key
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")  # .env 파일이 없어도 에러 없이 넘어가요

# region: settings_env
# 비밀 값은 전부 .env에서 읽어요. 코드에는 '이름'만 있고 '값'은 없어요.

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    if os.getenv("DJANGO_DEBUG", "True") != "True":
        raise ImproperlyConfigured("DJANGO_SECRET_KEY를 설정하세요.")
    SECRET_KEY = get_random_secret_key()
DEBUG = os.getenv("DJANGO_DEBUG", "True") == "True"
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
CORS_ALLOW_HEADERS = (*default_headers, "if-match", "idempotency-key")
CORS_ALLOWED_ORIGINS = os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173").split(",")

KMA_SERVICE_KEY = os.getenv("KMA_SERVICE_KEY", "")
KTO_SERVICE_KEY = os.getenv("KTO_SERVICE_KEY", "")
GMS_KEY = os.getenv("GMS_KEY", "")
GMS_BASE_URL = os.getenv("GMS_BASE_URL", "")
LLM_MODEL = os.getenv("LLM_MODEL", "")
# endregion

# region: settings_rules
# 숫자를 코드 곳곳에 박지 않고 여기 한곳에 모아요 (기획서 4.3)
RECO_RULES = {
    "weights": {"preference": 30, "weather": 25, "distance": 20, "review": 15, "info": 10},
    "radii": [1, 2, 3, 5],
}
WEATHER_RULES = {"rain_pop": 60, "cold_tmp": 0}
POLICY_STALE_YEARS = 2  # 이보다 오래된 자료는 '확인 필요'
AI_EDIT_DAILY_LIMIT = 5  # 코스 1개당 하루 AI 바꾸기 횟수
DEMO_EMAIL = os.getenv("DEMO_EMAIL") or "rehearsal@example.test"
DEMO_RAIN = os.getenv("DEMO_RAIN", "False") == "True"
AI_BUDGET = {"seconds": 8, "calls": 3, "tokens": 3000}
DEMO_WEATHER = os.getenv("DEMO_WEATHER", "False") == "True"
# endregion

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "accounts",
    "dogs",
    "places",
    "courses",
    "ai",
    "weather",
    "community",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",  # 맨 위에 둬야 해요
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]
WSGI_APPLICATION = "config.wsgi.application"
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / os.getenv("DJANGO_DB_NAME", "db.sqlite3"),
        "OPTIONS": {"transaction_mode": "IMMEDIATE"},
    }
}
FIXTURE_DIRS = [BASE_DIR / "fixtures"]
AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
LANGUAGE_CODE = "ko-kr"
TIME_ZONE = "Asia/Seoul"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
MEDIA_URL = "media/"  # 회원이 올린 강아지 사진. 개발 서버에서만 장고가 직접 내보내요
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# region: settings_drf
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework_simplejwt.authentication.JWTAuthentication"],
    "DEFAULT_PAGINATION_CLASS": "common.pagination.StandardPagination",
    "DEFAULT_FILTER_BACKENDS": ["django_filters.rest_framework.DjangoFilterBackend"],
    "EXCEPTION_HANDLER": "common.exceptions.api_exception_handler",
    "DEFAULT_THROTTLE_RATES": {"login": "10/min", "recommend": "3/min"},
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,  # 갱신할 때 refresh도 새로 발급
    "BLACKLIST_AFTER_ROTATION": True,  # 이전 refresh는 못 쓰게
}
# endregion
