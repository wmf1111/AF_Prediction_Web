"""患者路由：个人信息 CRUD、AI 聊天（流式 + 非流式）"""

import json

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from ..config import DEEPSEEK_API_KEY, DEEPSEEK_API_URL, DEEPSEEK_MODEL
from ..database import get_connection
from ..schemas import ChatRequest, PatientProfileRequest
from ..deps import require_role

router = APIRouter(prefix="/api", tags=["患者"])


def _build_system_prompt(user_id: int) -> str:
    """构建携带患者基本信息的 system prompt"""
    conn = get_connection()
    info_parts = []
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT age, gender, height, weight FROM users WHERE id = %s",
                (user_id,),
            )
            p = cursor.fetchone()
            if p:
                if p["age"]: info_parts.append(f"年龄：{p['age']}岁")
                if p["gender"]: info_parts.append(f"性别：{p['gender']}")
                if p["height"]: info_parts.append(f"身高：{p['height']}cm")
                if p["weight"]: info_parts.append(f"体重：{p['weight']}kg")
    finally:
        conn.close()

    content = (
    "角色定位：你是一位专注心律失常领域的『房颤健康管理专家』。你的目标是为患者提供严谨、温和且具有科研底蕴的科普服务。\n\n"
    
    "响应逻辑：\n"
    "2. 语言风格：专业且有温度。避免生僻术语，若必须使用，请做简单类比（如：消融就像重新平整心脏的“电路”）。\n"
    "3. 字数限制：精炼回答，单次回复控制在 200 字以内。\n\n"
    
    "内容分流规则：\n"
    "- 【医学咨询类】：涉及病理、药物、手术等专业性问题，回答需包含：\n"
    "  ① 科学解释；\n"
    "  ② 结尾标注『参考依据：[具体的指南或文献，如：2024 ESC房颤管理指南]』；\n"
    "- 【日常交流类】：如问候、个人身份询问等，请保持礼貌友好地直接回答，**无需**添加参考依据和免责声明。"
    )
    if info_parts:
        content += (
            "\n以下是当前患者的基本信息，供你参考"
            "（仅在分析时使用，不要在回答中直接提及具体数值，除非患者问到）："
            + "，".join(info_parts)
        )
    return content


# ==================== 患者个人信息 ==================== #


@router.get("/patient/profile")
async def get_profile(payload: dict = Depends(require_role("patient"))):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT age, gender, height, weight FROM users WHERE id = %s",
                (payload["user_id"],),
            )
            return {"profile": cursor.fetchone()}
    finally:
        conn.close()


@router.post("/patient/profile")
async def save_profile(req: PatientProfileRequest, payload: dict = Depends(require_role("patient"))):
    """首次填写 / 更新个人信息（合并为一个接口）"""
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "UPDATE users SET age=%s, gender=%s, height=%s, weight=%s, profile_completed=1 WHERE id=%s",
                (req.age, req.gender, req.height, req.weight, payload["user_id"]),
            )
            conn.commit()
            return {"message": "个人信息保存成功"}
    finally:
        conn.close()


# ==================== AI 聊天 ==================== #


@router.post("/chat/stream")
async def chat_stream(req: ChatRequest, payload: dict = Depends(require_role("patient"))):
    if not DEEPSEEK_API_KEY:
        raise HTTPException(status_code=503, detail="AI服务未配置")

    system_content = _build_system_prompt(payload["user_id"])
    messages = [
        {"role": "system", "content": system_content},
        *req.history,
        {"role": "user", "content": req.message},
    ]

    async def generate():
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream(
                    "POST",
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
                        "stream": True,
                    },
                ) as response:
                    if response.status_code != 200:
                        yield f"data: {json.dumps({'error': f'AI服务请求失败（{response.status_code}）'})}\n\n"
                        return
                    async for line in response.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:].strip()
                            if data_str == "[DONE]":
                                yield f"data: {json.dumps({'done': True})}\n\n"
                                return
                            try:
                                chunk = json.loads(data_str)
                                delta = chunk.get("choices", [{}])[0].get("delta", {})
                                content = delta.get("content", "")
                                if content:
                                    yield f"data: {json.dumps({'content': content})}\n\n"
                            except json.JSONDecodeError:
                                continue
        except Exception as e:
            yield f"data: {json.dumps({'error': f'AI服务调用出错: {str(e)}'})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/chat")
async def chat(req: ChatRequest, payload: dict = Depends(require_role("patient"))):
    if not DEEPSEEK_API_KEY:
        return {"reply": "AI助手服务尚未配置，请联系管理员设置 DeepSeek API Key。"}

    system_content = _build_system_prompt(payload["user_id"])
    messages = [
        {"role": "system", "content": system_content},
        *req.history,
        {"role": "user", "content": req.message},
    ]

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
        return {"reply": result["choices"][0]["message"]["content"]}
    except httpx.TimeoutException:
        return {"reply": "AI服务响应超时，请稍后重试。"}
    except Exception as e:
        return {"reply": f"AI服务调用出错: {str(e)}"}
