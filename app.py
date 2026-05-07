import io
import os
import json
import secrets
import pickle
import traceback
from datetime import datetime, timedelta
from typing import Optional

import numpy as np
import pandas as pd
import onnxruntime as ort
import pymysql
import httpx
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, Header
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from contextlib import asynccontextmanager
import uvicorn

# ==================== 1. 配置 ==================== #
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", secrets.token_urlsafe(32))
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24

MYSQL_CONFIG = {
    "host": os.getenv("MYSQL_HOST", "localhost"),
    "port": int(os.getenv("MYSQL_PORT", 3306)),
    "user": os.getenv("MYSQL_USER", "root"),
    "password": os.getenv("MYSQL_PASSWORD", "123456"),
    "database": os.getenv("MYSQL_DB", "af_predict"),
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
}

DEEPSEEK_API_KEY = "sk-b21487785bb24099a09499ef36279b46"
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
DEEPSEEK_MODEL = "deepseek-chat"

# 模型核心参数
MAX_POINTS = 404
NUM_FEATURES = 24
LAB_FEATURES = 8

# ==================== 2. 应用初始化 ==================== #
@asynccontextmanager
async def lifespan(application: FastAPI):
    # 启动时：数据库建表 + 默认账号
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            default_accounts = [
                ("admin", "admin123", "doctor", "张医生"),
                ("patient", "patient123", "patient", "李患者"),
            ]
            for username, password, role, name in default_accounts:
                cursor.execute("SELECT id FROM users WHERE username = %s", (username,))
                if not cursor.fetchone():
                    hash_pw = pwd_context.hash(password)
                    cursor.execute(
                        "INSERT INTO users (username, password_hash, role, name) VALUES (%s, %s, %s, %s)",
                        (username, hash_pw, role, name),
                    )
            conn.commit()
    finally:
        conn.close()
    print("默认账号就绪：admin/admin123 (医生)  |  patient/patient123 (患者)")
    yield

app = FastAPI(title="房颤术后复发风险预测系统", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ==================== 3. 全局加载模型 ==================== #
print("正在加载预处理参数与 ONNX 模型...")
try:
    with open("models/web_scaler.pkl", "rb") as f:
        scaler_data = pickle.load(f)
    OPTIMAL_THRESHOLD = scaler_data.get("optimal_threshold", 0.5)
    ort_session = ort.InferenceSession("models/web_model.onnx")
    print(f"模型加载完成，黄金阈值: {OPTIMAL_THRESHOLD:.4f}")
except Exception as e:
    print(f"模型加载失败: {e}")
    OPTIMAL_THRESHOLD = 0.5
    ort_session = None

# ==================== 4. Pydantic 模型 ==================== #
class RegisterRequest(BaseModel):
    username: str
    password: str
    role: str = "patient"
    name: str

class LoginRequest(BaseModel):
    username: str
    password: str

class ChatRequest(BaseModel):
    message: str
    history: list = []

# ==================== 5. 数据库工具 ==================== #
def get_connection():
    return pymysql.connect(**MYSQL_CONFIG)

# ==================== 6. JWT 工具 ==================== #
def create_token(data: dict) -> str:
    to_encode = data.copy()
    to_encode["exp"] = datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS)
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except JWTError:
        return None

# ==================== 7. 认证依赖 ==================== #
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

# ==================== 8. API: 认证路由 ==================== #
@app.post("/api/auth/register")
async def register(req: RegisterRequest):
    role = req.role
    if role not in ("doctor", "patient"):
        raise HTTPException(status_code=400, detail="角色必须是 doctor 或 patient")
    if len(req.username) < 3:
        raise HTTPException(status_code=400, detail="用户名至少3个字符")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="密码至少6个字符")

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM users WHERE username = %s", (req.username,))
            if cursor.fetchone():
                raise HTTPException(status_code=400, detail="用户名已存在")

            hash_pw = pwd_context.hash(req.password)
            cursor.execute(
                "INSERT INTO users (username, password_hash, role, name) VALUES (%s, %s, %s, %s)",
                (req.username, hash_pw, role, req.name),
            )
            conn.commit()
            user_id = cursor.lastrowid

        token = create_token({
            "user_id": user_id, "username": req.username,
            "role": role, "name": req.name,
        })
        return {
            "token": token,
            "user": {"id": user_id, "username": req.username, "role": role, "name": req.name},
        }
    finally:
        conn.close()

@app.post("/api/auth/login")
async def login(req: LoginRequest):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, username, password_hash, role, name FROM users WHERE username = %s",
                (req.username,),
            )
            user = cursor.fetchone()
            if not user or not pwd_context.verify(req.password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="用户名或密码错误")

            token = create_token({
                "user_id": user["id"], "username": user["username"],
                "role": user["role"], "name": user["name"],
            })
            return {
                "token": token,
                "user": {"id": user["id"], "username": user["username"], "role": user["role"], "name": user["name"]},
            }
    finally:
        conn.close()

@app.get("/api/auth/me")
async def get_me(payload: dict = Depends(require_auth)):
    return {"user": payload}

# ==================== 9. API: 辅助函数 ==================== #
def softmax(x):
    e_x = np.exp(x - np.max(x, axis=1, keepdims=True))
    return e_x / e_x.sum(axis=1, keepdims=True)

