'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export function DashboardShell({
  portalTitle,
  navItems,
  activeTab,
  onSelectTab,
  unreadNotifications = 0,
  children,
}: {
  portalTitle: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-ivory flex flex-col lg:flex-row">
      {/* Desktop & Mobile Sidebar */}
      <aside
        aria-label={`${portalTitle} navigation`}
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-midnight text-white flex flex-col border-r border-gold/20 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link href="/" className="rounded-lg bg-white px-2.5 py-1">
            <Image src="/images/border-logo.svg" alt="BORDER" width={128} height={30} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="lg:hidden rounded-lg p-1 text-ivory/75 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/10">
          <div className="text-[11px] font-bold uppercase tracking-widest text-gold">
            {portalTitle}
          </div>
          <div className="text-sm font-semibold truncate mt-0.5">{user?.fullName || 'Loading...'}</div>
          <div className="text-xs text-ivory/60 truncate">{user?.email}</div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gold text-midnight shadow-sm'
                    : 'text-ivory/80 hover:bg-royal/70 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && Number(item.badge) > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-midnight text-gold' : 'bg-gold/20 text-gold'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/15 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout Securely
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-royal/10 bg-white/95 backdrop-blur px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden rounded-lg border border-royal/15 p-2 text-midnight cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-midnight capitalize">
              {navItems.find((i) => i.id === activeTab)?.label || portalTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('notifications')}
              aria-label="Notifications"
              className="relative rounded-xl border border-royal/15 p-2 text-midnight hover:border-gold cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-gold px-1.5 text-[10px] font-bold text-midnight">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <Link
              href="/"
              className="hidden sm:inline-block rounded-xl border border-royal/15 px-3 py-1.5 text-xs font-semibold text-midnight hover:border-gold"
            >
              Public Site
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
