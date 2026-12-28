from django.conf import settings
from django.db import models
from django.utils import timezone
from apps.patients.models import Patient
from apps.doctors.models import Doctor


class OPDVisit(models.Model):
    STATUS_CHOICES = [
        ('Waiting', 'Waiting'),
        ('In Consultation', 'In Consultation'),
        ('Completed', 'Completed'),
        ('Referred to IPD', 'Referred to IPD'),
    ]

    visit_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='opd_visits')
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='opd_visits')
    token_number = models.PositiveIntegerField(default=1)
    symptoms = models.TextField(blank=True)
    diagnosis = models.TextField(blank=True)
    prescription = models.TextField(blank=True)
    vitals_bp = models.CharField(max_length=30, blank=True)
    vitals_temp = models.CharField(max_length=20, blank=True)
    vitals_pulse = models.CharField(max_length=20, blank=True)
    vitals_spo2 = models.CharField(max_length=20, blank=True)
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    follow_up_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Waiting')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_opd_visits',
    )
    visit_date = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        if not self.consultation_fee and self.doctor_id:
            self.consultation_fee = self.doctor.consultation_fee
        if is_new and (not self.token_number or self.token_number == 1):
            today = timezone.now().date()
            existing_max = (
                OPDVisit.objects.filter(doctor_id=self.doctor_id, visit_date__date=today)
                .aggregate(m=models.Max('token_number'))['m'] or 0
            )
            self.token_number = existing_max + 1
        if not self.visit_id:
            prefix = "OPD-"
            last = OPDVisit.objects.filter(visit_id__startswith=prefix).order_by('-visit_id').first()
            if last:
                try:
                    next_num = int(last.visit_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = OPDVisit.objects.count() + 1
            else:
                next_num = 1
            self.visit_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.visit_id} - {self.patient.full_name}"
