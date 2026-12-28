from django.conf import settings
from django.db import models
from apps.patients.models import Patient
from apps.doctors.models import Doctor


class RadiologyOrder(models.Model):
    SCAN_CHOICES = [
        ('X-Ray', 'X-Ray'),
        ('Ultrasound', 'Ultrasound'),
        ('CT Scan', 'CT Scan'),
        ('MRI', 'MRI'),
        ('Mammography', 'Mammography'),
        ('ECG/Echo', 'ECG/Echo'),
    ]
    STATUS_CHOICES = [
        ('Scheduled', 'Scheduled'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
    ]
    PRIORITY_CHOICES = [
        ('Routine', 'Routine'),
        ('Urgent', 'Urgent'),
        ('STAT', 'STAT'),
    ]

    order_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='radiology_orders')
    ordered_by = models.ForeignKey(Doctor, on_delete=models.SET_NULL, null=True, blank=True, related_name='ordered_scans')
    scan_type = models.CharField(max_length=30, choices=SCAN_CHOICES, default='X-Ray')
    body_part = models.CharField(max_length=100)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='Routine')
    charge = models.DecimalField(max_digits=10, decimal_places=2, default=1200)
    report_notes = models.TextField(blank=True)
    impression = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Scheduled')
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_radiology_orders',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.order_id:
            prefix = "RAD-"
            last = RadiologyOrder.objects.filter(order_id__startswith=prefix).order_by('-order_id').first()
            if last:
                try:
                    next_num = int(last.order_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = RadiologyOrder.objects.count() + 1
            else:
                next_num = 1
            self.order_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.order_id} - {self.scan_type} ({self.body_part})"
