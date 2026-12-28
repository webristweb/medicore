from rest_framework import serializers
from .models import HospitalSetting


class HospitalSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = HospitalSetting
        fields = '__all__'
        read_only_fields = ['updated_at']
