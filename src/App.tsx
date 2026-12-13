import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import SectionPage from './pages/SectionPage'
import ContentPageView from './pages/ContentPageView'
import ProductPage from './pages/ProductPage'
import CartPage from './pages/CartPage'
import OrderDonePage from './pages/OrderDonePage'
import NotFoundPage from './pages/NotFoundPage'

// Розділи з content/site.json обслуговують два загальні маршрути; їхній вид залежить від "type".
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="product/:productId" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="order-done" element={<OrderDonePage />} />
        <Route path=":sectionId" element={<SectionPage />} />
        <Route path=":sectionId/:pageId" element={<ContentPageView />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
