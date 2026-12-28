from rest_framework import serializers
from .models import IPDAdmission


class IPDAdmissionSerializer(serializers.ModelSerializer):
    patient_name = serializers.ReadOnlyField(source='patient.full_name')
    patient_code = serializers.ReadOnlyField(source='patient.patient_id')
    doctor_name = serializers.ReadOnlyField(source='doctor.full_name')
    stay_days = serializers.ReadOnlyField()
    estimated_room_bill = serializers.ReadOnlyField()
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = IPDAdmission
        fields = '__all__'
        read_only_fields = ['admission_id', 'created_by', 'admitted_at']

    def validate(self, attrs):
        status = attrs.get('status', getattr(self.instance, 'status', 'Admitted'))
        ward = attrs.get('ward', getattr(self.instance, 'ward', None))
        bed_number = attrs.get('bed_number', getattr(self.instance, 'bed_number', None))
        if status in ('Admitted', 'Critical') and ward and bed_number:
            conflict = IPDAdmission.objects.filter(
                ward=ward, bed_number=bed_number, status__in=['Admitted', 'Critical']
            )
            if self.instance:
                conflict = conflict.exclude(pk=self.instance.pk)
            if conflict.exists():
                raise serializers.ValidationError(
                    {'bed_number': f'Bed {bed_number} in {ward} is already occupied.'}
                )
        return attrs
