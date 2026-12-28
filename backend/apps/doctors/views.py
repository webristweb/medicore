from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import Department, Doctor
from .serializers import DepartmentSerializer, DoctorSerializer


class DepartmentViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Department.objects.select_related('created_by').prefetch_related('doctors').all().order_by('name')
    serializer_class = DepartmentSerializer
    permission_module = 'doctors'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description', 'head_name', 'floor']


class DoctorViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Doctor.objects.select_related('department', 'created_by').all().order_by('-created_at')
    serializer_class = DoctorSerializer
    permission_module = 'doctors'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['doctor_id', 'full_name', 'specialization', 'qualification', 'phone', 'email']
    ordering_fields = ['created_at', 'full_name', 'consultation_fee', 'experience_years']

    def get_queryset(self):
        qs = super().get_queryset()
        department = self.request.query_params.get('department')
        is_active = self.request.query_params.get('is_active')
        if department:
            qs = qs.filter(department_id=department)
        if is_active in ('true', 'false'):
            qs = qs.filter(is_active=(is_active == 'true'))
        return qs
