from django.contrib import admin
from .models import Appointment

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ('appointment_id', 'patient', 'doctor', 'appointment_date', 'time_slot', 'token_number', 'status')
    list_filter = ('status', 'appointment_date', 'department')
    search_fields = ('appointment_id', 'patient__full_name', 'doctor__full_name')
