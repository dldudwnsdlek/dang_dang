from django.urls import re_path
from rest_framework.routers import SimpleRouter

from .views import CourseViewSet, shared_course

router = SimpleRouter()
router.register("courses", CourseViewSet, basename="course")
urlpatterns = [
    *router.urls,
    re_path(r"^shared/(?P<token>[A-Za-z0-9_-]{32})/$", shared_course, name="shared-course"),
]
