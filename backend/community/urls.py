from rest_framework.routers import SimpleRouter

from .views import CoursePostViewSet, RecommendedCourseViewSet, ReviewViewSet

router = SimpleRouter()
router.register("reviews", ReviewViewSet, basename="review")
router.register("community/courses", CoursePostViewSet, basename="course-post")
router.register(
    "community/recommended-courses", RecommendedCourseViewSet, basename="recommended-course"
)
urlpatterns = router.urls
