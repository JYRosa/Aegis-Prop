# 1. Base 이미지 설정 (안정적인 최신 LTS 버전)
FROM node:20-alpine

# 2. 작업 디렉토리 생성
WORKDIR /app

# 3. 패키지 파일과 Prisma 폴더 먼저 복사 (캐시 활용을 위해)
COPY package.json package-lock.json ./
COPY prisma ./prisma/

# 4. 패키지 설치
RUN npm install

# 5. Prisma Client 생성 (도커 환경에 맞춰 재성성해야 함)
RUN npx prisma generate

# 6. 나머지 프로젝트 코드 복사
COPY . .

# 7. 포트 노출 (Express 기본 포트 3000번 가정)
EXPOSE 3000

# 8. 앱 실행 명령어 (package.json의 start 스크립트에 맞게 수정)
# 예: npm run start, npm run dev 등
CMD ["npm", "run", "start"]