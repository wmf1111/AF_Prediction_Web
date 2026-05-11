"""认证路由：注册 / 登录 / 忘记密码 / 重置密码 / 获取用户信息"""

from fastapi import APIRouter, Depends, HTTPException

from ..database import get_connection
from ..schemas import RegisterRequest, LoginRequest, ForgotPasswordVerifyRequest, ResetPasswordRequest
from ..utils import pwd_context, create_token
from ..deps import require_auth

router = APIRouter(prefix="/api/auth", tags=["认证"])


@router.post("/register")
async def register(req: RegisterRequest):
    role = req.role
    if role not in ("doctor", "patient"):
        raise HTTPException(status_code=400, detail="角色必须是 doctor 或 patient")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="密码至少6个字符")
    if not req.disclaimer_accepted:
        raise HTTPException(status_code=400, detail="请先同意免责声明")

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM users WHERE username = %s", (req.username,))
            if cursor.fetchone():
                raise HTTPException(status_code=400, detail="用户名已存在")

            hash_pw = pwd_context.hash(req.password)
            hash_answer = pwd_context.hash(req.security_answer) if req.security_answer else ""
            cursor.execute(
                "INSERT INTO users (username, password_hash, role, security_answer, disclaimer_accepted) "
                "VALUES (%s,%s,%s,%s,%s)",
                (req.username, hash_pw, role, hash_answer, 1),
            )
            conn.commit()
            user_id = cursor.lastrowid

        token = create_token({
            "user_id": user_id, "username": req.username, "role": role,
        })
        return {
            "token": token,
            "user": {"id": user_id, "username": req.username, "role": role, "profile_completed": False},
        }
    finally:
        conn.close()


@router.post("/login")
async def login(req: LoginRequest):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, username, password_hash, role, profile_completed FROM users WHERE username = %s",
                (req.username,),
            )
            user = cursor.fetchone()
            if not user or not pwd_context.verify(req.password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="用户名或密码错误")

            token = create_token({
                "user_id": user["id"], "username": user["username"], "role": user["role"],
            })
            return {
                "token": token,
                "user": {
                    "id": user["id"], "username": user["username"],
                    "role": user["role"],
                    "profile_completed": bool(user["profile_completed"]),
                },
            }
    finally:
        conn.close()


@router.post("/forgot-password/verify")
async def forgot_password_verify(req: ForgotPasswordVerifyRequest):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, security_answer FROM users WHERE username = %s",
                (req.username,),
            )
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="账号不存在")
            if not user["security_answer"]:
                raise HTTPException(status_code=400, detail="该账号未设置密保答案，无法通过此方式重置密码")
            if not pwd_context.verify(req.security_answer, user["security_answer"]):
                raise HTTPException(status_code=400, detail="密保答案错误")
            return {"verified": True, "username": req.username}
    finally:
        conn.close()


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM users WHERE username = %s", (req.username,))
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="账号不存在")
            hash_pw = pwd_context.hash(req.new_password)
            cursor.execute("UPDATE users SET password_hash = %s WHERE username = %s", (hash_pw, req.username))
            conn.commit()
            return {"message": "密码重置成功"}
    finally:
        conn.close()


@router.get("/me")
async def get_me(payload: dict = Depends(require_auth)):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, username, role, profile_completed, age, gender, height, weight FROM users WHERE id = %s",
                (payload["user_id"]),
            )
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="用户不存在")
            return {"user": user}
    finally:
        conn.close()
