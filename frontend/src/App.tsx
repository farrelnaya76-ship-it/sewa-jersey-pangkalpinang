import { useCallback, useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { HistoryView } from './components/HistoryView';
import { Navbar, type ActivePage } from './components/Navbar';
import { api, setAuthToken } from './services/api';
import type { CartItem, Product, Rental, RentalLocation, User } from './types';
import { getProductCartCapacity } from './utils/format';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activePage, setActivePage] = useState<ActivePage>('catalog');
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<RentalLocation[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingCheckoutRedirect, setPendingCheckoutRedirect] = useState(false);
  const [pendingCartProduct, setPendingCartProduct] = useState<Product | null>(null);

  const [userRentals, setUserRentals] = useState<Rental[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [adminRentals, setAdminRentals] = useState<Rental[]>([]);
  const [adminInventory, setAdminInventory] = useState<Product[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const loadCatalogAndLocations = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [prodRes, locRes] = await Promise.all([api.getProducts(), api.getLocations()]);
      setProducts(prodRes.products);
      setLocations(locRes.locations);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Gagal memuat katalog produk dari server.'
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadUserHistory = useCallback(async (targetUserId: number) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await api.getUserRentals(targetUserId);
      setUserRentals(res.rentals);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat penyewaan.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    setAdminLoading(true);
    try {
      const [rentalsRes, invRes] = await Promise.all([
        api.getAdminRentals(),
        api.getAdminInventory(),
      ]);
      setAdminRentals(rentalsRes.rentals);
      setAdminInventory(invRes.inventory);
    } catch {
      // Errors surface in view actions
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogAndLocations();
  }, [loadCatalogAndLocations]);

  function handleNavigate(page: ActivePage, sectionId?: string) {
    setActivePage(page);
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleAddToCart(product: Product) {
    if (!user) {
      setPendingCartProduct(product);
      setPendingCheckoutRedirect(false);
      setCartOpen(false);
      setActivePage('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    addProductToCart(product);
  }

  function addProductToCart(product: Product) {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product.product_id === product.product_id);
      if (existing) {
        const nextQty = Math.min(getProductCartCapacity(product), existing.quantity + 1);
        return prev.map((i) =>
          i.product.product_id === product.product_id ? { ...i, quantity: nextQty } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setCartOpen(true);
  }

  function handleUpdateCartQty(productId: number, quantity: number) {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((i) => i.product.product_id !== productId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.product.product_id === productId
          ? { ...i, quantity: Math.min(getProductCartCapacity(i.product), quantity) }
          : i
      )
    );
  }

  function handleRemoveCartItem(productId: number) {
    setCartItems((prev) => prev.filter((i) => i.product.product_id !== productId));
  }

  async function handleAuthSuccess(loggedInUser: User) {
    setUser(loggedInUser);
    if (loggedInUser.role === 'admin') {
      setPendingCheckoutRedirect(false);
      setActivePage('admin');
      await loadAdminData();
    } else {
      await loadUserHistory(loggedInUser.user_id);
      setActivePage('catalog');
      if (pendingCheckoutRedirect) {
        setPendingCheckoutRedirect(false);
        setCartOpen(true);
      }
    }

    if (pendingCartProduct) {
      addProductToCart(pendingCartProduct);
      setPendingCartProduct(null);
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setUserRentals([]);
    setAdminRentals([]);
    setAdminInventory([]);
    setPendingCartProduct(null);
    setActivePage('catalog');
  }

  async function handleCheckoutSuccess() {
    setCartOpen(false);
    await loadCatalogAndLocations();
    if (user) {
      await loadUserHistory(user.user_id);
      setActivePage('history');
    }
  }

  const totalCartUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#080d1a] text-slate-100">
      <Navbar
        user={user}
        activePage={activePage}
        cartCount={totalCartUnits}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {activePage === 'catalog' && (
          <CatalogView
            products={products}
            locations={locations}
            cartItems={cartItems}
            loading={catalogLoading}
            error={catalogError}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

        {activePage === 'auth' && (
          <AuthView
            pendingCheckoutNotice={pendingCheckoutRedirect}
            pendingCartProductName={pendingCartProduct?.product_name}
            onSuccess={handleAuthSuccess}
            onCancel={() => {
              setPendingCheckoutRedirect(false);
              setPendingCartProduct(null);
              setActivePage('catalog');
            }}
          />
        )}

        {activePage === 'history' && user && (
          <HistoryView
            rentals={userRentals}
            loading={historyLoading}
            error={historyError}
            onRefresh={async () => {
              await loadUserHistory(user.user_id);
              await loadCatalogAndLocations();
            }}
            onGoToCatalog={() => setActivePage('catalog')}
          />
        )}

        {activePage === 'admin' && user?.role === 'admin' && (
          <AdminView
            rentals={adminRentals}
            inventory={adminInventory}
            loading={adminLoading}
            onRefreshAll={async () => {
              await loadAdminData();
              await loadCatalogAndLocations();
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#070b16] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="font-medium text-slate-300">
            Sewa Jersey Pangkalpinang · Jl. Jenderal Sudirman No. 48, Bangka Belitung
          </p>
          <p>© {new Date().getFullYear()} Sewa Jersey Pangkalpinang. Seluruh hak cipta dilindungi.</p>
        </div>
      </footer>

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        locations={locations}
        user={user}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onRequireAuth={() => {
          setPendingCheckoutRedirect(true);
          setActivePage('auth');
        }}
        onCheckoutSuccess={handleCheckoutSuccess}
      />
    </div>
  );
}
