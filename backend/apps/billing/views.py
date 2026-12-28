from decimal import Decimal, InvalidOperation
from django.utils import timezone
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import Invoice
from .serializers import InvoiceSerializer


class InvoiceViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Invoice.objects.select_related('patient', 'created_by').all().order_by('-created_at')
    serializer_class = InvoiceSerializer
    permission_module = 'billing'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['invoice_id', 'patient__full_name', 'patient__patient_id', 'service_description', 'invoice_type']
    ordering_fields = ['created_at', 'amount', 'status', 'payment_method']

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        method = self.request.query_params.get('payment_method')
        inv_type = self.request.query_params.get('invoice_type')
        if status_param:
            qs = qs.filter(status=status_param)
        if method:
            qs = qs.filter(payment_method=method)
        if inv_type:
            qs = qs.filter(invoice_type=inv_type)
        return qs

    @action(detail=True, methods=['post'])
    def record_payment(self, request, pk=None):
        invoice = self.get_object()
        try:
            payment = Decimal(str(request.data.get('amount', '0')))
        except (InvalidOperation, TypeError):
            return Response({'detail': 'Invalid payment amount.'}, status=status.HTTP_400_BAD_REQUEST)
        if payment <= 0:
            return Response({'detail': 'Payment amount must be greater than zero.'}, status=status.HTTP_400_BAD_REQUEST)
        method = request.data.get('payment_method')
        if method in [m[0] for m in Invoice.METHOD_CHOICES]:
            invoice.payment_method = method
        invoice.paid_amount = (invoice.paid_amount or Decimal('0.00')) + payment
        if invoice.paid_amount >= invoice.net_amount:
            invoice.paid_amount = invoice.net_amount
            invoice.status = 'Paid'
        else:
            invoice.status = 'Partial'
        invoice.payment_date = timezone.now()
        invoice.save()
        return Response(InvoiceSerializer(invoice).data)
