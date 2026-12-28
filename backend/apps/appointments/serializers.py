from rest_framework import serializers
from .models import Appointment


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.full_name')
    patient_code = serializers.ReadOnlyField(source='patient.patient_id')
    patient_phone = serializers.ReadOnlyField(source='patient.phone')
    doctor_name = serializers.ReadOnlyField(source='doctor.full_name')
    doctor_specialization = serializers.ReadOnlyField(source='doctor.specialization')
    department_name = serializers.ReadOnlyField(source='department.name')
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['appointment_id', 'created_by', 'created_at']
