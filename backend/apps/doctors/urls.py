from rest_framework.routers import DefaultRouter
from .views import DepartmentViewSet, DoctorViewSet

router = DefaultRouter()
router.register('departments', DepartmentViewSet, basename='departments')
router.register('', DoctorViewSet, basename='doctors')
urlpatterns = router.urls