# ==================== 10. API: 医生路由（预测） ==================== #
@app.post("/predict")
async def predict(
    file: UploadFile = File(...),
    ast: float = Form(...),
    mast: float = Form(...),
    bun: float = Form(...),
    phosphorus: float = Form(...),
    af_type: float = Form(...),
    alcohol: float = Form(...),
    ccb: float = Form(...),
    heparin: float = Form(...),
    payload: dict = Depends(require_role("doctor")),
):
    if ort_session is None:
        raise HTTPException(status_code=503, detail="模型未加载，请检查 models 目录")

    try:
        contents = await file.read()
        if file.filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contents))
        elif file.filename.endswith(".xlsx"):
            df = pd.read_excel(io.BytesIO(contents))
        else:
            raise HTTPException(status_code=400, detail="只支持 .csv 或 .xlsx 文件格式")

        point_data = df.iloc[:, -24:].values
        num_points = point_data.shape[0]

        if num_points > MAX_POINTS:
            point_data = point_data[:MAX_POINTS]
            num_points = MAX_POINTS

        padded_points = np.zeros((1, MAX_POINTS, NUM_FEATURES), dtype=np.float32)
        padded_points[0, :num_points, :] = point_data

        mask = np.zeros((1, MAX_POINTS), dtype=bool)
        mask[0, :num_points] = True

        lab_data = np.array(
            [[ast, mast, bun, phosphorus, af_type, alcohol, ccb, heparin]],
            dtype=np.float32,
        )

        points_scaled = (padded_points - scaler_data["X_mean"]) / scaler_data["X_std"]
        lab_scaled = (lab_data - scaler_data["lab_mean"]) / scaler_data["lab_std"]

        ort_inputs = {
            "point_input": points_scaled.astype(np.float32),
            "point_mask": mask,
            "lab_input": lab_scaled.astype(np.float32),
        }
        ort_outs = ort_session.run(None, ort_inputs)

        logits = ort_outs[0]
        probs = softmax(logits)
        prob_recurrence = float(probs[0, 1])

        return {
            "prob": prob_recurrence,
            "threshold": float(OPTIMAL_THRESHOLD),
            "is_high_risk": bool(prob_recurrence >= OPTIMAL_THRESHOLD),
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"后端处理出错: {str(e)}")

# ==================== 11. API: 患者路由（知识库） ==================== #
@app.get("/api/knowledge/categories")
async def list_categories(payload: dict = Depends(require_role("patient"))):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT DISTINCT category FROM knowledge_base ORDER BY category")
            return {"categories": [r["category"] for r in cursor.fetchall()]}
    finally:
        conn.close()

@app.get("/api/knowledge")
async def list_knowledge(
    category: Optional[str] = None,
    q: Optional[str] = None,
    payload: dict = Depends(require_role("patient")),
):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            if q:
                cursor.execute(
                    "SELECT id, title, category, SUBSTRING(content, 1, 150) AS summary, created_at "
                    "FROM knowledge_base WHERE title LIKE %s OR content LIKE %s ORDER BY id",
                    (f"%{q}%", f"%{q}%"),
                )
            elif category:
                cursor.execute(
                    "SELECT id, title, category, SUBSTRING(content, 1, 150) AS summary, created_at "
                    "FROM knowledge_base WHERE category = %s ORDER BY id",
                    (category,),
                )
            else:
                cursor.execute(
                    "SELECT id, title, category, SUBSTRING(content, 1, 150) AS summary, created_at "
                    "FROM knowledge_base ORDER BY category, id"
                )
            return {"articles": cursor.fetchall()}
    finally:
        conn.close()

@app.get("/api/knowledge/{article_id}")
async def get_knowledge(article_id: int, payload: dict = Depends(require_role("patient"))):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, title, content, category, created_at FROM knowledge_base WHERE id = %s",
                (article_id,),
            )
            article = cursor.fetchone()
            if not article:
                raise HTTPException(status_code=404, detail="文章不存在")
            return article
    finally:
        conn.close()

# ==================== 12. API: 患者路由（AI 助手） ==================== #
@app.post("/api/chat")
async def chat(req: ChatRequest, payload: dict = Depends(require_role("patient"))):
    if not DEEPSEEK_API_KEY:
        return {"reply": "AI助手服务尚未配置，请联系管理员设置 DeepSeek API Key。"}

    system_msg = {
        "role": "system",
        "content": (
            "你是一个专业的房颤（心房颤动）医疗知识助手。请用中文回答患者的问题。\n"
            "回答要求：\n"
            "1. 专业、准确、易懂\n"
            "2. 简明扼要\n"
            "3. 如果患者描述紧急症状（如胸痛、严重气短等），建议立即就医\n"
            "4. 提醒患者：你的回答仅供参考，不能替代医生的专业诊断"
        ),
    }

    messages = [system_msg] + req.history + [{"role": "user", "content": req.message}]

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                DEEPSEEK_API_URL,
                headers={
                    "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": DEEPSEEK_MODEL,
                    "messages": messages,
                    "temperature": 0.7,
                    "max_tokens": 1000,
                    "stream": False,
                },
            )

        if response.status_code != 200:
            return {"reply": f"AI服务请求失败（{response.status_code}），请稍后重试。"}

        result = response.json()
        reply = result["choices"][0]["message"]["content"]
        return {"reply": reply}

    except httpx.TimeoutException:
        return {"reply": "AI服务响应超时，请稍后重试。"}
    except Exception as e:
        return {"reply": f"AI服务调用出错: {str(e)}"}

# ==================== 13. 前端页面路由 ==================== #
@app.get("/")
async def serve_frontend():
    return FileResponse("static/index.html")

# ==================== 14. 启动入口 ==================== #
if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
