from rest_framework import serializers
from .models import StaffMember


class StaffMemberSerializer(serializers.ModelSerializer):
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = StaffMember
        fields = '__all__'
        read_only_fields = ['employee_id', 'created_by', 'joined_at']
