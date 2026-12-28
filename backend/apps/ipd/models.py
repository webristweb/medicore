from django.conf import settings
from django.db import models
from django.utils import timezone
from apps.patients.models import Patient
from apps.doctors.models import Doctor


WARD_DEFAULT_RATES = {
    'General Ward': 1500,
    'Private Ward': 4500,
    'ICU': 9500,
    'Emergency': 3000,
}

WARD_TOTAL_BEDS = {
    'General Ward': 16,
    'Private Ward': 8,
    'ICU': 8,
    'Emergency': 8,
}


class IPDAdmission(models.Model):
    WARD_CHOICES = [
        ('General Ward', 'General Ward'),
        ('Private Ward', 'Private Ward'),
        ('ICU', 'ICU'),
        ('Emergency', 'Emergency'),
    ]
    STATUS_CHOICES = [
        ('Admitted', 'Admitted'),
        ('Critical', 'Critical'),
        ('Discharged', 'Discharged'),
    ]

    admission_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='admissions')
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='admissions')
    ward = models.CharField(max_length=30, choices=WARD_CHOICES, default='General Ward')
    bed_number = models.CharField(max_length=20)
    diagnosis = models.CharField(max_length=250, blank=True)
    admission_reason = models.TextField(blank=True)
    room_charge_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=1500.00)
    discharge_summary = models.TextField(blank=True)
    discharge_date = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Admitted')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_admissions',
    )
    admitted_at = models.DateTimeField(auto_now_add=True)

    @property
    def stay_days(self):
        end = self.discharge_date or timezone.now()
        delta = (end - self.admitted_at).days
        return max(1, delta + 1)

    @property
    def estimated_room_bill(self):
        return float(self.room_charge_per_day) * self.stay_days

    def save(self, *args, **kwargs):
        if not self.room_charge_per_day or float(self.room_charge_per_day) == 0:
            self.room_charge_per_day = WARD_DEFAULT_RATES.get(self.ward, 1500)
        if not self.admission_id:
            prefix = "IPD-"
            last = IPDAdmission.objects.filter(admission_id__startswith=prefix).order_by('-admission_id').first()
            if last:
                try:
                    next_num = int(last.admission_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = IPDAdmission.objects.count() + 1
            else:
                next_num = 1
            self.admission_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.admission_id} - {self.patient.full_name} ({self.ward} {self.bed_number})"
