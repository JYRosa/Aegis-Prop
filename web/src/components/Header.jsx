import { NavLink } from "react-router-dom";
import styled from "styled-components";

const Bar = styled.header`
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 0 1.5rem;
  height: 56px;
  background: #111827;
  color: #f9fafb;
`;

const Brand = styled(NavLink)`
  font-weight: 700;
  font-size: 1.1rem;
  color: #f9fafb;
  text-decoration: none;
`;

const Nav = styled.nav`
  display: flex;
  gap: 1rem;
  margin-left: auto;
`;

const StyledLink = styled(NavLink)`
  color: #d1d5db;
  text-decoration: none;
  font-size: 0.95rem;
  transition: color 0.15s ease;

  &:hover {
    color: #ffffff;
  }

  &.active {
    color: #60a5fa;
    font-weight: 600;
  }
`;

export default function Header() {
  return (
    <Bar>
      <Brand to="/">Aegis-Prop</Brand>
      <Nav>
        <StyledLink to="/" end>
          메인
        </StyledLink>
        <StyledLink to="/community">커뮤니티</StyledLink>
        <StyledLink to="/login">로그인</StyledLink>
      </Nav>
    </Bar>
  );
}
