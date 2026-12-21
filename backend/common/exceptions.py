from rest_framework import status
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    Throttled,
    ValidationError,
)
from rest_framework.views import exception_handler
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError


# region: api_error
class ApiError(APIException):
    """우리가 일부러 일으키는 오류. code는 프론트가 안내 문구를 고르는 열쇠예요."""

    def __init__(self, code, message, status_code=400, detail=None):
        super().__init__(message, code)
        self.status_code, self.code, self.message, self.extra = (
            status_code,
            code,
            message,
            detail or {},
        )


# endregion


# region: handler
def api_exception_handler(exc, context):
    """모든 오류를 {"code", "message", "detail"} 한 가지 모양으로 바꿔요 (기획서 6.1)."""
    response = exception_handler(exc, context)
    if response is None:  # 예상 못 한 오류(500)는 장고에 맡겨요
        return None

    detail = {}
    if isinstance(exc, ApiError):
        code, message, detail = exc.code, exc.message, exc.extra
    elif isinstance(exc, (InvalidToken, TokenError)):
        expired = "expired" in str(getattr(exc, "detail", exc)).lower()
        code = "TOKEN_EXPIRED" if expired else "TOKEN_INVALID"
        message = (
            "로그인 시간이 끝났어요. 다시 로그인해 주세요."
            if expired
            else "로그인 정보가 올바르지 않아요."
        )
    elif isinstance(
        exc, AuthenticationFailed
    ):  # 이메일·비밀번호 불일치 (어느 쪽이 틀렸는지 알려 주지 않아요)
        code, message = "TOKEN_INVALID", "이메일이나 비밀번호를 다시 확인해 주세요."
    elif isinstance(exc, NotAuthenticated):
        code, message = "TOKEN_INVALID", "로그인이 필요해요."
    elif isinstance(exc, PermissionDenied):
        code = exc.get_codes() if isinstance(exc.get_codes(), str) else "FORBIDDEN"
        code = "NOT_OWNER" if code == "NOT_OWNER" else "FORBIDDEN"
        message = str(exc.detail)
    elif isinstance(exc, ValidationError):
        code, message, detail = "VALIDATION_ERROR", "입력한 내용을 확인해 주세요.", response.data
    elif isinstance(exc, NotFound):
        code, message = "NOT_FOUND", "찾을 수 없어요."
    elif isinstance(exc, Throttled):
        code, message = "THROTTLED", "요청이 너무 많아요. 잠시 뒤에 다시 해 주세요."
        detail = {"wait_seconds": exc.wait}
    else:
        code, message = "ERROR", str(getattr(exc, "detail", exc))

    response.data = {"code": code, "message": message, "detail": detail}
    return response


# endregion
