import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'
import { AdminLayout } from './layouts/AdminLayout'
import { CategoriesPage } from './pages/CategoriesPage'
import { CategoryCreatePage } from './pages/CategoryCreatePage'
import { CategoryEditPage } from './pages/CategoryEditPage'
import { HeroImageCreatePage } from './pages/HeroImageCreatePage'
import { HeroImageEditPage } from './pages/HeroImageEditPage'
import { CouponCreatePage } from './pages/CouponCreatePage'
import { CouponEditPage } from './pages/CouponEditPage'
import { CouponsPage } from './pages/CouponsPage'
import { DeliveryPage } from './pages/DeliveryPage'
import { HomePage } from './pages/HomePage'
import { InventoryPage } from './pages/InventoryPage'
import { LoginPage } from './pages/LoginPage'
import { MediaPage } from './pages/MediaPage'
import { MediaUploadPage } from './pages/MediaUploadPage'
import { OrderDetailPage } from './pages/OrderDetailPage'
import { OrdersPage } from './pages/OrdersPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProductCreatePage, ProductEditPage } from './pages/ProductEditPage'
import { ProductsPage } from './pages/ProductsPage'
import { PromoMessageCreatePage } from './pages/PromoMessageCreatePage'
import { PromoMessageEditPage } from './pages/PromoMessageEditPage'
import { OptionPresetsPage } from './pages/OptionPresetsPage'
import { SettingsPage } from './pages/SettingsPage'
import { SocialLinkCreatePage } from './pages/SocialLinkCreatePage'
import { SocialLinkEditPage } from './pages/SocialLinkEditPage'

export default function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

  return (
    <BrowserRouter basename={basename || undefined}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="coupons" element={<CouponsPage />} />
            <Route path="coupons/new" element={<CouponCreatePage />} />
            <Route path="coupons/:id/edit" element={<CouponEditPage />} />
            <Route path="delivery" element={<DeliveryPage />} />
            <Route path="home" element={<HomePage />} />
            <Route path="home/hero-images/new" element={<HeroImageCreatePage />} />
            <Route path="home/hero-images/:id/edit" element={<HeroImageEditPage />} />
            <Route
              path="home/promotional-messages/new"
              element={<PromoMessageCreatePage />}
            />
            <Route
              path="home/promotional-messages/:id/edit"
              element={<PromoMessageEditPage />}
            />
            <Route path="home/social-links/new" element={<SocialLinkCreatePage />} />
            <Route path="home/social-links/:id/edit" element={<SocialLinkEditPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<ProductCreatePage />} />
            <Route path="products/:id" element={<ProductEditPage />} />
            <Route path="option-presets" element={<OptionPresetsPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="categories/new" element={<CategoryCreatePage />} />
            <Route path="categories/:id/edit" element={<CategoryEditPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="media" element={<MediaPage />} />
            <Route path="media/new" element={<MediaUploadPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
