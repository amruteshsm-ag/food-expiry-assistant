import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import AlertBanner from "./components/AlertBanner";
import Dashboard from "./pages/Dashboard";
import FoodInventory from "./pages/FoodInventory";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <AlertBanner />
      <main className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<FoodInventory />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;