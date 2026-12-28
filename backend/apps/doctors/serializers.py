from rest_framework import serializers
from .models import Department, Doctor


class DepartmentSerializer(serializers.ModelSerializer):
    doctor_count = serializers.SerializerMethodField()
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = Department
        fields = '__all__'
        read_only_fields = ['created_by']

    def get_doctor_count(self, obj):
        return obj.doctors.filter(is_active=True).count()


class DoctorSerializer(serializers.ModelSerializer):
    department_name = serializers.ReadOnlyField(source='department.name')
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = Doctor
        fields = '__all__'
        read_only_fields = ['doctor_id', 'created_by', 'created_at']
