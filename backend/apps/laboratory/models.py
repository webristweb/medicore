from django.conf import settings
from django.db import models
from apps.patients.models import Patient
from apps.doctors.models import Doctor


class LabOrder(models.Model):
    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Sample Collected', 'Sample Collected'),
        ('Processing', 'Processing'),
        ('Completed', 'Completed'),
    ]
    PRIORITY_CHOICES = [
        ('Routine', 'Routine'),
        ('Urgent', 'Urgent'),
        ('STAT', 'STAT'),
    ]

    order_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='lab_orders')
    ordered_by = models.ForeignKey(Doctor, on_delete=models.SET_NULL, null=True, blank=True, related_name='ordered_labs')
    test_name = models.CharField(max_length=150)
    sample_type = models.CharField(max_length=80, blank=True, default='Blood')
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='Routine')
    charge = models.DecimalField(max_digits=10, decimal_places=2, default=500)
    result = models.TextField(blank=True)
    reference_range = models.CharField(max_length=150, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_lab_orders',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.order_id:
            prefix = "LAB-"
            last = LabOrder.objects.filter(order_id__startswith=prefix).order_by('-order_id').first()
            if last:
                try:
                    next_num = int(last.order_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = LabOrder.objects.count() + 1
            else:
                next_num = 1
            self.order_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.order_id} - {self.test_name}"
