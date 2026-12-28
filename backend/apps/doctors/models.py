from django.conf import settings
from django.db import models


class Department(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    head_name = models.CharField(max_length=150, blank=True)
    floor = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_departments',
    )

    def __str__(self):
        return self.name


class Doctor(models.Model):
    doctor_id = models.CharField(max_length=20, unique=True, editable=False)
    full_name = models.CharField(max_length=150)
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='doctors')
    specialization = models.CharField(max_length=120)
    qualification = models.CharField(max_length=150, blank=True)
    experience_years = models.PositiveIntegerField(default=0)
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=500.00)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    room_number = models.CharField(max_length=30, blank=True)
    available_days = models.CharField(max_length=100, default='Mon-Sat')
    available_time = models.CharField(max_length=100, default='09:00 AM - 05:00 PM')
    bio = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_doctors',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.doctor_id:
            prefix = "DOC-"
            last = Doctor.objects.filter(doctor_id__startswith=prefix).order_by('-doctor_id').first()
            if last:
                try:
                    next_num = int(last.doctor_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = Doctor.objects.count() + 1
            else:
                next_num = 1
            self.doctor_id = f"{prefix}{next_num:04d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Dr. {self.full_name} ({self.specialization})"
