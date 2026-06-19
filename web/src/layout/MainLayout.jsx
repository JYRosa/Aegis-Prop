import { Outlet } from "react-router-dom";
import styled from "styled-components";
import Header from "../components/Header.jsx";

const Page = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: system-ui, -apple-system, sans-serif;
`;

const Content = styled.main`
  flex: 1;
  padding: 2rem 1.5rem;
  max-width: 960px;
  width: 100%;
  margin: 0 auto;
`;

export default function MainLayout() {
  return (
    <Page>
      <Header />
      <Content>
        <Outlet />
      </Content>
    </Page>
  );
}
