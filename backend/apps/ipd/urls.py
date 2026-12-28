from rest_framework.routers import DefaultRouter
from .views import IPDAdmissionViewSet
router = DefaultRouter()
router.register('', IPDAdmissionViewSet, basename='ipd')
urlpatterns = router.urls
