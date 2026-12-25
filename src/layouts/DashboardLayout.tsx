import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '@/components/app-sidebar';
import { TopBar } from '@/components/top-bar';
import { CommandPalette } from '@/components/command-palette';
import { AutoScan } from '@/components/auto-scan';

export function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  return (
    <div className="flex h-dvh flex-col md:flex-row overflow-hidden">
      <AppSidebar onSearch={() => setOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main key={pathname} className="flex-1 overflow-y-auto p-3 sm:p-6">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={open} setOpen={setOpen} />
      <AutoScan />
    </div>
  );
}
