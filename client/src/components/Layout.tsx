import { NavLink, Outlet } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/prospects', label: 'Prospects' },
  { to: '/pipeline', label: 'Sales Pipeline' },
  { to: '/activities', label: 'Activities' },
  { to: '/weekly-planner', label: 'Weekly Planner' },
  { to: '/marketing-hub', label: 'Marketing Hub' },
  { to: '/ai-advisor', label: 'AI Business Advisor' },
  { to: '/reports', label: 'Reports' },
  { to: '/settings', label: 'Settings' },
];

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="hidden w-64 shrink-0 flex-col bg-[#0b1f33] text-slate-200 md:flex">
        <div className="px-6 py-6 border-b border-white/10">
          <div className="text-xl font-bold tracking-wide text-white">UNLEASHED</div>
          <div className="text-xs uppercase tracking-widest text-cyan-300">
            New Business Command Centre
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `mb-1 flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 px-6 py-4 text-xs text-slate-400">
          Unleashed Solutions · Phase 1
        </div>
      </aside>

      {/* Mobile top nav */}
      <div className="fixed inset-x-0 top-0 z-20 flex items-center justify-between bg-[#0b1f33] px-4 py-3 text-white md:hidden">
        <div className="font-bold">UNLEASHED Command Centre</div>
      </div>
      <nav className="fixed inset-x-0 top-12 z-10 flex gap-1 overflow-x-auto bg-[#0b1f33]/95 px-2 py-2 text-xs text-slate-200 md:hidden">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `whitespace-nowrap rounded-md px-3 py-1.5 ${
                isActive ? 'bg-cyan-500/30 text-cyan-200' : 'text-slate-300'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto px-4 pb-10 pt-24 md:pt-8 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
