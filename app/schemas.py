"""Pydantic 请求/响应模型定义"""

import re
from typing import Optional
from pydantic import BaseModel, Field, validator


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=11)
    password: str = Field(..., min_length=6)
    role: str = "patient"
    security_answer: str = ""
    disclaimer_accepted: bool = False

    @validator("username")
    def validate_username(cls, v):
        if not re.match(r"^[a-zA-Z0-9]+$", v):
            raise ValueError("账号只能包含字母和数字")
        if len(v) > 11:
            raise ValueError("账号长度不能超过11位")
        return v

    @validator("disclaimer_accepted")
    def validate_disclaimer(cls, v):
        if not v:
            raise ValueError("请同意免责声明")
        return v


class LoginRequest(BaseModel):
    username: str
    password: str


class ForgotPasswordVerifyRequest(BaseModel):
    username: str
    security_answer: str


class ResetPasswordRequest(BaseModel):
    username: str
    new_password: str = Field(..., min_length=6)


class ChatRequest(BaseModel):
    message: str
    history: list = []


class PatientProfileRequest(BaseModel):
    age: Optional[int] = None
    gender: Optional[str] = ""
    height: Optional[float] = None
    weight: Optional[float] = None
