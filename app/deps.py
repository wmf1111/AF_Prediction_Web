"""FastAPI 依赖注入：认证与角色检查"""

from typing import Optional

from fastapi import Depends, Header, HTTPException

from .utils import decode_token


async def require_auth(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未提供认证令牌")
    token = authorization.split(" ")[1]
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="令牌无效或已过期")
    return payload


def require_role(role: str):
    async def role_checker(payload: dict = Depends(require_auth)):
        if payload.get("role") != role:
            raise HTTPException(status_code=403, detail="无权限访问此资源")
        return payload
    return role_checker
