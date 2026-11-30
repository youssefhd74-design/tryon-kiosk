import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { DEMO } from './data/repo';

// split bundles: a kiosk never downloads the admin screens and vice versa
const KioskPage = lazy(() => import('./kiosk/KioskPage'));
const AdminHome = lazy(() => import('./admin/AdminHome'));
const StoreAdmin = lazy(() => import('./admin/StoreAdmin'));
const SuperAdmin = lazy(() => import('./super/SuperAdmin'));

// Routes (like Restauranto):
//   /:slug           the shop's kiosk screen (public)
//   /admin           stores I manage   -> /admin/:slug  manage one store (products, stock, settings, stats)
//   /super           superadmin: create stores, slugs, types, modules, admins
export default function App() {
  return (
    <Suspense fallback={<div className="grid h-full place-items-center text-white/60">Loading…</div>}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin" element={<AdminHome />} />
      <Route path="/admin/:slug" element={<StoreAdmin />} />
      <Route path="/super" element={<SuperAdmin />} />
      <Route path="/:slug" element={<KioskPage />} />
    </Routes>
    </Suspense>
  );
}

function Home() {
  return (
    <div className="admin grid min-h-full place-items-center p-6">
      <div className="card w-full max-w-md p-7">
        <h1 className="text-3xl font-extrabold leading-tight">Try-on kiosk</h1>
        <p className="mt-2 text-[15px] text-[#6b6470]">Each shop gets its own link. Staff manage stock in Admin; you manage shops in Superadmin.</p>
        {DEMO && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Demo mode: Firebase isn't configured yet, so data is saved on this device only.</p>}
        <div className="mt-6 grid gap-2">
          {DEMO && <Link className="btn btn-dark" to="/demo-beauty">Open beauty demo kiosk</Link>}
          {DEMO && <Link className="btn btn-dark" to="/demo-optics">Open optics demo kiosk</Link>}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link className="btn btn-light" to="/admin">Store admin</Link>
            <Link className="btn btn-light" to="/super">Superadmin</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
