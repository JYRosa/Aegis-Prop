import { Routes, Route } from "react-router-dom";
import MainLayout from "./layout/MainLayout.jsx";
import MainPage from "./pages/MainPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import AddRolePage from "./pages/AddRolePage.jsx";
import CommunityPage from "./pages/CommunityPage.jsx";
import MyPage from "./pages/MyPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<MainPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="account/roles" element={<AddRolePage />} />
        <Route path="account" element={<MyPage />} />
        <Route path="community" element={<CommunityPage />} />
      </Route>
    </Routes>
  );
}
