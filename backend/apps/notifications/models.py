from django.conf import settings
from django.db import models


class Notification(models.Model):
    CATEGORY_CHOICES = [
        ('Appointment', 'Appointment'),
        ('OPD', 'OPD'),
        ('IPD', 'IPD'),
        ('Lab', 'Lab'),
        ('Radiology', 'Radiology'),
        ('Inventory', 'Inventory'),
        ('Billing', 'Billing'),
        ('System', 'System'),
    ]
    PRIORITY_CHOICES = [
        ('Low', 'Low'),
        ('Normal', 'Normal'),
        ('High', 'High'),
        ('Critical', 'Critical'),
    ]

    title = models.CharField(max_length=180)
    message = models.TextField()
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default='System')
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='Normal')
    link = models.CharField(max_length=120, blank=True)
    is_read = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_notifications',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.category}] {self.title}"
