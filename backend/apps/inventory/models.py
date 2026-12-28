from django.conf import settings
from django.db import models


class InventoryItem(models.Model):
    name = models.CharField(max_length=150)
    category = models.CharField(max_length=100, default='Consumables')
    quantity = models.PositiveIntegerField(default=0)
    unit = models.CharField(max_length=30, default='Boxes')
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    supplier = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=100, blank=True, default='Central Store')
    reorder_level = models.PositiveIntegerField(default=10)
    expiry_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_inventory_items',
    )
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_low_stock(self):
        return self.quantity <= self.reorder_level

    @property
    def total_value(self):
        return float(self.unit_cost) * self.quantity

    def __str__(self):
        return f"{self.name} ({self.quantity} {self.unit})"
