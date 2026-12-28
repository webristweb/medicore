from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import MedicalRecord
from .serializers import MedicalRecordSerializer


class MedicalRecordViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = MedicalRecord.objects.select_related('patient', 'doctor', 'created_by').all().order_by('-record_date', '-created_at')
    serializer_class = MedicalRecordSerializer
    permission_module = 'medical_records'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'record_id', 'patient__full_name', 'patient__patient_id',
        'doctor__full_name', 'chief_complaint', 'diagnosis', 'prescription'
    ]
    ordering_fields = ['record_date', 'created_at', 'visit_type']

    def get_queryset(self):
        qs = super().get_queryset()
        patient = self.request.query_params.get('patient')
        visit_type = self.request.query_params.get('visit_type')
        if patient:
            qs = qs.filter(patient_id=patient)
        if visit_type:
            qs = qs.filter(visit_type=visit_type)
        return qs
