from django.db import models


class HospitalSetting(models.Model):
    hospital_name = models.CharField(max_length=200, default='MediCore Multi-Specialty Hospital')
    tagline = models.CharField(max_length=200, blank=True, default='Compassionate Care • Clinical Excellence')
    registration_number = models.CharField(max_length=100, blank=True, default='MH-MUM-HMS-2026-0042')
    gstin = models.CharField(max_length=30, blank=True, default='27AABCM1234A1Z5')
    phone = models.CharField(max_length=40, default='+91 98765 43210')
    emergency_phone = models.CharField(max_length=40, default='1066 / +91 98765 00001')
    email = models.EmailField(default='info@medicorehospital.in')
    website = models.CharField(max_length=150, blank=True, default='https://medicorehospital.in')
    address = models.TextField(default='Sector 14, Healthcare Avenue, Navi Mumbai, Maharashtra 400703')
    currency_symbol = models.CharField(max_length=10, default='₹')
    default_tax_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0.00)
    invoice_footer = models.TextField(
        blank=True,
        default='Thank you for choosing MediCore Hospital. This is a computer-generated invoice.'
    )
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.hospital_name
