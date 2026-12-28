from rest_framework import serializers
from .models import Medicine


class MedicineSerializer(serializers.ModelSerializer):
    stock_status = serializers.ReadOnlyField()
    is_low_stock = serializers.ReadOnlyField()
    is_expired = serializers.ReadOnlyField()
    created_by_name = serializers.ReadOnlyField(source='created_by.username')

    class Meta:
        model = Medicine
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at']
