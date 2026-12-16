import React, { Suspense, lazy } from 'react';
import { Route, Routes, BrowserRouter as Router } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import HomePage from './pages/HomePage';
import ProjectsPage from './pages/ProjectsPage';
import HighlightsPage from './pages/HighlightsPage';
import GamesPage from './pages/GamesPage';

// Stores and admin load on demand, so the main site bundle stays small.
const StorePage = lazy(() => import('./pages/store/StorePage'));
const ProductPage = lazy(() => import('./pages/store/ProductPage'));
const StoreAdminPage = lazy(() => import('./pages/admin/StoreAdminPage'));

function App() {
    return (
        <Router>
            <ScrollToTop />
            <Suspense fallback={<div className="min-h-screen bg-[rgb(var(--ink))]" />}>
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/highlights" element={<HighlightsPage />} />
                    <Route path="/play" element={<GamesPage />} />
                    <Route path="/motor" element={<StorePage store="motor" />} />
                    <Route path="/motor/:slug" element={<ProductPage store="motor" />} />
                    <Route path="/reloj" element={<StorePage store="reloj" />} />
                    <Route path="/reloj/:slug" element={<ProductPage store="reloj" />} />
                    <Route path="/admin/tienda" element={<StoreAdminPage />} />
                </Routes>
            </Suspense>
        </Router>
    );
}

export default App;
