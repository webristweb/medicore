from django.utils import timezone
from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import LabOrder
from .serializers import LabOrderSerializer


class LabOrderViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = LabOrder.objects.select_related('patient', 'ordered_by', 'created_by').all().order_by('-created_at')
    serializer_class = LabOrderSerializer
    permission_module = 'laboratory'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_id', 'patient__full_name', 'patient__patient_id', 'test_name', 'sample_type']
    ordering_fields = ['created_at', 'priority', 'status', 'charge']

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        priority = self.request.query_params.get('priority')
        if status_param:
            qs = qs.filter(status=status_param)
        if priority:
            qs = qs.filter(priority=priority)
        return qs

    def perform_update(self, serializer):
        prev_status = serializer.instance.status
        instance = serializer.save()
        if instance.status == 'Completed' and prev_status != 'Completed':
            if not instance.completed_at:
                instance.completed_at = timezone.now()
                instance.save(update_fields=['completed_at'])
            try:
                from apps.notifications.models import Notification
                Notification.objects.create(
                    title=f"Lab Report Ready: {instance.order_id}",
                    message=f"{instance.test_name} result for {instance.patient.full_name} is now completed.",
                    category='Lab',
                    priority='High' if instance.priority == 'STAT' else 'Normal',
                    link='/laboratory',
                )
            except Exception:
                pass
