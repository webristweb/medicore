from django.urls import path
from .views import (
    DashboardSummaryView,
    AnalyticsReportView,
    GlobalSearchView,
    HospitalSettingView,
)

urlpatterns = [
    path('dashboard/', DashboardSummaryView.as_view(), name='reports-dashboard'),
    path('analytics/', AnalyticsReportView.as_view(), name='reports-analytics'),
    path('search/', GlobalSearchView.as_view(), name='reports-search'),
    path('settings/', HospitalSettingView.as_view(), name='hospital-settings'),
]
