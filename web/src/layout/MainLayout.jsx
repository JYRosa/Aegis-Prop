import { Outlet } from "react-router-dom";
import Header from "../components/Header.jsx";
import "./MainLayout.css";

export default function MainLayout() {
  return (
    <div className="layout">
      <div className="layout__glow layout__glow--one" aria-hidden="true" />
      <div className="layout__glow layout__glow--two" aria-hidden="true" />
      <Header />
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  );
}
