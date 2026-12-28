from rest_framework.routers import DefaultRouter
from .views import RadiologyOrderViewSet
router = DefaultRouter()
router.register('', RadiologyOrderViewSet, basename='radiology')
urlpatterns = router.urls
