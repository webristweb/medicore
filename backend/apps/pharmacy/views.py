from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import Medicine
from .serializers import MedicineSerializer


class MedicineViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = Medicine.objects.select_related('created_by').all().order_by('-created_at')
    serializer_class = MedicineSerializer
    permission_module = 'pharmacy'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'category', 'batch_number', 'manufacturer']
    ordering_fields = ['name', 'stock_quantity', 'unit_price', 'expiry_date', 'created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        return qs

    @action(detail=True, methods=['post'])
    def adjust_stock(self, request, pk=None):
        medicine = self.get_object()
        try:
            delta = int(request.data.get('delta', 0))
        except (TypeError, ValueError):
            return Response({'detail': 'delta must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
        new_qty = medicine.stock_quantity + delta
        if new_qty < 0:
            return Response(
                {'detail': f'Insufficient stock. Available: {medicine.stock_quantity}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        medicine.stock_quantity = new_qty
        medicine.save(update_fields=['stock_quantity'])
        if medicine.stock_quantity <= medicine.reorder_level:
            try:
                from apps.notifications.models import Notification
                Notification.objects.create(
                    title=f"Low Stock Alert: {medicine.name}",
                    message=f"Only {medicine.stock_quantity} units left (reorder level: {medicine.reorder_level}).",
                    category='Inventory',
                    priority='High' if medicine.stock_quantity == 0 else 'Normal',
                    link='/pharmacy',
                )
            except Exception:
                pass
        return Response(MedicineSerializer(medicine).data)
