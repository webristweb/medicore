from django.contrib import admin
from .models import StaffMember

@admin.register(StaffMember)
class StaffMemberAdmin(admin.ModelAdmin):
    list_display = ('employee_id', 'full_name', 'role', 'department', 'shift', 'status', 'salary')
    list_filter = ('shift', 'status', 'department')
    search_fields = ('employee_id', 'full_name', 'role', 'phone')
