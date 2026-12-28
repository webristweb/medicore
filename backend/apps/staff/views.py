from rest_framework import viewsets, filters
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import StaffMember
from .serializers import StaffMemberSerializer


class StaffMemberViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = StaffMember.objects.select_related('created_by').all().order_by('-joined_at')
    serializer_class = StaffMemberSerializer
    permission_module = 'staff'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['employee_id', 'full_name', 'role', 'department', 'phone', 'email']
    ordering_fields = ['full_name', 'department', 'shift', 'salary', 'joined_at']

    def get_queryset(self):
        qs = super().get_queryset()
        shift = self.request.query_params.get('shift')
        status_param = self.request.query_params.get('status')
        department = self.request.query_params.get('department')
        if shift:
            qs = qs.filter(shift=shift)
        if status_param:
            qs = qs.filter(status=status_param)
        if department:
            qs = qs.filter(department__icontains=department)
        return qs
