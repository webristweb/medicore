from django.conf import settings
from django.db import models
from django.utils import timezone


class Medicine(models.Model):
    CATEGORY_CHOICES = [
        ('Tablet', 'Tablet'),
        ('Capsule', 'Capsule'),
        ('Syrup', 'Syrup'),
        ('Injection', 'Injection'),
        ('Ointment', 'Ointment'),
        ('Drops', 'Drops'),
        ('IV Fluid', 'IV Fluid'),
        ('Inhaler', 'Inhaler'),
        ('Other', 'Other'),
    ]

    name = models.CharField(max_length=150)
    category = models.CharField(max_length=100, default='Tablet')
    batch_number = models.CharField(max_length=50)
    stock_quantity = models.PositiveIntegerField(default=0)
    reorder_level = models.PositiveIntegerField(default=20)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    expiry_date = models.DateField()
    manufacturer = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_medicines',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def stock_status(self):
        today = timezone.now().date()
        if self.expiry_date < today:
            return 'Expired'
        if self.stock_quantity == 0:
            return 'Out of Stock'
        if self.stock_quantity <= self.reorder_level:
            return 'Low Stock'
        if (self.expiry_date - today).days <= 60:
            return 'Expiring Soon'
        return 'In Stock'

    @property
    def is_low_stock(self):
        return self.stock_quantity <= self.reorder_level

    @property
    def is_expired(self):
        return self.expiry_date < timezone.now().date()

    def __str__(self):
        return f"{self.name} ({self.batch_number})"
