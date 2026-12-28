from django.contrib import admin
from .models import Patient

@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ('patient_id', 'full_name', 'gender', 'blood_group', 'phone', 'created_at')
    search_fields = ('patient_id', 'full_name', 'phone', 'email')
    list_filter = ('gender', 'blood_group')
