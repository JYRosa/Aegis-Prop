/**
 * API 공통 에러 클래스
 * status 코드와 함께 throw 하면 errorHandler가 일관된 JSON 응답을 반환합니다.
 */
export class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

/**
 * async 라우트 핸들러의 rejected Promise를 errorHandler로 전달합니다.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
