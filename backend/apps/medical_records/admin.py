from django.contrib import admin
from .models import MedicalRecord

@admin.register(MedicalRecord)
class MedicalRecordAdmin(admin.ModelAdmin):
    list_display = ('record_id', 'patient', 'doctor', 'visit_type', 'record_date', 'chief_complaint')
    list_filter = ('visit_type', 'record_date')
    search_fields = ('record_id', 'patient__full_name', 'chief_complaint', 'diagnosis')
