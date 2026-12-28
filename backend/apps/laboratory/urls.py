from rest_framework.routers import DefaultRouter
from .views import LabOrderViewSet
router = DefaultRouter()
router.register('', LabOrderViewSet, basename='laboratory')
urlpatterns = router.urls
