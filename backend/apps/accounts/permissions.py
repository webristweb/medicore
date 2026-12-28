from rest_framework import permissions

PERMISSION_MODULES = [
    'patients',
    'doctors',
    'appointments',
    'opd',
    'ipd',
    'medical_records',
    'pharmacy',
    'laboratory',
    'radiology',
    'billing',
    'inventory',
    'staff',
    'notifications',
]

PERMISSION_ACTIONS = ('can_edit', 'can_delete')


def is_super_admin(user):
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    return bool(getattr(user, 'is_superuser', False) or getattr(user, 'role', None) == 'SUPER_ADMIN')


def has_delegated_permission(user, module_key, action):
    """Return True if Super Admin explicitly delegated `action` on `module_key` to `user`."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if is_super_admin(user):
        return True
    perms = getattr(user, 'custom_permissions', None) or {}
    if not isinstance(perms, dict):
        return False
    mod_perms = perms.get(module_key)
    if isinstance(mod_perms, dict) and mod_perms.get(action) is True:
        return True
    return False


def is_record_owner(user, obj):
    """Return True if `user` created `obj`."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    owner_id = getattr(obj, 'created_by_id', None)
    return owner_id is not None and owner_id == user.id


def sanitize_permissions_payload(raw):
    """Validate and normalize a custom_permissions dict."""
    if not isinstance(raw, dict):
        return {}
    cleaned = {}
    for module_key in PERMISSION_MODULES:
        entry = raw.get(module_key)
        if not isinstance(entry, dict):
            continue
        can_edit = bool(entry.get('can_edit', False))
        can_delete = bool(entry.get('can_delete', False))
        if can_edit or can_delete:
            cleaned[module_key] = {
                'can_edit': can_edit,
                'can_delete': can_delete,
            }
    return cleaned


class IsSuperAdmin(permissions.BasePermission):
    message = 'Only Super Admin can perform this action.'

    def has_permission(self, request, view):
        return is_super_admin(request.user)


class OwnerOrDelegatedPermission(permissions.BasePermission):
    """
    - Any authenticated user can view (GET/HEAD/OPTIONS) and create (POST).
    - Super Admin can edit/delete everything.
    - Owners (created_by == request.user) can edit/delete their own records.
    - Non-owners require explicit Super Admin delegation in user.custom_permissions
      for the view's `permission_module` (`can_edit` or `can_delete`).
    """

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True

        user = request.user
        if is_super_admin(user):
            return True

        module_key = getattr(view, 'permission_module', None)

        if request.method == 'DELETE':
            if is_record_owner(user, obj):
                return True
            if module_key and has_delegated_permission(user, module_key, 'can_delete'):
                return True
            self.message = (
                'You can only delete your own records. Ask Super Admin to grant delete permission.'
            )
            return False

        # PUT, PATCH, and custom mutation POST actions (update_status, discharge, adjust_stock, record_payment, etc.)
        if is_record_owner(user, obj):
            return True
        if module_key and has_delegated_permission(user, module_key, 'can_edit'):
            return True
        self.message = (
            'You can only edit or update your own records. Ask Super Admin to grant edit permission.'
        )
        return False


class OwnedModelViewSetMixin:
    """Sets `created_by` automatically on create and enforces OwnerOrDelegatedPermission."""
    permission_classes = [OwnerOrDelegatedPermission]
    permission_module = None

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)
