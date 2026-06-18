import { Routes, Route } from "react-router-dom";
import MainLayout from "./layout/MainLayout.jsx";
import MainPage from "./pages/MainPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import CommunityPage from "./pages/CommunityPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<MainPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="community" element={<CommunityPage />} />
      </Route>
    </Routes>
  );
}
