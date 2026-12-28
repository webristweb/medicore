from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import Patient
from .serializers import PatientSerializer


class PatientViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Patient.objects.select_related('created_by').all().order_by('-created_at')
    serializer_class = PatientSerializer
    permission_module = 'patients'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['patient_id', 'full_name', 'phone', 'email', 'blood_group', 'insurance_provider']
    ordering_fields = ['created_at', 'full_name', 'patient_id']

    def get_queryset(self):
        qs = super().get_queryset()
        gender = self.request.query_params.get('gender')
        blood_group = self.request.query_params.get('blood_group')
        if gender:
            qs = qs.filter(gender=gender)
        if blood_group:
            qs = qs.filter(blood_group=blood_group)
        return qs

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        patient = self.get_object()
        appointments = list(
            patient.appointments.select_related('doctor', 'department')
            .order_by('-appointment_date', '-created_at')[:20]
            .values(
                'id', 'appointment_id', 'appointment_date', 'time_slot', 'token_number',
                'status', 'reason', 'doctor__full_name', 'department__name'
            )
        )
        opd_visits = list(
            patient.opd_visits.select_related('doctor')
            .order_by('-visit_date')[:20]
            .values(
                'id', 'visit_id', 'token_number', 'symptoms', 'diagnosis',
                'prescription', 'vitals_bp', 'vitals_temp', 'vitals_pulse',
                'status', 'visit_date', 'doctor__full_name'
            )
        )
        ipd_admissions = list(
            patient.admissions.select_related('doctor')
            .order_by('-admitted_at')[:20]
            .values(
                'id', 'admission_id', 'ward', 'bed_number', 'diagnosis',
                'admission_reason', 'discharge_summary', 'status',
                'admitted_at', 'discharge_date', 'doctor__full_name'
            )
        )
        lab_orders = list(
            patient.lab_orders.order_by('-created_at')[:20].values(
                'id', 'order_id', 'test_name', 'priority', 'charge',
                'result', 'status', 'created_at'
            )
        )
        radiology_orders = list(
            patient.radiology_orders.order_by('-created_at')[:20].values(
                'id', 'order_id', 'scan_type', 'body_part', 'priority',
                'charge', 'report_notes', 'impression', 'status', 'created_at'
            )
        )
        invoices = list(
            patient.invoices.order_by('-created_at')[:20].values(
                'id', 'invoice_id', 'invoice_type', 'service_description',
                'amount', 'discount', 'tax', 'paid_amount', 'payment_method',
                'status', 'created_at'
            )
        )
        medical_records = list(
            patient.medical_records.select_related('doctor')
            .order_by('-record_date', '-created_at')[:20]
            .values(
                'id', 'record_id', 'record_date', 'chief_complaint', 'diagnosis',
                'treatment_plan', 'prescription', 'vitals_bp', 'vitals_pulse',
                'vitals_temp', 'vitals_spo2', 'follow_up_date', 'doctor__full_name'
            )
        )
        return Response({
            'patient': PatientSerializer(patient).data,
            'appointments': appointments,
            'opd_visits': opd_visits,
            'ipd_admissions': ipd_admissions,
            'lab_orders': lab_orders,
            'radiology_orders': radiology_orders,
            'invoices': invoices,
            'medical_records': medical_records,
        })
