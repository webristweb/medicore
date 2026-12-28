from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import Appointment
from .serializers import AppointmentSerializer


class AppointmentViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Appointment.objects.select_related('patient', 'doctor', 'department', 'created_by').all().order_by('-appointment_date', '-created_at')
    serializer_class = AppointmentSerializer
    permission_module = 'appointments'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['appointment_id', 'patient__full_name', 'patient__patient_id', 'doctor__full_name', 'reason']
    ordering_fields = ['appointment_date', 'created_at', 'token_number', 'status']

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        date_param = self.request.query_params.get('date')
        doctor_param = self.request.query_params.get('doctor')
        if status_param:
            qs = qs.filter(status=status_param)
        if date_param:
            qs = qs.filter(appointment_date=date_param)
        if doctor_param:
            qs = qs.filter(doctor_id=doctor_param)
        return qs

    def perform_create(self, serializer):
        appointment = serializer.save(created_by=self.request.user)
        try:
            from apps.notifications.models import Notification
            Notification.objects.create(
                title=f"New Appointment {appointment.appointment_id}",
                message=f"{appointment.patient.full_name} booked with Dr. {appointment.doctor.full_name} on {appointment.appointment_date} at {appointment.time_slot}.",
                category='Appointment',
                priority='Normal',
                link='/appointments',
            )
        except Exception:
            pass

    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        appointment = self.get_object()
        new_status = request.data.get('status')
        valid = [choice[0] for choice in Appointment.STATUS_CHOICES]
        if new_status not in valid:
            return Response(
                {'detail': f'Invalid status. Choose from: {", ".join(valid)}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        appointment.status = new_status
        appointment.save(update_fields=['status'])
        return Response(AppointmentSerializer(appointment).data)
