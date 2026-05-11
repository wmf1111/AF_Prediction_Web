"""FastAPI 应用工厂：创建 app、注册路由、挂载静态文件、启动时初始化数据库"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from .database import init_db
from .routers import auth, patient, doctor


@asynccontextmanager
async def lifespan(application: FastAPI):
    init_db()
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

# 注册路由
app.include_router(auth.router)
app.include_router(patient.router)
app.include_router(doctor.router)



@app.get("/favicon.ico")
async def favicon():
    return Response(status_code=204)


@app.get("/")
async def serve_frontend():
    return FileResponse("static/index.html")
