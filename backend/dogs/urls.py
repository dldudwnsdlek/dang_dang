from rest_framework.routers import SimpleRouter

from .views import DogViewSet

router = SimpleRouter()
router.register("dogs", DogViewSet, basename="dog")
urlpatterns = router.urls
