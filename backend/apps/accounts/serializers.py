from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .permissions import sanitize_permissions_payload

User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['email'] = user.email
        token['username'] = user.username
        token['full_name'] = f"{user.first_name} {user.last_name}".strip() or user.username
        token['is_super_admin'] = user.is_super_admin
        return token

    def validate(self, attrs):
        raw_email = (attrs.get(self.username_field) or '').strip()
        user = User.objects.filter(email__iexact=raw_email).first() if raw_email else None

        if user is not None:
            if not user.is_active:
                raise AuthenticationFailed(
                    'Your account is deactivated. Please contact the hospital administrator to activate it.',
                    code='user_inactive',
                )
            # Use the exact stored email casing so PostgreSQL authentication succeeds case-insensitively
            attrs[self.username_field] = user.email

        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            raise AuthenticationFailed(
                'Invalid email or password. Please check your credentials and try again.',
                code='no_active_account',
            )

        data['user'] = {
            'id': self.user.id,
            'email': self.user.email,
            'username': self.user.username,
            'first_name': self.user.first_name,
            'last_name': self.user.last_name,
            'full_name': f"{self.user.first_name} {self.user.last_name}".strip() or self.user.username,
            'role': self.user.role,
            'phone': self.user.phone,
            'is_verified': self.user.is_verified,
            'is_active': self.user.is_active,
            'is_superuser': self.user.is_superuser,
            'is_super_admin': self.user.is_super_admin,
            'custom_permissions': self.user.custom_permissions or {},
        }
        return data


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    is_super_admin = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name', 'full_name',
            'role', 'phone', 'is_verified', 'is_active', 'is_superuser',
            'is_super_admin', 'custom_permissions', 'last_login',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'is_verified', 'is_superuser', 'is_super_admin',
            'last_login', 'created_at', 'updated_at',
        ]

    def get_full_name(self, obj):
        return f"{obj.first_name} {obj.last_name}".strip() or obj.username

    def validate_custom_permissions(self, value):
        return sanitize_permissions_payload(value)


class AdminUserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'password', 'first_name', 'last_name',
            'role', 'phone', 'is_active', 'custom_permissions',
        ]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return normalized

    def validate_custom_permissions(self, value):
        return sanitize_permissions_payload(value)

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'phone', 'username']


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value)
        return value


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)


class ResetPasswordConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(required=True)
    token = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, write_only=True, min_length=8)
    confirm_password = serializers.CharField(required=True, write_only=True, min_length=8)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['email', 'username', 'password', 'first_name', 'last_name', 'phone']

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data['email'],
            username=validated_data['username'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            phone=validated_data.get('phone', ''),
            role=User.Role.PATIENT,
            custom_permissions={},
        )
        return user
