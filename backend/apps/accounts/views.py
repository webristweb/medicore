import logging
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import EmailMultiAlternatives
from django.utils.encoding import force_bytes, force_str
from django.utils.html import escape
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from rest_framework import generics, permissions, status, viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from .permissions import (
    IsSuperAdmin,
    PERMISSION_MODULES,
    sanitize_permissions_payload,
)
from .serializers import (
    CustomTokenObtainPairSerializer,
    UserSerializer,
    AdminUserCreateSerializer,
    ProfileUpdateSerializer,
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    ResetPasswordConfirmSerializer,
    RegisterSerializer,
)

logger = logging.getLogger(__name__)
User = get_user_model()


def _get_user_from_uid(uid):
    if not uid:
        return None
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        return User.objects.filter(pk=user_id).first()
    except (TypeError, ValueError, OverflowError):
        return None


def _resolve_frontend_url(request):
    origin = (request.headers.get('Origin') or '').strip().rstrip('/')
    allowed = {o.strip().rstrip('/') for o in getattr(settings, 'CORS_ALLOWED_ORIGINS', [])}
    if origin and origin in allowed:
        return origin
    return getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response(
                {'detail': 'Current password is incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response({'detail': 'Password updated successfully.'})


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()

        generic_message = (
            'If an account with that email exists, a password reset link has been sent to your email.'
        )
        user = User.objects.filter(email__iexact=email).first()
        is_console_backend = 'console' in getattr(settings, 'EMAIL_BACKEND', '').lower()

        if not user:
            if settings.DEBUG:
                return Response(
                    {
                        'detail': (
                            f'No account is registered with "{email}". '
                            'Please register with this Gmail first, or enter your existing registered email.'
                        ),
                        'account_status': 'not_found',
                        'email_sent_via': 'console' if is_console_backend else 'smtp',
                    },
                    status=status.HTTP_404_NOT_FOUND,
                )
            return Response({'detail': generic_message}, status=status.HTTP_200_OK)

        if not user.is_active:
            if settings.DEBUG:
                return Response(
                    {
                        'detail': (
                            'This account is currently deactivated. '
                            'Please ask a Super Admin to activate it in Settings → Users before resetting the password.'
                        ),
                        'account_status': 'inactive',
                        'email_sent_via': 'console' if is_console_backend else 'smtp',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            return Response({'detail': generic_message}, status=status.HTTP_200_OK)

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        frontend_url = _resolve_frontend_url(request)
        reset_url = f'{frontend_url}/reset-password?uid={uid}&token={token}'
        expiry_minutes = max(1, int(getattr(settings, 'PASSWORD_RESET_TIMEOUT', 1800)) // 60)
        display_name = escape(user.first_name or user.username or 'User')

        subject = 'Reset Your MediCore HMS Password'
        text_body = (
            f'Hello {display_name},\n\n'
            'We received a request to reset your password for your MediCore HMS account.\n'
            f'Click the link below to set a new password (valid for {expiry_minutes} minutes):\n\n'
            f'{reset_url}\n\n'
            'If you did not request this, you can safely ignore this email.\n\n'
            '— MediCore HMS Team'
        )
        html_body = (
            '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;'
            'padding:24px;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;">'
            '<h2 style="margin:0 0 12px;color:#0f172a;">Medi<span style="color:#2563eb;">Core</span> HMS</h2>'
            f'<p style="margin:0 0 12px;font-size:14px;">Hello <strong>{display_name}</strong>,</p>'
            '<p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.6;">'
            'We received a request to reset the password for your account. '
            f'Click the button below to choose a new password. This link will expire in {expiry_minutes} minutes.'
            '</p>'
            f'<p style="margin:0 0 24px;"><a href="{reset_url}" '
            'style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;'
            'padding:11px 22px;border-radius:8px;font-weight:600;font-size:14px;">Reset Password</a></p>'
            '<p style="margin:0 0 8px;font-size:12px;color:#64748b;">'
            'Or copy and paste this link into your browser:</p>'
            f'<p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#2563eb;">{reset_url}</p>'
            '<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />'
            '<p style="margin:0;font-size:12px;color:#94a3b8;">'
            'If you did not request a password reset, you can safely ignore this email.'
            '</p></div>'
        )

        try:
            msg = EmailMultiAlternatives(
                subject=subject,
                body=text_body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[user.email],
            )
            msg.attach_alternative(html_body, 'text/html')
            msg.send(fail_silently=False)
        except Exception as exc:
            logger.exception('Failed to send password reset email to %s: %s', user.email, exc)
            detail = (
                'Could not send the reset email. Check Gmail SMTP settings (EMAIL_HOST_USER / EMAIL_HOST_PASSWORD).'
                if settings.DEBUG
                else 'Unable to send password reset email right now. Please try again later.'
            )
            return Response({'detail': detail}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        payload = {'detail': generic_message if is_console_backend else 'Password reset link has been sent to your email. Please check your inbox and spam folder.'}
        if settings.DEBUG:
            payload['email_sent_via'] = 'console' if is_console_backend else 'smtp'
            if is_console_backend:
                payload['reset_url'] = reset_url
                payload['email'] = user.email
        return Response(payload, status=status.HTTP_200_OK)


class ResetPasswordValidateView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        uid = request.query_params.get('uid', '')
        token = request.query_params.get('token', '')
        user = _get_user_from_uid(uid)
        if not user or not token or not default_token_generator.check_token(user, token):
            return Response(
                {'valid': False, 'detail': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user.is_active:
            return Response(
                {
                    'valid': False,
                    'detail': 'Your account is currently deactivated. Please contact the hospital administrator.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({'valid': True, 'email': user.email})


class ResetPasswordConfirmView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResetPasswordConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = _get_user_from_uid(serializer.validated_data['uid'])
        token = serializer.validated_data['token']
        if not user or not default_token_generator.check_token(user, token):
            return Response(
                {'detail': 'This password reset link is invalid or has expired. Please request a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user.is_active:
            return Response(
                {'detail': 'Your account is currently deactivated. Please contact the hospital administrator.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_password = serializer.validated_data['new_password']
        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            return Response(
                {'new_password': list(exc.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=['password', 'updated_at'])
        return Response(
            {'detail': 'Your password has been reset successfully. You can now sign in.'},
            status=status.HTTP_200_OK,
        )


class UserManagementViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-created_at')
    permission_classes = [IsSuperAdmin]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['email', 'username', 'first_name', 'last_name', 'role', 'phone']
    ordering_fields = ['created_at', 'email', 'role']

    def get_serializer_class(self):
        if self.action == 'create':
            return AdminUserCreateSerializer
        return UserSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.request.query_params.get('role')
        if role:
            qs = qs.filter(role=role)
        return qs

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            from rest_framework.exceptions import ValidationError
            raise ValidationError('You cannot delete your own Super Admin account.')
        instance.delete()

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.id == request.user.id and request.data.get('is_active') is False:
            return Response(
                {'detail': 'You cannot deactivate your own Super Admin account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().partial_update(request, *args, **kwargs)

    @action(detail=True, methods=['patch', 'post'])
    def permissions(self, request, pk=None):
        """Super Admin grants or revokes delegated edit/delete permissions per module."""
        target = self.get_object()
        raw_perms = request.data.get('custom_permissions', {})
        target.custom_permissions = sanitize_permissions_payload(raw_perms)
        target.save(update_fields=['custom_permissions', 'updated_at'])
        return Response(UserSerializer(target).data)

    @action(detail=False, methods=['get'])
    def permission_modules(self, request):
        return Response({'modules': PERMISSION_MODULES})
