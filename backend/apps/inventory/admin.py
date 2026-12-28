from django.contrib import admin
from .models import InventoryItem

@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'quantity', 'unit', 'reorder_level', 'supplier', 'location')
    list_filter = ('category', 'location')
    search_fields = ('name', 'supplier', 'category')
