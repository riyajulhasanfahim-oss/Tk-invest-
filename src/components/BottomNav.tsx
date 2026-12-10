import React from 'react';
import { FileText, Headset, Home, Settings, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'transaction', label: 'Transaction', icon: FileText },
  { id: 'referral', label: 'Referral', icon: Users },
  { id: 'support', label: 'Support', icon: Headset },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function BottomNav() {
  const { state, activeTab, setActiveTab, openAuthModal } = useApp();

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-emerald-100 shadow-[0_-6px_24px_rgba(11,36,71,0.08)]"
    >
      <div className="max-w-5xl mx-auto grid grid-cols-5 items-center h-14 sm:h-16 px-1 sm:px-4">
        {NAV_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (!state.isAuthenticated) {
                  openAuthModal('login');
                  return;
                }
                setActiveTab(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                idx < NAV_ITEMS.length - 1 ? 'border-r border-slate-100' : ''
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] sm:w-[22px] sm:h-[22px] transition-colors ${
                  isActive
                    ? 'text-[#16a34a] stroke-[2.4]'
                    : 'text-[#1e3a5f] hover:text-[#16a34a]'
                }`}
              />
              <span
                className={`text-[10px] sm:text-xs font-bold whitespace-nowrap ${
                  isActive ? 'text-[#16a34a]' : 'text-[#0B2447]'
                }`}
              >
                {item.label}
              </span>
              {isActive && (
                <span className="absolute bottom-0.5 w-10 sm:w-16 h-1 rounded-full bg-[#16a34a]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
