from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import OwnedModelViewSetMixin
from .models import InventoryItem
from .serializers import InventoryItemSerializer


class InventoryItemViewSet(OwnedModelViewSetMixin, viewsets.ModelViewSet):
    queryset = InventoryItem.objects.select_related('created_by').all().order_by('-updated_at')
    serializer_class = InventoryItemSerializer
    permission_module = 'inventory'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'category', 'supplier', 'location']
    ordering_fields = ['name', 'quantity', 'unit_cost', 'updated_at']

    def get_queryset(self):
        qs = super().get_queryset()
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        return qs

    @action(detail=True, methods=['post'])
    def adjust_stock(self, request, pk=None):
        item = self.get_object()
        try:
            delta = int(request.data.get('delta', 0))
        except (TypeError, ValueError):
            return Response({'detail': 'delta must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
        new_qty = item.quantity + delta
        if new_qty < 0:
            return Response({'detail': f'Insufficient stock. Available: {item.quantity}'}, status=status.HTTP_400_BAD_REQUEST)
        item.quantity = new_qty
        item.save(update_fields=['quantity', 'updated_at'])
        return Response(InventoryItemSerializer(item).data)
