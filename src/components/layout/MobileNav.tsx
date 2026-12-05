import { BarChart3, BookMarked, Brain, Gamepad2, Home, Stethoscope } from 'lucide-react';
import type { PageRoute } from '../../types';

interface MobileNavProps {
  route: PageRoute;
  onNavigate: (r: PageRoute) => void;
}

const ITEMS: Array<{ id: PageRoute; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'texts', label: 'Тексты', icon: Brain },
  { id: 'memory', label: 'Мемори', icon: Gamepad2 },
  { id: 'psychologist', label: 'Психолог', icon: Stethoscope },
  { id: 'library', label: 'Свои', icon: BookMarked },
  { id: 'progress', label: 'Успехи', icon: BarChart3 },
];

export function MobileNav({ route, onNavigate }: MobileNavProps) {
  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--surface-card)]/94 backdrop-blur-xl border-t border-[var(--border-subtle)] px-1 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-6 h-15">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-display font-bold transition cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span
                className={`p-1.5 rounded-xl transition ${
                  active ? 'bg-blue-50 dark:bg-blue-500/15' : ''
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
