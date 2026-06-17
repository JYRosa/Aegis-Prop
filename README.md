# Fullstack Project

웹 + 앱 + 백엔드를 하나의 저장소에서 관리하는 모노레포 구조입니다.

## 구조

```
fullstack-project/
├── backend/        # Node.js + Express API 서버 (웹/앱 공용 백엔드)
│   └── src/
│       ├── index.js          # 서버 진입점
│       ├── routes/           # 라우트 정의
│       ├── controllers/      # 요청 처리 로직
│       ├── models/           # 데이터 모델
│       ├── middleware/       # 미들웨어
│       └── config/           # 설정
├── web/            # React + Vite 웹 프론트엔드
│   └── src/
│       ├── components/
│       ├── pages/
│       └── api/
├── mobile/         # React Native + Expo 앱 프론트엔드
│   └── src/
│       ├── screens/
│       ├── components/
│       └── api/
├── shared/         # 웹/앱/백엔드 공용 코드 (타입, 상수 등)
└── package.json    # 루트 워크스페이스 설정
```

## 사전 준비

- Node.js (LTS 권장)
- Expo Go 앱 (실기기에서 모바일 테스트 시) 또는 Android/iOS 시뮬레이터

## 설치

각 폴더에서 의존성을 설치합니다.

```bash
cd backend && npm install
cd ../web && npm install
cd ../mobile && npm install
```

## 실행

### 1. 백엔드 (포트 4000)

```bash
cd backend
npm run dev
```

- Health check: http://localhost:4000/api/health
- Users API: http://localhost:4000/api/users

### 2. 웹 (포트 5173)

```bash
cd web
npm run dev
```

`/api` 요청은 Vite 프록시를 통해 백엔드(4000)로 전달됩니다.

### 3. 모바일 (Expo)

```bash
cd mobile
npm start
```

- 안드로이드 에뮬레이터: API 주소가 자동으로 `10.0.2.2`로 설정됩니다.
- iOS 시뮬레이터/웹: `localhost` 사용.
- 실기기(Expo Go): `mobile/src/api/client.js`의 호스트를 PC의 LAN IP로 변경하세요.

## 기술 스택

| 영역       | 기술                       |
| ---------- | -------------------------- |
| 웹 프론트  | React, Vite                |
| 앱 프론트  | React Native, Expo         |
| 백엔드     | Node.js, Express           |
