from django.contrib import admin
from .models import HospitalSetting

@admin.register(HospitalSetting)
class HospitalSettingAdmin(admin.ModelAdmin):
    list_display = ('hospital_name', 'phone', 'email', 'updated_at')
