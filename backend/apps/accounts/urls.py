from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CustomTokenObtainPairView,
    RegisterView,
    ProfileView,
    ChangePasswordView,
    ForgotPasswordView,
    ResetPasswordValidateView,
    ResetPasswordConfirmView,
    UserManagementViewSet,
)

router = DefaultRouter()
router.register('users', UserManagementViewSet, basename='users')

urlpatterns = [
    path('login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/', RegisterView.as_view(), name='register'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='forgot_password'),
    path('reset-password/validate/', ResetPasswordValidateView.as_view(), name='reset_password_validate'),
    path('reset-password/', ResetPasswordConfirmView.as_view(), name='reset_password_confirm'),
    path('', include(router.urls)),
]
