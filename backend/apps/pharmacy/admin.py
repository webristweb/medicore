from django.contrib import admin
from .models import Medicine

@admin.register(Medicine)
class MedicineAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'batch_number', 'stock_quantity', 'reorder_level', 'unit_price', 'expiry_date')
    list_filter = ('category', 'expiry_date')
    search_fields = ('name', 'batch_number', 'manufacturer')
