from rest_framework import serializers
from .models import MedicalRecord


class MedicalRecordSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.full_name')
    patient_code = serializers.ReadOnlyField(source='patient.patient_id')
    doctor_name = serializers.ReadOnlyField(source='doctor.full_name')
    doctor_specialization = serializers.ReadOnlyField(source='doctor.specialization')
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = MedicalRecord
        fields = '__all__'
        read_only_fields = ['record_id', 'created_by', 'created_at', 'updated_at']
