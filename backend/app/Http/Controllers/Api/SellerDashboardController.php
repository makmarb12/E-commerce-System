<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class SellerDashboardController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        if ($request->user()->role !== 'seller') {
            return response()->json(['message' => 'Seller account required.'], 403);
        }

        $productIds = Product::query()->where('seller_id', $sellerId)->select('id');
        $sellerItems = OrderItem::query()->where('seller_id', $sellerId);

        $periodStart = now()->startOfMonth()->subMonths(5);
        $monthlyItems = (clone $sellerItems)
            ->whereHas('order', fn ($query) => $query
                ->where('created_at', '>=', $periodStart)
                ->where('status', 'delivered')
                ->where('payment_status', 'paid'))
            ->with('order:id,created_at,currency')
            ->get(['id', 'order_id', 'product_id', 'quantity', 'line_total']);

        $monthlySales = $this->monthlySales($monthlyItems, $periodStart);
        $completedItems = (clone $sellerItems)->whereHas('order', fn ($query) => $query
            ->where('status', 'delivered')
            ->where('payment_status', 'paid'));
        $completedRows = (clone $completedItems)
            ->with('order:id,currency')
            ->get(['id', 'order_id', 'quantity', 'line_total']);
        $revenueByCurrency = $completedRows->groupBy(fn (OrderItem $item) => $item->order?->currency ?? 'ETB')
            ->map(fn (Collection $items, string $currency) => [
                'currency' => $currency,
                'revenue' => round((float) $items->sum('line_total'), 2),
            ])->values();
        $recentOrders = Order::query()
            ->whereHas('items', fn ($query) => $query->where('seller_id', $sellerId))
            ->with(['items' => fn ($query) => $query
                ->where('seller_id', $sellerId)
                ->select('id', 'order_id', 'product_id', 'product_name', 'quantity', 'unit_price', 'line_total')])
            ->latest()
            ->limit(5)
            ->get(['id', 'order_number', 'status', 'currency', 'created_at'])
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'status' => $order->status,
                'createdAt' => $order->created_at?->toISOString(),
                'total' => round((float) $order->items->sum('line_total'), 2),
                'currency' => $order->currency,
                'items' => $order->items->map(fn (OrderItem $item) => [
                    'name' => $item->product_name,
                    'quantity' => $item->quantity,
                ])->values(),
            ])->values();

        $latestProducts = Product::query()
            ->where('seller_id', $sellerId)
            ->where('is_active', true)
            ->latest()
            ->limit(5)
            ->with(['category:id,name,slug', 'seller:id,name'])
            ->get();

        $topProducts = Product::query()
            ->where('seller_id', $sellerId)
            ->whereHas('orderItems', fn ($query) => $query->whereHas('order', fn ($orders) => $orders
                ->where('status', 'delivered')
                ->where('payment_status', 'paid')))
            ->withSum(['orderItems as units_sold' => fn ($query) => $query->whereHas('order', fn ($orders) => $orders
                ->where('status', 'delivered')
                ->where('payment_status', 'paid'))], 'quantity')
            ->withSum(['orderItems as revenue' => fn ($query) => $query->whereHas('order', fn ($orders) => $orders
                ->where('status', 'delivered')
                ->where('payment_status', 'paid'))], 'line_total')
            ->orderByDesc('units_sold')
            ->limit(5)
            ->with(['category:id,name,slug', 'seller:id,name'])
            ->get()
            ->map(fn (Product $product) => [
                'product' => (new ProductResource($product))->resolve($request),
                'unitsSold' => (int) $product->units_sold,
                'revenue' => round((float) $product->revenue, 2),
            ])->values();

        return response()->json([
            'data' => [
                'stats' => [
                    'totalProducts' => Product::query()->where('seller_id', $sellerId)->count(),
                    'totalOrders' => (clone $sellerItems)->distinct('order_id')->count('order_id'),
                    'totalRevenue' => round((float) (clone $completedItems)->sum('line_total'), 2),
                    'revenueByCurrency' => $revenueByCurrency,
                    'totalSales' => (int) (clone $completedItems)->sum('quantity'),
                ],
                'salesOverview' => $monthlySales,
                'recentOrders' => $recentOrders,
                'latestProducts' => ProductResource::collection($latestProducts)->resolve($request),
                'topProducts' => $topProducts,
            ],
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'seller') {
            return response()->json(['message' => 'Seller account required.'], 403);
        }

        $sellerId = $request->user()->id;
        $orders = Order::query()
            ->whereHas('items', fn ($query) => $query->where('seller_id', $sellerId))
            ->with(['items' => fn ($query) => $query
                ->where('seller_id', $sellerId)
                ->select('id', 'order_id', 'product_id', 'seller_id', 'product_name', 'quantity', 'unit_price', 'line_total', 'fulfillment_status')])
            ->latest()
            ->paginate(15, ['id', 'user_id', 'order_number', 'customer_name', 'phone', 'shipping_details', 'status', 'currency', 'created_at']);

        $orders->getCollection()->transform(fn (Order $order) => [
            'id' => $order->id,
            'orderNumber' => $order->order_number,
            'status' => $order->status,
            'createdAt' => $order->created_at?->toISOString(),
            'total' => round((float) $order->items->sum('line_total'), 2),
            'currency' => $order->currency,
            'customerName' => $order->customer_name,
            'customerPhone' => $order->phone,
            'shippingDetails' => $order->shipping_details,
            'items' => $order->items->map(fn (OrderItem $item) => [
                'id' => $item->id,
                'name' => $item->product_name,
                'quantity' => $item->quantity,
                'unitPrice' => (float) $item->unit_price,
                'lineTotal' => (float) $item->line_total,
                'fulfillmentStatus' => $item->fulfillment_status,
            ])->values(),
        ]);

        return response()->json($orders);
    }

    public function updateOrderStatus(Request $request, Order $order): JsonResponse
    {
        if ($request->user()->role !== 'seller') {
            return response()->json(['message' => 'Seller account required.'], 403);
        }
        $attributes = $request->validate([
            'status' => ['required', 'in:processing,shipped'],
        ]);

        $order = DB::transaction(function () use ($attributes, $order, $request): Order {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);
            abort_unless(in_array($locked->status, ['pending', 'paid', 'processing', 'shipped'], true), 409);
            $items = $locked->items()->where('seller_id', $request->user()->id)->lockForUpdate()->get();
            abort_if($items->isEmpty(), 404);

            foreach ($items as $item) {
                $allowed = $attributes['status'] === 'processing'
                    ? $item->fulfillment_status === 'pending'
                    : $item->fulfillment_status === 'processing';
                abort_unless($allowed, 409, 'This fulfillment update is not permitted.');
            }
            $locked->items()->where('seller_id', $request->user()->id)
                ->update(['fulfillment_status' => $attributes['status']]);

            $allStatuses = $locked->items()->pluck('fulfillment_status');
            $nextOrderStatus = $allStatuses->every(fn (string $status) => $status === 'shipped')
                ? 'shipped'
                : ($allStatuses->contains('processing') ? 'processing' : $locked->status);
            if ($nextOrderStatus !== $locked->status) {
                $previousStatus = $locked->status;
                $locked->update(['status' => $nextOrderStatus]);
                $locked->statusHistories()->create([
                    'user_id' => $request->user()->id,
                    'from_status' => $previousStatus,
                    'to_status' => $nextOrderStatus,
                    'note' => 'Seller fulfillment status updated.',
                ]);
            }

            return $locked->fresh(['items']);
        });

        return response()->json(['data' => $order]);
    }

    /**
     * @param  Collection<int, OrderItem>  $items
     * @return Collection<int, array{month: string, orders: int, revenue: float, revenueByCurrency: array<string, float>, sales: int}>
     */
    private function monthlySales(Collection $items, mixed $periodStart): Collection
    {
        $months = [];
        for ($offset = 0; $offset < 6; $offset++) {
            $date = $periodStart->copy()->addMonths($offset);
            $key = $date->format('Y-m');
            $months[$key] = [
                'month' => $date->format('M'),
                'orders' => [],
                'revenue' => 0.0,
                'revenueByCurrency' => [],
                'sales' => 0,
            ];
        }

        foreach ($items as $item) {
            $orderDate = $item->order?->created_at;
            if (! $orderDate) {
                continue;
            }

            $key = $orderDate->format('Y-m');
            if (! isset($months[$key])) {
                continue;
            }

            $months[$key]['orders'][$item->order_id] = true;
            $months[$key]['revenue'] += (float) $item->line_total;
            $currency = $item->order?->currency ?? 'ETB';
            $months[$key]['revenueByCurrency'][$currency] = ($months[$key]['revenueByCurrency'][$currency] ?? 0) + (float) $item->line_total;
            $months[$key]['sales'] += $item->quantity;
        }

        return collect($months)->map(fn (array $month) => [
            'month' => $month['month'],
            'orders' => count($month['orders']),
            'revenue' => round($month['revenue'], 2),
            'revenueByCurrency' => array_map(fn (float $amount) => round($amount, 2), $month['revenueByCurrency']),
            'sales' => $month['sales'],
        ])->values();
    }
}
