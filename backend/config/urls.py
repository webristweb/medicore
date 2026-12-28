from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.db import connection
from django.http import JsonResponse


def health_check(request):
    db_status = 'connected'
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
    except Exception as exc:
        return JsonResponse(
            {'status': 'degraded', 'database': 'disconnected', 'detail': str(exc)},
            status=503,
        )
    return JsonResponse({
        'name': 'MediCore Hospital Management System API',
        'version': '2.0.0',
        'status': 'healthy',
        'database': db_status,
    })


def api_root(request):
    return JsonResponse({
        'name': 'MediCore Hospital Management System API',
        'version': '2.0.0',
        'status': 'healthy',
        'health': '/api/v1/health/',
        'endpoints': {
            'auth': '/api/v1/auth/',
            'patients': '/api/v1/patients/',
            'doctors': '/api/v1/doctors/',
            'appointments': '/api/v1/appointments/',
            'opd': '/api/v1/opd/',
            'ipd': '/api/v1/ipd/',
            'medical_records': '/api/v1/medical-records/',
            'pharmacy': '/api/v1/pharmacy/',
            'laboratory': '/api/v1/laboratory/',
            'radiology': '/api/v1/radiology/',
            'billing': '/api/v1/billing/',
            'inventory': '/api/v1/inventory/',
            'staff': '/api/v1/staff/',
            'notifications': '/api/v1/notifications/',
            'reports': '/api/v1/reports/',
        },
    })


urlpatterns = [
    path('', api_root, name='api-root'),
    path('api/v1/health/', health_check, name='api-health'),
    path('admin/', admin.site.urls),
    path('api/v1/auth/', include('apps.accounts.urls')),
    path('api/v1/patients/', include('apps.patients.urls')),
    path('api/v1/doctors/', include('apps.doctors.urls')),
    path('api/v1/appointments/', include('apps.appointments.urls')),
    path('api/v1/opd/', include('apps.opd.urls')),
    path('api/v1/ipd/', include('apps.ipd.urls')),
    path('api/v1/medical-records/', include('apps.medical_records.urls')),
    path('api/v1/pharmacy/', include('apps.pharmacy.urls')),
    path('api/v1/laboratory/', include('apps.laboratory.urls')),
    path('api/v1/radiology/', include('apps.radiology.urls')),
    path('api/v1/billing/', include('apps.billing.urls')),
    path('api/v1/inventory/', include('apps.inventory.urls')),
    path('api/v1/staff/', include('apps.staff.urls')),
    path('api/v1/notifications/', include('apps.notifications.urls')),
    path('api/v1/reports/', include('apps.reports.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
