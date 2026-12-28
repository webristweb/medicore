from rest_framework import serializers
from .models import RadiologyOrder


class RadiologyOrderSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.full_name')
    patient_code = serializers.ReadOnlyField(source='patient.patient_id')
    doctor_name = serializers.ReadOnlyField(source='ordered_by.full_name')
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = RadiologyOrder
        fields = '__all__'
        read_only_fields = ['order_id', 'created_by', 'created_at']
