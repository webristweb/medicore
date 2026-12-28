from django.contrib import admin
from .models import Invoice

@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('invoice_id', 'patient', 'invoice_type', 'amount', 'paid_amount', 'payment_method', 'status', 'created_at')
    list_filter = ('status', 'payment_method', 'invoice_type')
    search_fields = ('invoice_id', 'patient__full_name', 'service_description')
