from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils import timezone
from apps.patients.models import Patient


class Invoice(models.Model):
    METHOD_CHOICES = [
        ('Cash', 'Cash'),
        ('UPI', 'UPI'),
        ('Card', 'Card'),
        ('Bank Transfer', 'Bank Transfer'),
        ('Insurance', 'Insurance'),
    ]
    STATUS_CHOICES = [
        ('Paid', 'Paid'),
        ('Pending', 'Pending'),
        ('Partial', 'Partial'),
    ]
    TYPE_CHOICES = [
        ('OPD', 'OPD'),
        ('IPD', 'IPD'),
        ('Pharmacy', 'Pharmacy'),
        ('Laboratory', 'Laboratory'),
        ('Radiology', 'Radiology'),
        ('Consultation', 'Consultation'),
        ('Other', 'Other'),
    ]

    invoice_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='invoices')
    invoice_type = models.CharField(max_length=25, choices=TYPE_CHOICES, default='OPD')
    service_description = models.CharField(max_length=250)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    tax = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    paid_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    payment_method = models.CharField(max_length=20, choices=METHOD_CHOICES, default='UPI')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    notes = models.TextField(blank=True)
    payment_date = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_invoices',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def net_amount(self):
        return max(Decimal('0.00'), (self.amount or Decimal('0.00')) - (self.discount or Decimal('0.00')) + (self.tax or Decimal('0.00')))

    @property
    def due_amount(self):
        return max(Decimal('0.00'), self.net_amount - (self.paid_amount or Decimal('0.00')))

    def save(self, *args, **kwargs):
        net = self.net_amount
        if self.status == 'Paid' and (self.paid_amount is None or self.paid_amount == 0):
            self.paid_amount = net
            if not self.payment_date:
                self.payment_date = timezone.now()
        elif self.paid_amount and self.paid_amount >= net and net > 0:
            self.status = 'Paid'
            if not self.payment_date:
                self.payment_date = timezone.now()
        elif self.paid_amount and Decimal('0.00') < self.paid_amount < net:
            self.status = 'Partial'

        if not self.invoice_id:
            prefix = "INV-"
            last = Invoice.objects.filter(invoice_id__startswith=prefix).order_by('-invoice_id').first()
            if last:
                try:
                    next_num = int(last.invoice_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = Invoice.objects.count() + 1
            else:
                next_num = 1
            self.invoice_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.invoice_id} - {self.patient.full_name} ({self.status})"
