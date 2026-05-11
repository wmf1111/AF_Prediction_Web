"""ONNX 模型加载（模块级单例）：scaler、ort_session、optimal_threshold"""

import pickle

import numpy as np
import onnxruntime as ort

MODEL_DIR = "models"

# 模块级全局变量 — 首次导入时加载
scaler_data = None
ort_session = None
optimal_threshold = 0.5


def _load():
    global scaler_data, ort_session, optimal_threshold
    print("正在加载预处理参数与 ONNX 模型...")
    try:
        with open(f"{MODEL_DIR}/web_scaler.pkl", "rb") as f:
            scaler_data = pickle.load(f)
        optimal_threshold = scaler_data.get("optimal_threshold", 0.5)
        ort_session = ort.InferenceSession(f"{MODEL_DIR}/web_model.onnx")
        print(f"模型加载完成，黄金阈值: {optimal_threshold:.4f}")
    except Exception as e:
        print(f"模型加载失败: {e}")


# 加载模型
_load()
