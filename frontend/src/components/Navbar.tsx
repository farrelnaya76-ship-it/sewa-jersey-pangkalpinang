import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { User } from '../types';

export type ActivePage = 'catalog' | 'history' | 'admin' | 'auth';

interface NavbarProps {
  user: User | null;
  activePage: ActivePage;
  cartCount: number;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  activePage,
  cartCount,
  onNavigate,
  onOpenCart,
  onLogout,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-amber-400 border-amber-400'
        : 'text-slate-300 border-transparent hover:text-white hover:border-slate-600'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#080d1a]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onNavigate('catalog');
          }}
          aria-label="Sewa Jersey Pangkalpinang — halaman utama"
          className="group inline-flex items-center gap-2.5 whitespace-nowrap text-left shrink-0 cursor-pointer"
        >
          <span className="block h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#080d1a] sm:h-[72px] sm:w-[72px]">
            <img
              src="/images/sewa-jersey-pangkalpinang-logo.png"
              alt=""
              aria-hidden="true"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white transition-colors group-hover:text-amber-400">
              Sewa Jersey
            </span>
            <span className="text-[9px] font-semibold tracking-[0.2em] text-amber-400 sm:text-[10px]">
              PANGKALPINANG
            </span>
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className={`${navLinkClass(activePage === 'catalog')} cursor-pointer`}
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('catalog', 'lokasi-toko')}
            className={`${navLinkClass(false)} cursor-pointer`}
          >
            Lokasi Toko
          </button>
          {user && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className={`${navLinkClass(activePage === 'history')} cursor-pointer`}
            >
              Riwayat Penyewaan
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`${navLinkClass(activePage === 'admin')} cursor-pointer`}
            >
              Kelola Pesanan
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-200 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>Keranjang</span>
            {cartCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-amber-400 font-semibold">
                ({cartCount})
              </span>
            )}
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              title={`Masuk sebagai ${user.full_name} (${user.role})`}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 hover:border-amber-400/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Keluar · {user.full_name.split(' ')[0]}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk / Daftar
            </button>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Buka Keranjang Sewa"
            className="relative p-2 text-slate-200 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 font-mono text-[11px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Menu Navigasi"
            className="p-2 text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0b1222] px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('catalog');
            }}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
          >
            Katalog Jersey & Bola
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('catalog', 'lokasi-toko');
            }}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
          >
            Lokasi Toko Pangkalpinang
          </button>
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('history');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
            >
              Riwayat Penyewaan
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('admin');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-amber-300 hover:bg-slate-800/70"
            >
              Kelola Pesanan (Admin)
            </button>
          )}
          <div className="pt-2 border-t border-slate-800">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full px-4 py-2.5 rounded-lg text-sm font-semibold border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                Keluar ({user.full_name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate('auth');
                }}
                className="w-full px-4 py-2.5 rounded-lg text-sm font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400"
              >
                Masuk / Daftar Akun
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
