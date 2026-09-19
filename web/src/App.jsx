import { Routes, Route } from "react-router-dom";
import MainLayout from "./layout/MainLayout.jsx";
import MainPage from "./pages/MainPage.jsx";
import ContractAnalyzePage from "./pages/ContractAnalyzePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import CommunityPage from "./pages/CommunityPage.jsx";
import PostDetailPage from "./pages/PostDetailPage.jsx";
import MyPage from "./pages/MyPage.jsx";
import AnalysisHistoryDetailPage from "./pages/AnalysisHistoryDetailPage.jsx";
import RequireAuth from "./auth/RequireAuth.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<MainPage />} />
        <Route
          path="analyze"
          element={
            <RequireAuth>
              <ContractAnalyzePage />
            </RequireAuth>
          }
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route
          path="account"
          element={
            <RequireAuth>
              <MyPage />
            </RequireAuth>
          }
        />
        <Route
          path="account/analyses/:analysisId"
          element={
            <RequireAuth>
              <AnalysisHistoryDetailPage />
            </RequireAuth>
          }
        />
        <Route path="community" element={<CommunityPage />} />
        <Route path="community/:postId" element={<PostDetailPage />} />
      </Route>
    </Routes>
  );
}
