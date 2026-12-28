from datetime import timedelta
from decimal import Decimal
from django.db.models import Sum, Count, F, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import is_super_admin

from apps.patients.models import Patient
from apps.doctors.models import Doctor, Department
from apps.appointments.models import Appointment
from apps.opd.models import OPDVisit
from apps.ipd.models import IPDAdmission, WARD_TOTAL_BEDS
from apps.medical_records.models import MedicalRecord
from apps.pharmacy.models import Medicine
from apps.laboratory.models import LabOrder
from apps.radiology.models import RadiologyOrder
from apps.billing.models import Invoice
from apps.inventory.models import InventoryItem
from apps.staff.models import StaffMember
from apps.notifications.models import Notification
from .models import HospitalSetting
from .serializers import HospitalSettingSerializer


def _month_label(dt):
    return dt.strftime('%b %Y')


class DashboardSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()

        total_patients = Patient.objects.count()
        active_doctors = Doctor.objects.filter(is_active=True).count()
        total_departments = Department.objects.filter(is_active=True).count()
        todays_appointments = Appointment.objects.filter(appointment_date=today).count()
        pending_appointments = Appointment.objects.filter(status__in=['Pending', 'Confirmed', 'Checked-In']).count()
        opd_waiting = OPDVisit.objects.filter(status__in=['Waiting', 'In Consultation']).count()
        active_ipd = IPDAdmission.objects.filter(status__in=['Admitted', 'Critical']).count()
        critical_ipd = IPDAdmission.objects.filter(status='Critical').count()
        total_beds = sum(WARD_TOTAL_BEDS.values())
        pending_labs = LabOrder.objects.exclude(status='Completed').count()
        pending_radiology = RadiologyOrder.objects.exclude(status='Completed').count()
        total_staff = StaffMember.objects.filter(status='Active').count()
        unread_notifications = Notification.objects.filter(is_read=False).count()

        # Revenue stats
        invoices = Invoice.objects.all()
        total_billed = sum((inv.net_amount for inv in invoices), Decimal('0.00'))
        total_collected = invoices.aggregate(s=Sum('paid_amount'))['s'] or Decimal('0.00')
        total_due = max(Decimal('0.00'), total_billed - total_collected)

        # Low stock & expiry alerts
        low_stock_meds = Medicine.objects.filter(stock_quantity__lte=F('reorder_level')).order_by('stock_quantity')[:6]
        expiring_soon_meds = Medicine.objects.filter(
            expiry_date__lte=today + timedelta(days=60)
        ).order_by('expiry_date')[:6]
        low_stock_inv = InventoryItem.objects.filter(quantity__lte=F('reorder_level')).order_by('quantity')[:6]

        # 6-month trend (live DB aggregation)
        monthly_trend = []
        for i in range(5, -1, -1):
            # First day of month i months ago
            y = today.year
            m = today.month - i
            while m <= 0:
                m += 12
                y -= 1
            start_month = today.replace(year=y, month=m, day=1)
            if m == 12:
                next_month = start_month.replace(year=y + 1, month=1, day=1)
            else:
                next_month = start_month.replace(month=m + 1, day=1)

            opd_count = OPDVisit.objects.filter(visit_date__date__gte=start_month, visit_date__date__lt=next_month).count()
            ipd_count = IPDAdmission.objects.filter(admitted_at__date__gte=start_month, admitted_at__date__lt=next_month).count()
            apt_count = Appointment.objects.filter(appointment_date__gte=start_month, appointment_date__lt=next_month).count()
            month_rev = Invoice.objects.filter(
                created_at__date__gte=start_month, created_at__date__lt=next_month
            ).aggregate(s=Sum('paid_amount'))['s'] or Decimal('0.00')

            monthly_trend.append({
                'month': start_month.strftime('%b'),
                'full_month': start_month.strftime('%b %Y'),
                'opd': opd_count,
                'ipd': ipd_count,
                'appointments': apt_count,
                'revenue': float(month_rev),
            })

        # Bed occupancy by ward
        ward_stats = []
        for ward_name, cap in WARD_TOTAL_BEDS.items():
            occ = IPDAdmission.objects.filter(ward=ward_name, status__in=['Admitted', 'Critical']).count()
            ward_stats.append({
                'ward': ward_name,
                'total': cap,
                'occupied': occ,
                'available': max(0, cap - occ),
                'percent': round((occ / cap) * 100) if cap else 0,
            })

        # Department distribution
        dept_data = list(
            Department.objects.filter(is_active=True)
            .annotate(
                doctors_count=Count('doctors', filter=Q(doctors__is_active=True), distinct=True),
                appointments_count=Count('appointment', distinct=True),
            )
            .values('name', 'doctors_count', 'appointments_count')
            .order_by('-appointments_count', 'name')[:8]
        )

        # Recent appointments
        recent_appointments = list(
            Appointment.objects.select_related('patient', 'doctor', 'department')
            .order_by('-created_at')[:6]
            .values(
                'id', 'appointment_id', 'patient__full_name', 'patient__patient_id',
                'doctor__full_name', 'department__name', 'appointment_date',
                'time_slot', 'token_number', 'status'
            )
        )

        # Recent notifications
        recent_notifications = list(
            Notification.objects.order_by('-created_at')[:5].values(
                'id', 'title', 'message', 'category', 'priority', 'is_read', 'link', 'created_at'
            )
        )

        return Response({
            'kpis': {
                'total_patients': total_patients,
                'active_doctors': active_doctors,
                'total_departments': total_departments,
                'todays_appointments': todays_appointments,
                'pending_appointments': pending_appointments,
                'opd_waiting': opd_waiting,
                'active_ipd': active_ipd,
                'critical_ipd': critical_ipd,
                'total_beds': total_beds,
                'bed_occupancy_pct': round((active_ipd / total_beds) * 100) if total_beds else 0,
                'pending_labs': pending_labs,
                'pending_radiology': pending_radiology,
                'total_staff': total_staff,
                'total_billed': float(total_billed),
                'total_collected': float(total_collected),
                'total_due': float(total_due),
                'unread_notifications': unread_notifications,
                'low_stock_count': low_stock_meds.count() + low_stock_inv.count(),
            },
            'monthly_trend': monthly_trend,
            'ward_occupancy': ward_stats,
            'department_distribution': dept_data,
            'recent_appointments': recent_appointments,
            'recent_notifications': recent_notifications,
            'alerts': {
                'low_stock_medicines': [
                    {
                        'id': m.id, 'name': m.name, 'stock_quantity': m.stock_quantity,
                        'reorder_level': m.reorder_level, 'batch_number': m.batch_number,
                    }
                    for m in low_stock_meds
                ],
                'expiring_medicines': [
                    {
                        'id': m.id, 'name': m.name, 'expiry_date': m.expiry_date,
                        'stock_quantity': m.stock_quantity, 'is_expired': m.is_expired,
                    }
                    for m in expiring_soon_meds
                ],
                'low_stock_inventory': [
                    {
                        'id': i.id, 'name': i.name, 'quantity': i.quantity,
                        'reorder_level': i.reorder_level, 'unit': i.unit,
                    }
                    for i in low_stock_inv
                ],
            },
        })


class AnalyticsReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        invoices = list(Invoice.objects.all())
        total_billed = sum((inv.net_amount for inv in invoices), Decimal('0.00'))
        total_collected = sum((inv.paid_amount or Decimal('0.00') for inv in invoices), Decimal('0.00'))
        total_pending = max(Decimal('0.00'), total_billed - total_collected)

        # Revenue by invoice type
        by_type = {}
        for inv in invoices:
            by_type[inv.invoice_type] = by_type.get(inv.invoice_type, 0.0) + float(inv.net_amount)

        # Revenue by payment method
        by_method = {}
        for inv in invoices:
            by_method[inv.payment_method] = by_method.get(inv.payment_method, 0.0) + float(inv.paid_amount or 0)

        # Status breakdowns
        appointment_status = list(
            Appointment.objects.values('status').annotate(count=Count('id')).order_by('-count')
        )
        blood_group_dist = list(
            Patient.objects.exclude(blood_group='').values('blood_group').annotate(count=Count('id')).order_by('blood_group')
        )
        gender_dist = list(
            Patient.objects.values('gender').annotate(count=Count('id')).order_by('-count')
        )

        # Pharmacy & inventory valuation
        pharmacy_value = sum(float(m.unit_price) * m.stock_quantity for m in Medicine.objects.all())
        inventory_value = sum(float(i.unit_cost) * i.quantity for i in InventoryItem.objects.all())
        monthly_payroll = float(StaffMember.objects.filter(status='Active').aggregate(s=Sum('salary'))['s'] or 0)

        return Response({
            'counts': {
                'patients': Patient.objects.count(),
                'doctors': Doctor.objects.count(),
                'departments': Department.objects.count(),
                'appointments': Appointment.objects.count(),
                'opd': OPDVisit.objects.count(),
                'ipd': IPDAdmission.objects.count(),
                'medical_records': MedicalRecord.objects.count(),
                'pharmacy': Medicine.objects.count(),
                'lab': LabOrder.objects.count(),
                'radiology': RadiologyOrder.objects.count(),
                'invoices': len(invoices),
                'inventory': InventoryItem.objects.count(),
                'staff': StaffMember.objects.count(),
            },
            'financials': {
                'total_billed': float(total_billed),
                'total_collected': float(total_collected),
                'total_pending': float(total_pending),
                'collection_rate': round((float(total_collected) / float(total_billed)) * 100, 1) if total_billed > 0 else 0,
                'pharmacy_valuation': round(pharmacy_value, 2),
                'inventory_valuation': round(inventory_value, 2),
                'monthly_payroll': round(monthly_payroll, 2),
                'revenue_by_type': [{'name': k, 'value': round(v, 2)} for k, v in by_type.items()],
                'revenue_by_method': [{'name': k, 'value': round(v, 2)} for k, v in by_method.items()],
            },
            'distributions': {
                'appointment_status': appointment_status,
                'blood_groups': blood_group_dist,
                'genders': gender_dist,
            },
        })


class GlobalSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        q = request.query_params.get('q', '').strip()
        if len(q) < 2:
            return Response({'patients': [], 'doctors': [], 'appointments': [], 'medicines': []})

        patients = list(
            Patient.objects.filter(
                Q(full_name__icontains=q) | Q(patient_id__icontains=q) | Q(phone__icontains=q)
            )[:5].values('id', 'patient_id', 'full_name', 'phone', 'blood_group')
        )
        doctors = list(
            Doctor.objects.filter(
                Q(full_name__icontains=q) | Q(doctor_id__icontains=q) | Q(specialization__icontains=q)
            )[:5].values('id', 'doctor_id', 'full_name', 'specialization')
        )
        appointments = list(
            Appointment.objects.select_related('patient', 'doctor').filter(
                Q(appointment_id__icontains=q) | Q(patient__full_name__icontains=q) | Q(doctor__full_name__icontains=q)
            )[:5].values('id', 'appointment_id', 'patient__full_name', 'doctor__full_name', 'appointment_date', 'status')
        )
        medicines = list(
            Medicine.objects.filter(
                Q(name__icontains=q) | Q(batch_number__icontains=q) | Q(category__icontains=q)
            )[:5].values('id', 'name', 'category', 'stock_quantity', 'unit_price')
        )
        return Response({
            'patients': patients,
            'doctors': doctors,
            'appointments': appointments,
            'medicines': medicines,
        })


class HospitalSettingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        setting = HospitalSetting.get_solo()
        return Response(HospitalSettingSerializer(setting).data)

    def patch(self, request):
        if not is_super_admin(request.user):
            return Response(
                {'detail': 'Only Super Admin can update hospital settings.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        setting = HospitalSetting.get_solo()
        serializer = HospitalSettingSerializer(setting, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
