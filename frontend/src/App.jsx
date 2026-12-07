// All app routes in one place.
//   Public:    /  /login  /register  /status
//   Protected: everything under /app, plus /print/trips/:id (requires sign-in)
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AppLayout from "./components/layout/AppLayout.jsx";
import ProtectedRoute from "./components/layout/ProtectedRoute.jsx";
import ScrollToTop from "./components/layout/ScrollToTop.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

// Signed-in pages are loaded on demand, so the landing page stays fast
// (e.g. the charting library only downloads when the Budget page opens).
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const CreateTripPage = lazy(() => import("./pages/CreateTripPage.jsx"));
const ItineraryPage = lazy(() => import("./pages/ItineraryPage.jsx"));
const ExploreMapPage = lazy(() => import("./pages/ExploreMapPage.jsx"));
const AssistantPage = lazy(() => import("./pages/AssistantPage.jsx"));
const BudgetPage = lazy(() => import("./pages/BudgetPage.jsx"));
const SavedTripsPage = lazy(() => import("./pages/SavedTripsPage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const SystemStatusPage = lazy(() => import("./pages/SystemStatusPage.jsx"));
const PrintTripPage = lazy(() => import("./pages/PrintTripPage.jsx"));

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-sage" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/status" element={<SystemStatusPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/print/trips/:tripId" element={<PrintTripPage />} />
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="trips" element={<SavedTripsPage />} />
            <Route path="trips/new" element={<CreateTripPage />} />
            <Route path="trips/:tripId" element={<ItineraryPage />} />
            <Route path="trips/:tripId/edit" element={<CreateTripPage />} />
            <Route path="map" element={<ExploreMapPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="budget" element={<BudgetPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
