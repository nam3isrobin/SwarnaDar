'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calculator, Coins, Landmark, Menu, ShieldCheck, X } from 'lucide-react';

export interface NavbarLabels {
  appName: string;
  appNativeName: string;
  appTagline: string;
  dashboard: string;
  calculator: string;
  portfolio: string;
  dutyBadge: string;
  openMenu: string;
  closeMenu: string;
}

export interface NavbarProps {
  labels: NavbarLabels;
}

/**
 * Responsive Heritage Maroon & Antique Gold top navigation bar.
 * Renders horizontal navigation on md+ viewports and a full-width
 * collapsible drawer on mobile (< md) to prevent horizontal overflow.
 */
export function Navbar({ labels }: NavbarProps) {
  const pathname = usePathname();
  const [openForPathname, setOpenForPathname] = useState<string | null>(null);
  const menuOpen = openForPathname === pathname;

  const navItems = [
    { href: '/', label: labels.dashboard, Icon: Coins },
    { href: '/calculator', label: labels.calculator, Icon: Calculator },
    { href: '/portfolio', label: labels.portfolio, Icon: Landmark },
  ] as const;

  return (
    <header className="bg-maroon-900 text-ivory-50 border-b border-gold-500/40 relative z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-4">
        <Link
          href="/"
          onClick={() => setOpenForPathname(null)}
          className="flex items-center gap-2.5 sm:gap-3 group min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-300 via-gold-500 to-gold-600 text-maroon-950 flex items-center justify-center shadow-md font-display font-bold text-lg shrink-0">
            स्व
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-gold-100 group-hover:text-gold-300 transition-colors truncate">
                {labels.appName}
              </span>
              <span className="text-xs text-gold-300/80 hidden sm:inline shrink-0">
                {labels.appNativeName}
              </span>
            </div>
            <p className="text-[11px] text-ivory-200/80 hidden md:block truncate">
              {labels.appTagline}
            </p>
          </div>
        </Link>

        {/* Desktop horizontal navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 lg:gap-2 shrink-0"
        >
          {navItems.map(({ href, label, Icon }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-maroon-700/80 text-gold-100'
                    : 'text-ivory-100 hover:bg-maroon-700/70 hover:text-gold-100'
                }`}
              >
                <Icon className="w-4 h-4 text-gold-300 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
          <span className="hidden lg:inline-flex items-center gap-1 ml-2 px-2.5 py-1 rounded-full bg-maroon-950/70 border border-gold-500/30 text-[11px] text-gold-300 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {labels.dutyBadge}
          </span>
        </nav>

        {/* Mobile hamburger button */}
        <button
          type="button"
          onClick={() =>
            setOpenForPathname((prev) => (prev === pathname ? null : pathname))
          }
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
          className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-gold-500/30 bg-maroon-950/50 text-gold-100 hover:bg-maroon-700/70 hover:text-gold-300 transition-colors shrink-0"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile full-width maroon/gold navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="md:hidden w-full bg-maroon-950 border-t border-gold-500/30 shadow-lg"
        >
          <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col gap-1.5">
            {navItems.map(({ href, label, Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpenForPathname(null)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-maroon-900 text-gold-100 border border-gold-500/40'
                      : 'text-ivory-100 hover:bg-maroon-900/70 hover:text-gold-100'
                  }`}
                >
                  <Icon className="w-4 h-4 text-gold-300 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
            <div className="pt-2 mt-1 border-t border-maroon-700/50">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-maroon-900/90 border border-gold-500/30 text-xs text-gold-300 max-w-full">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{labels.dutyBadge}</span>
              </span>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
