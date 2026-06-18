# --- 1단계: 빌드 환경 (요리사) ---
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# Vite의 기본 포트인 5173번을 엽니다.
EXPOSE 5173
# 리액트 코드를 정적 파일로 압축 (Vite를 쓰신다면 아래 build 대신 다른 명령어일 수 있습니다)
CMD ["npm", "run", "dev", "--", "--host"]


# --- 2단계: 실행 환경 (서빙 직원) ---
FROM nginx:alpine

# 1단계(builder)에서 완성된 결과물만 Nginx의 서빙 폴더로 복사
# 주의: Create React App은 /app/build 이고, Vite는 /app/dist 입니다. 본인 환경에 맞게 수정하세요!
COPY --from=builder /app/dist /usr/share/nginx/html

# Nginx의 기본 포트인 80번을 열어줍니다.
EXPOSE 80

# Nginx 실행
CMD ["nginx", "-g", "daemon off;"]