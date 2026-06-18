import { Link } from "react-router-dom";
import styled from "styled-components";

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4rem;
`;

const HeroGrid = styled.section`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5rem;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const Hero = styled.article`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 1.25rem;
  padding: 3rem 2.25rem;
  border-radius: 24px;
  background: ${({ $variant }) =>
    $variant === "contract"
      ? "linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)"
      : "linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)"};
  color: #ffffff;

  @media (max-width: 768px) {
    padding: 2.5rem 1.5rem;
  }
`;

const HeroTitle = styled.h2`
  margin: 0;
  font-size: 2rem;
  line-height: 1.25;
  font-weight: 800;
  letter-spacing: -0.02em;

  @media (max-width: 768px) {
    font-size: 1.6rem;
  }
`;

const HeroSubtitle = styled.p`
  margin: 0;
  flex: 1;
  font-size: 1.05rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.85);

  @media (max-width: 768px) {
    font-size: 0.95rem;
  }
`;

const CTAButton = styled(Link)`
  align-self: flex-start;
  margin-top: 0.5rem;
  padding: 0.85rem 2rem;
  border-radius: 9999px;
  background: #ffffff;
  color: #111827;
  font-size: 1rem;
  font-weight: 700;
  text-decoration: none;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 24px rgba(0, 0, 0, 0.18);
  }
`;

const Features = styled.section`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5rem;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.article`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 2rem 1.75rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.1);
  }
`;

const CardIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: #eff6ff;
  font-size: 1.5rem;
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #111827;
`;

const CardText = styled.p`
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: #4b5563;
`;

const FEATURES = [
  {
    icon: "🏠",
    title: "검증된 매물",
    text: "AI가 시세와 등기 정보를 교차 검증해 신뢰할 수 있는 매물만 보여드립니다.",
  },
  {
    icon: "🔒",
    title: "안전한 거래",
    text: "계약부터 정산까지 안전결제로 보호되어 사기 걱정 없이 거래할 수 있습니다.",
  },
  {
    icon: "⚡",
    title: "빠른 매칭",
    text: "원하는 조건을 등록하면 딱 맞는 매물을 실시간으로 추천해 드립니다.",
  },
];

export default function MainPage() {
  return (
    <Page>
      <HeroGrid>
        <Hero $variant="value">
          <HeroTitle>숨은 독소조항 <br></br>리스크 점검이 필요할 때</HeroTitle>
          <HeroSubtitle>
            검증된 매물과 안전한 거래로, 집을 찾는 모든 순간을 더 똑똑하고
            안심되게 만들어 드립니다.
          </HeroSubtitle>
          <CTAButton to="/login">시작하기</CTAButton>
        </Hero>

        <Hero $variant="contract">
          <HeroTitle>자산을 지키는 전자계약</HeroTitle>
          <HeroSubtitle>
            전자계약+안전결제로 소중한 자산을 보호하고,
            <br></br>
            계약 과정을 한 번에 끝내세요.
          </HeroSubtitle>
          <CTAButton to="/community">전자계약 알아보기</CTAButton>
        </Hero>
      </HeroGrid>

      <Features>
        {FEATURES.map((feature) => (
          <Card key={feature.title}>
            <CardIcon>{feature.icon}</CardIcon>
            <CardTitle>{feature.title}</CardTitle>
            <CardText>{feature.text}</CardText>
          </Card>
        ))}
      </Features>
    </Page>
  );
}
