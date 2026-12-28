from django.conf import settings
from django.db import models
from django.utils import timezone
from apps.patients.models import Patient
from apps.doctors.models import Doctor


class MedicalRecord(models.Model):
    record_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='medical_records')
    doctor = models.ForeignKey(Doctor, on_delete=models.SET_NULL, null=True, blank=True, related_name='medical_records')
    record_date = models.DateField(default=timezone.localdate)
    visit_type = models.CharField(
        max_length=20,
        choices=[('OPD', 'OPD'), ('IPD', 'IPD'), ('Emergency', 'Emergency'), ('Follow-Up', 'Follow-Up')],
        default='OPD',
    )
    chief_complaint = models.CharField(max_length=250)
    diagnosis = models.TextField()
    treatment_plan = models.TextField(blank=True)
    prescription = models.TextField(blank=True)
    vitals_bp = models.CharField(max_length=30, blank=True)
    vitals_pulse = models.CharField(max_length=20, blank=True)
    vitals_temp = models.CharField(max_length=20, blank=True)
    vitals_spo2 = models.CharField(max_length=20, blank=True)
    weight_kg = models.CharField(max_length=20, blank=True)
    notes = models.TextField(blank=True)
    follow_up_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_medical_records',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.record_id:
            prefix = "EMR-"
            last = MedicalRecord.objects.filter(record_id__startswith=prefix).order_by('-record_id').first()
            if last:
                try:
                    next_num = int(last.record_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = MedicalRecord.objects.count() + 1
            else:
                next_num = 1
            self.record_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.record_id} - {self.patient.full_name}"
