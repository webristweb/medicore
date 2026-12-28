from django.contrib import admin
from .models import OPDVisit

@admin.register(OPDVisit)
class OPDVisitAdmin(admin.ModelAdmin):
    list_display = ('visit_id', 'patient', 'doctor', 'token_number', 'status', 'visit_date')
    list_filter = ('status', 'visit_date')
    search_fields = ('visit_id', 'patient__full_name', 'doctor__full_name')
