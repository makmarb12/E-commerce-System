import { Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import SellerLayout from "../layouts/SellerLayout";
import HomePage from "../pages/HomePage";
import ProductsPage from "../pages/ProductsPage";
import CategoriesPage from "../pages/CategoriesPage";
import ProductDetailsPage from "../pages/customer/ProductDetailsPage";
import CartPage from "../pages/CartPage";
import CheckoutPage from "../pages/CheckoutPage";
import OrderDetailsPage from "../pages/OrderDetailsPage";
import AuthPage from "../pages/AuthPage";
import AccountPage from "../pages/AccountPage";
import SellerRegisterPage from "../pages/SellerRegisterPage";
import SellerDashboardPage from "../pages/SellerDashboardPage";
import SellerProductsPage from "../pages/seller/SellerProductsPage";
import SellerOrdersPage from "../pages/seller/SellerOrdersPage";
import SellerAnalyticsPage from "../pages/seller/SellerAnalyticsPage";
import SellerAccountPage from "../pages/seller/SellerAccountPage";
import PlaceholderPage from "../pages/PlaceholderPage";
import AdminDashboardPage from "../pages/AdminDashboardPage";

export default function AppRoutes() {
    return (
        <Routes>
            <Route element={<MainLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/:slug" element={<ProductDetailsPage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/orders/:id" element={<OrderDetailsPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/register" element={<AuthPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/seller/register" element={<SellerRegisterPage />} />
                <Route path="/seller" element={<SellerLayout />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<SellerDashboardPage />} />
                    <Route path="products" element={<SellerProductsPage />} />
                    <Route path="orders" element={<SellerOrdersPage />} />
                    <Route path="analytics" element={<SellerAnalyticsPage />} />
                    <Route path="profile" element={<SellerAccountPage />} />
                    <Route path="settings" element={<SellerAccountPage />} />
                </Route>
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="*" element={<PlaceholderPage title="Page Not Found" description="The page you requested does not exist." />} />
            </Route>
        </Routes>
    );
}
