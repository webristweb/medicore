from django.contrib import admin
from .models import Department, Doctor

@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('name', 'head_name', 'floor', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('name', 'head_name')

@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ('doctor_id', 'full_name', 'department', 'specialization', 'consultation_fee', 'is_active')
    list_filter = ('department', 'is_active')
    search_fields = ('doctor_id', 'full_name', 'specialization', 'phone')
