"""医生路由：复发预测（含文件上传、概率校准、保存记录）、预测记录查询"""

import io
import traceback

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, Query

from ..config import MAX_POINTS, NUM_FEATURES
from ..database import get_connection
from ..deps import require_role
from ..model_service import scaler_data, ort_session, optimal_threshold
from ..utils import softmax

router = APIRouter(tags=["医生"])


@router.post("/predict")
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
    record_id: str = Form(""),
    description: str = Form(""),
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
        logits = ort_session.run(None, ort_inputs)[0]
        probs = softmax(logits)
        raw_prob = float(probs[0, 1])
        is_high_risk = bool(raw_prob >= optimal_threshold)

        # 概率校准映射
        if raw_prob < 0.82:
            mapped_prob = raw_prob * (0.5 / 0.82)
        else:
            mapped_prob = 0.5 + (raw_prob - 0.82) * (0.5 / (1 - 0.82))

        # 保存预测记录
        if record_id:
            result_str = f"{mapped_prob*100:.1f}%"
            conn = get_connection()
            try:
                with conn.cursor() as cursor:
                    cursor.execute(
                        "INSERT INTO prediction_records (record_id, result, description, doctor_username, is_high_risk) "
                        "VALUES (%s,%s,%s,%s,%s)",
                        (record_id, result_str, description, payload["username"], int(is_high_risk)),
                    )
                    conn.commit()
            finally:
                conn.close()

        return {
            "prob": mapped_prob,
            "threshold": float(optimal_threshold),
            "is_high_risk": is_high_risk,
            "record_id": record_id,
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"后端处理出错: {str(e)}")


@router.get("/api/doctor/predictions")
async def get_predictions(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    payload: dict = Depends(require_role("doctor")),
):
    conn = get_connection()
    offset = (page - 1) * size
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, record_id, result, description, is_high_risk, created_at "
                "FROM prediction_records WHERE doctor_username=%s ORDER BY created_at DESC LIMIT %s OFFSET %s",
                (payload["username"], size, offset),
            )
            records = cursor.fetchall()
            cursor.execute(
                "SELECT COUNT(*) AS total FROM prediction_records WHERE doctor_username=%s",
                (payload["username"],),
            )
            total = cursor.fetchone()["total"]
            return {"records": records, "total": total, "page": page, "size": size}
    finally:
        conn.close()
