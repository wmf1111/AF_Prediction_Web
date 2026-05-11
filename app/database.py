"""数据库连接与初始化：建表、默认账号"""

import pymysql
from passlib.context import CryptContext

from .config import MYSQL_CONFIG

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def get_connection():
    return pymysql.connect(**MYSQL_CONFIG)


def init_db():
    """创建 3 张表 + 默认账号"""
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            for ddl in [
                # 用户表（医生+患者合并，角色区分）
                "CREATE TABLE IF NOT EXISTS users ("
                "  id INT AUTO_INCREMENT PRIMARY KEY,"
                "  username VARCHAR(50) NOT NULL UNIQUE,"
                "  password_hash VARCHAR(255) NOT NULL,"
                "  role VARCHAR(20) NOT NULL DEFAULT 'patient',"
                "  security_answer VARCHAR(255) DEFAULT '',"
                "  disclaimer_accepted TINYINT(1) DEFAULT 0,"
                "  profile_completed TINYINT(1) DEFAULT 0,"
                "  age INT DEFAULT NULL,"
                "  gender VARCHAR(10) DEFAULT '',"
                "  height FLOAT DEFAULT NULL,"
                "  weight FLOAT DEFAULT NULL,"
                "  created_at DATETIME DEFAULT CURRENT_TIMESTAMP"
                ") DEFAULT CHARSET=utf8mb4",
                # 预测记录表
                "CREATE TABLE IF NOT EXISTS prediction_records ("
                "  id INT AUTO_INCREMENT PRIMARY KEY,"
                "  record_id VARCHAR(100) NOT NULL,"
                "  result VARCHAR(50) NOT NULL DEFAULT '',"
                "  description TEXT,"
                "  doctor_username VARCHAR(50) NOT NULL,"
                "  is_high_risk TINYINT(1) DEFAULT 0,"
                "  created_at DATETIME DEFAULT CURRENT_TIMESTAMP"
                ") DEFAULT CHARSET=utf8mb4",
            ]:
                cursor.execute(ddl)

            # 默认账号
            accounts = [
                ("admin", "admin123", "doctor"),
                ("patient", "patient123", "patient"),
            ]
            for username, password, role in accounts:
                cursor.execute("SELECT id FROM users WHERE username = %s", (username,))
                if not cursor.fetchone():
                    hash_pw = pwd_context.hash(password)
                    cursor.execute(
                        "INSERT INTO users (username, password_hash, role, profile_completed) VALUES (%s,%s,%s,1)",
                        (username, hash_pw, role),
                    )
            conn.commit()
    finally:
        conn.close()
    print("数据库初始化完成，默认账号：admin/admin123 (医生) | patient/patient123 (患者)")
