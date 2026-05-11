"""全局配置：JWT / MySQL / DeepSeek / 模型参数"""

import os
import secrets
import pymysql

# JWT
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", secrets.token_urlsafe(32))
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24

# MySQL
MYSQL_CONFIG = {
    "host": os.getenv("MYSQL_HOST", "localhost"),
    "port": int(os.getenv("MYSQL_PORT", 3306)),
    "user": os.getenv("MYSQL_USER", "root"),
    "password": os.getenv("MYSQL_PASSWORD", "123456"),
    "database": os.getenv("MYSQL_DB", "af_predict"),
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
}

# 智谱 GLM
DEEPSEEK_API_KEY = "c841669cc8044cbe9dda4dcabd1fe875.0faR25LkaACnKytR"
DEEPSEEK_API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions"
DEEPSEEK_MODEL = "glm-4-flash"

# 模型参数
MAX_POINTS = 404
NUM_FEATURES = 24
LAB_FEATURES = 8
