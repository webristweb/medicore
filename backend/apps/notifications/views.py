from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin, has_delegated_permission
from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Notification.objects.select_related('created_by').all().order_by('-created_at')
    serializer_class = NotificationSerializer
    permission_module = 'notifications'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'message', 'category']
    ordering_fields = ['created_at', 'priority', 'is_read']

    def get_queryset(self):
        qs = super().get_queryset()
        category = self.request.query_params.get('category')
        is_read = self.request.query_params.get('is_read')
        if category:
            qs = qs.filter(category=category)
        if is_read in ('true', 'false'):
            qs = qs.filter(is_read=(is_read == 'true'))
        return qs

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        count = Notification.objects.filter(is_read=False).count()
        return Response({'unread_count': count})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        if not has_delegated_permission(request.user, 'notifications', 'can_edit'):
            return Response(
                {'detail': 'Only Super Admin or permitted users can mark all alerts as read.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        updated = Notification.objects.filter(is_read=False).update(is_read=True)
        return Response({'updated': updated})
