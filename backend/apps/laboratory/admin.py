from django.contrib import admin
from .models import LabOrder

@admin.register(LabOrder)
class LabOrderAdmin(admin.ModelAdmin):
    list_display = ('order_id', 'patient', 'test_name', 'priority', 'charge', 'status', 'created_at')
    list_filter = ('status', 'priority')
    search_fields = ('order_id', 'patient__full_name', 'test_name')
