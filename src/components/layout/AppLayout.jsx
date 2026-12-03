import { Suspense, useState } from 'react';
import { Outlet, useNavigation } from 'react-router';
import { PermissionGate } from '@/components/auth/guards';
import { FullPageLoader } from '@/components/ui';
import { useSettings } from '@/hooks/useLookups';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

function RouteProgress() {
  const navigation = useNavigation();
  if (navigation.state === 'idle') return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-brand-100">
      <div className="h-full w-1/3 bg-brand-600" style={{ animation: 'progress 1s ease-in-out infinite' }} />
      <style>{'@keyframes progress{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}'}</style>
    </div>
  );
}

/** Shell for every back-office page: sidebar + top bar + permission-checked content. */
export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  useSettings(); // loads company settings + currency once

  return (
    <div className="flex min-h-screen">
      <RouteProgress />
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <PermissionGate>
            <Suspense fallback={<FullPageLoader />}>
              <Outlet />
            </Suspense>
          </PermissionGate>
        </main>
      </div>
    </div>
  );
}
