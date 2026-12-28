from django.contrib import admin
from .models import RadiologyOrder

@admin.register(RadiologyOrder)
class RadiologyOrderAdmin(admin.ModelAdmin):
    list_display = ('order_id', 'patient', 'scan_type', 'body_part', 'priority', 'charge', 'status')
    list_filter = ('scan_type', 'status', 'priority')
    search_fields = ('order_id', 'patient__full_name', 'body_part')
