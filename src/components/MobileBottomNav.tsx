import React from 'react';
import { TabMode } from '../types';
import { Sun, BookOpen, Clock, ListChecks, Menu } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: TabMode;
  onTabChange: (tab: TabMode) => void;
  onOpenMenu: () => void;
  isTimerRunning?: boolean;
  revisionCount?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenMenu,
  isTimerRunning = false,
  revisionCount = 0
}) => {
  const items: Array<{
    id: TabMode | 'menu';
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
    isLive?: boolean;
  }> = [
    {
      id: 'hoje',
      label: 'Hoje',
      icon: Sun,
      badge: revisionCount > 0 ? (revisionCount > 99 ? '99+' : String(revisionCount)) : undefined
    },
    { id: 'pontos', label: 'Cronograma', icon: BookOpen },
    { id: 'foco', label: 'Foco', icon: Clock, isLive: isTimerRunning },
    { id: 'simulados', label: 'Simulados', icon: ListChecks },
    { id: 'menu', label: 'Mais', icon: Menu }
  ];

  const isMenuTabActive =
    activeTab === 'organizacao_semanal' ||
    activeTab === 'revisao' ||
    activeTab === 'caderno_erros' ||
    activeTab === 'editais' ||
    activeTab === 'desempenho';

  return (
    <nav
      aria-label="Navegação rápida"
      className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white border-t border-zinc-200 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-5 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === 'menu' ? isMenuTabActive : activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'menu') {
                  onOpenMenu();
                } else {
                  onTabChange(item.id);
                }
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-zinc-900 font-semibold' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                {item.isLive && (
                  <span
                    className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
                    aria-label="Timer ativo"
                  />
                )}
                {item.badge && (
                  <span className="absolute -top-1.5 -right-3 min-w-[16px] h-4 px-1 rounded-full bg-zinc-900 text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-zinc-900" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
