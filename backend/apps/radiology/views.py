from django.utils import timezone
from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import RadiologyOrder
from .serializers import RadiologyOrderSerializer


class RadiologyOrderViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = RadiologyOrder.objects.select_related('patient', 'ordered_by', 'created_by').all().order_by('-created_at')
    serializer_class = RadiologyOrderSerializer
    permission_module = 'radiology'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_id', 'patient__full_name', 'patient__patient_id', 'scan_type', 'body_part']
    ordering_fields = ['created_at', 'scan_type', 'priority', 'status']

    def get_queryset(self):
        qs = super().get_queryset()
        scan_type = self.request.query_params.get('scan_type')
        status_param = self.request.query_params.get('status')
        if scan_type:
            qs = qs.filter(scan_type=scan_type)
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_update(self, serializer):
        prev_status = serializer.instance.status
        instance = serializer.save()
        if instance.status == 'Completed' and prev_status != 'Completed' and not instance.completed_at:
            instance.completed_at = timezone.now()
            instance.save(update_fields=['completed_at'])
