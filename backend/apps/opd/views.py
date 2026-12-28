from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import OPDVisit
from .serializers import OPDVisitSerializer


class OPDVisitViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = OPDVisit.objects.select_related('patient', 'doctor', 'created_by').all().order_by('-visit_date')
    serializer_class = OPDVisitSerializer
    permission_module = 'opd'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['visit_id', 'patient__full_name', 'patient__patient_id', 'doctor__full_name', 'symptoms', 'diagnosis']
    ordering_fields = ['visit_date', 'token_number', 'status']

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        doctor_param = self.request.query_params.get('doctor')
        if status_param:
            qs = qs.filter(status=status_param)
        if doctor_param:
            qs = qs.filter(doctor_id=doctor_param)
        return qs
