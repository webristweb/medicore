from django.contrib import admin
from .models import IPDAdmission

@admin.register(IPDAdmission)
class IPDAdmissionAdmin(admin.ModelAdmin):
    list_display = ('admission_id', 'patient', 'doctor', 'ward', 'bed_number', 'status', 'admitted_at')
    list_filter = ('ward', 'status')
    search_fields = ('admission_id', 'patient__full_name', 'bed_number')
