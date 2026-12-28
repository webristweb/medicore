from django.utils import timezone
from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import IPDAdmission, WARD_TOTAL_BEDS, WARD_DEFAULT_RATES
from .serializers import IPDAdmissionSerializer


class IPDAdmissionViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = IPDAdmission.objects.select_related('patient', 'doctor', 'created_by').all().order_by('-admitted_at')
    serializer_class = IPDAdmissionSerializer
    permission_module = 'ipd'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['admission_id', 'patient__full_name', 'patient__patient_id', 'doctor__full_name', 'bed_number', 'ward', 'diagnosis']
    ordering_fields = ['admitted_at', 'ward', 'status']

    def get_queryset(self):
        qs = super().get_queryset()
        ward = self.request.query_params.get('ward')
        status_param = self.request.query_params.get('status')
        if ward:
            qs = qs.filter(ward=ward)
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    @action(detail=True, methods=['post'])
    def discharge(self, request, pk=None):
        admission = self.get_object()
        admission.status = 'Discharged'
        admission.discharge_date = timezone.now()
        admission.discharge_summary = request.data.get('discharge_summary', admission.discharge_summary)
        admission.save(update_fields=['status', 'discharge_date', 'discharge_summary'])
        try:
            from apps.notifications.models import Notification
            Notification.objects.create(
                title=f"Patient Discharged ({admission.admission_id})",
                message=f"{admission.patient.full_name} discharged from {admission.ward} bed {admission.bed_number}.",
                category='IPD',
                priority='Normal',
                link='/ipd',
            )
        except Exception:
            pass
        return Response(IPDAdmissionSerializer(admission).data)

    @action(detail=False, methods=['get'])
    def bed_occupancy(self, request):
        active = IPDAdmission.objects.select_related('patient', 'doctor').filter(status__in=['Admitted', 'Critical'])
        wards = []
        for ward_name, total_beds in WARD_TOTAL_BEDS.items():
            ward_patients = active.filter(ward=ward_name)
            occupied_map = {
                a.bed_number: {
                    'admission_id': a.admission_id,
                    'id': a.id,
                    'patient_name': a.patient.full_name,
                    'patient_code': a.patient.patient_id,
                    'doctor_name': a.doctor.full_name,
                    'status': a.status,
                    'ward': a.ward,
                    'bed_number': a.bed_number,
                    'diagnosis': a.diagnosis,
                    'discharge_summary': a.discharge_summary,
                    'stay_days': a.stay_days,
                    'estimated_room_bill': a.estimated_room_bill,
                    'created_by': a.created_by_id,
                    'admitted_at': a.admitted_at,
                }
                for a in ward_patients
            }
            wards.append({
                'ward': ward_name,
                'total_beds': total_beds,
                'occupied': ward_patients.count(),
                'available': max(0, total_beds - ward_patients.count()),
                'rate_per_day': WARD_DEFAULT_RATES.get(ward_name, 1500),
                'beds': occupied_map,
            })
        return Response(wards)
