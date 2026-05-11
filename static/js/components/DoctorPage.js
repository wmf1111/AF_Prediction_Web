/**
 * 医生页面 — 系统介绍 / 复发预测 / 个人中心
 */

import { doctorIntroData } from "../data/doctor-intro.js";
import { formatTime } from "./common.js";

const { ref, reactive, computed, onMounted } = Vue;
const ElMessage = ElementPlus.ElMessage;

export const DoctorPage = {
  template: `
    <div class="app-container">
      <div class="top-header">
        <h3>房颤导管消融术后复发风险预测系统 - 医生端</h3>
        <div class="user-area">
          <span class="user-tag">账号: {{ user.username }}</span>
          <el-button size="small" type="danger" plain @click="handleLogout">退出登录</el-button>
        </div>
      </div>

      <div class="main-content">
        <div class="sidebar-nav">
          <div class="nav-item" :class="{active:activeNav==='intro'}" @click="activeNav='intro'"><span>📋</span> 系统介绍</div>
          <div class="nav-item" :class="{active:activeNav==='predict'}" @click="activeNav='predict'"><span>🔬</span> 复发预测</div>
          <div class="nav-item" :class="{active:activeNav==='profile'}" @click="activeNav='profile'"><span>👤</span> 个人中心</div>
        </div>

        <div class="page-area">
          <!-- ======== 系统介绍 ======== -->
          <div v-show="activeNav==='intro'">
            <div v-for="sec in introSections" :key="sec.key" class="intro-section">
              <h4>{{ sec.title }}</h4>
              <div class="intro-text" v-html="sec.content"></div>
            </div>
          </div>

          <!-- ======== 复发预测 ======== -->
          <div v-show="activeNav==='predict'">
            <el-row :gutter="20">
              <el-col :span="24">
                <div class="input-card">
                  <h3 style="margin:0 0 16px 0;">1. 上传消融点数据文件</h3>
                  <el-upload ref="uploadRef" drag action="#" :auto-upload="false" :on-change="handleFileChange" :limit="1" accept=".csv,.xlsx" style="margin-bottom:24px;">
                    <el-icon class="el-icon--upload"><i class="el-icon-upload"></i></el-icon>
                    <div class="el-upload__text">将文件拖到此处，或 <em>点击上传</em></div>
                    <template #tip><div class="el-upload__tip">仅支持 .csv 或 .xlsx。</div></template>
                  </el-upload>

                  <h3 style="margin-bottom:12px;">2. 患者临床特征录入</h3>
                  <el-form :model="formData" label-position="top">
                    <el-row :gutter="20">
                      <el-col :span="6">
                        <el-form-item label="AST [U/L]"><el-input-number v-model="formData.ast" :controls="false" placeholder="输入数值" style="width:100%;" /></el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="mAST [U/L]"><el-input-number v-model="formData.mast" :controls="false" placeholder="输入数值" style="width:100%;" /></el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="BUN [mmol/L]"><el-input-number v-model="formData.bun" :controls="false" placeholder="输入数值" style="width:100%;" /></el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="血清磷 [mmol/L]"><el-input-number v-model="formData.phosphorus" :controls="false" placeholder="输入数值" style="width:100%;" /></el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="房颤类型">
                          <el-select v-model="formData.af_type" placeholder="请选择" style="width:100%;">
                            <el-option label="阵发性房颤" :value="1" /><el-option label="持续性房颤" :value="2" /><el-option label="长程持续性房颤" :value="3" />
                          </el-select>
                        </el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="饮酒史">
                          <el-select v-model="formData.alcohol" placeholder="请选择" style="width:100%;">
                            <el-option label="无饮酒史" :value="0" /><el-option label="有饮酒史" :value="1" />
                          </el-select>
                        </el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="CCB">
                          <el-select v-model="formData.ccb" placeholder="请选择" style="width:100%;">
                            <el-option label="未使用" :value="0" /><el-option label="使用" :value="1" />
                          </el-select>
                        </el-form-item>
                      </el-col>
                      <el-col :span="6">
                        <el-form-item label="肝素">
                          <el-select v-model="formData.heparin" placeholder="请选择" style="width:100%;">
                            <el-option label="未使用" :value="0" /><el-option label="使用" :value="1" />
                          </el-select>
                        </el-form-item>
                      </el-col>
                    </el-row>
                  </el-form>

                  <h3 style="margin:20px 0 12px 0;">3. 预测信息</h3>
                  <el-form :model="predictInfo" label-position="top">
                    <el-row :gutter="20">
                      <el-col :span="12">
                        <el-form-item label="预测编号"><el-input v-model="predictInfo.recordId" placeholder="如：2024001" /></el-form-item>
                      </el-col>
                      <el-col :span="12">
                        <el-form-item label="预测说明"><el-input v-model="predictInfo.description" placeholder="简要说明" /></el-form-item>
                      </el-col>
                    </el-row>
                  </el-form>

                  <div style="text-align:center;margin-top:32px;">
                    <el-button type="primary" size="large" :loading="isPredicting" @click="submitPrediction" style="width:200px;font-size:16px;">开始预测</el-button>
                    <div class="disclaimer">声明：预测结果基于深度学习算法生成，仅供临床辅助参考。</div>
                  </div>
                </div>
              </el-col>
            </el-row>

            <el-dialog v-model="dialogVisible" title="模型推断完成" width="420px" center @closed="resetAll">
              <div v-if="predictionResult">
                <div style="text-align:center;margin-bottom:10px;color:#606266;">该患者术后复发概率为：</div>
                <div :class="predictionResult.is_high_risk?'result-high':'result-low'">{{ (predictionResult.prob*100).toFixed(1) }}%</div>
                <div style="text-align:center;font-size:18px;font-weight:bold;" :style="{color:predictionResult.is_high_risk?'#F56C6C':'#67C23A'}">
                  {{ predictionResult.is_high_risk ? '高风险 (建议密切随访)' : '低风险' }}
                </div>
                <div style="text-align:center;margin-top:16px;font-size:13px;color:#909399;" v-if="predictionResult.recordId">预测编号：{{ predictionResult.recordId }}</div>
              </div>
              <template #footer><el-button @click="dialogVisible=false">关闭并重新输入</el-button></template>
            </el-dialog>
          </div>

          <!-- ======== 个人中心 ======== -->
          <div v-show="activeNav==='profile'">
            <div class="profile-card" style="max-width:100%;margin-bottom:20px;">
              <h3 style="margin-bottom:20px;">个人中心</h3>
              <div class="info-row"><span class="info-label">账号</span><span class="info-value">{{ user.username }}</span></div>
              <div class="info-row"><span class="info-label">角色</span><span class="info-value">医生</span></div>
              <div style="margin-top:20px;"><el-button type="danger" plain @click="handleLogout">退出登录</el-button></div>
            </div>

            <h3 style="margin-bottom:16px;">预测记录</h3>
            <div v-if="predictRecords.length===0" style="text-align:center;padding:40px 0;color:#c0c4cc;">暂无预测记录</div>
            <div v-for="rec in predictRecords" :key="rec.id" class="record-card">
              <div class="record-header">
                <span class="record-id">编号：{{ rec.record_id }}</span>
                <span class="record-prob" :style="{color:rec.is_high_risk?'#F56C6C':'#67C23A'}">
                  {{ rec.result }} {{ rec.is_high_risk?'⚠️ 高风险':'✅ 低风险' }}
                </span>
              </div>
              <div style="font-size:13px;color:#909399;margin-bottom:4px;" v-if="rec.description">说明：{{ rec.description }}</div>
              <div style="font-size:12px;color:#c0c4cc;">{{ formatTime(rec.created_at) }}</div>
            </div>
            <div v-if="predictRecords.length>0&&hasMoreRecords" style="text-align:center;margin-top:16px;">
              <el-button type="primary" plain size="small" :loading="loadingMore" @click="loadMoreRecords">加载更多</el-button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

  setup() {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const activeNav = ref("predict"); // 默认进入复发预测

    // ---- 系统介绍 ----
    const introSections = ref(
      Object.entries(doctorIntroData).map(([key, val]) => ({
        key,
        title: val.title,
        content: val.content,
      }))
    );

    // ---- 预测 ----
    const uploadRef = ref(null);
    const uploadFile = ref(null);
    const isPredicting = ref(false);
    const dialogVisible = ref(false);
    const predictionResult = ref(null);
    const formData = reactive({
      ast: null, mast: null, bun: null, phosphorus: null,
      af_type: null, alcohol: null, ccb: null, heparin: null,
    });
    const predictInfo = reactive({ recordId: "", description: "" });

    const handleFileChange = (file) => { uploadFile.value = file.raw; };

    const submitPrediction = async () => {
      if (!uploadFile.value) { ElMessage.warning("请先上传消融点数据文件！"); return; }
      for (const k in formData) {
        if (formData[k] === null || formData[k] === "") {
          ElMessage.warning("请填写完整的 8 项临床特征！"); return;
        }
      }
      if (!predictInfo.recordId) { ElMessage.warning("请输入本次预测编号"); return; }

      isPredicting.value = true;
      const fd = new FormData();
      fd.append("file", uploadFile.value);
      fd.append("ast", formData.ast);
      fd.append("mast", formData.mast);
      fd.append("bun", formData.bun);
      fd.append("phosphorus", formData.phosphorus);
      fd.append("af_type", formData.af_type);
      fd.append("alcohol", formData.alcohol);
      fd.append("ccb", formData.ccb);
      fd.append("heparin", formData.heparin);
      fd.append("record_id", predictInfo.recordId);
      fd.append("description", predictInfo.description);

      try {
        const res = await axios.post("/predict", fd);
        predictionResult.value = {
          prob: res.data.prob,
          is_high_risk: res.data.is_high_risk,
          recordId: res.data.record_id,
        };
        dialogVisible.value = true;
        loadPredictions();
      } catch (err) {
        ElMessage.error("预测失败: " + (err.response?.data?.detail || "无法连接到服务器"));
      } finally {
        isPredicting.value = false;
      }
    };

    const resetAll = () => {
      Object.keys(formData).forEach(k => { formData[k] = null; });
      predictInfo.recordId = "";
      predictInfo.description = "";
      uploadFile.value = null;
      if (uploadRef.value) uploadRef.value.clearFiles();
      predictionResult.value = null;
    };

    // ---- 预测记录 ----
    const predictRecords = ref([]);
    const recordPage = ref(1);
    const recordTotal = ref(0);
    const loadingMore = ref(false);
    const hasMoreRecords = computed(() => predictRecords.value.length < recordTotal.value);

    const loadPredictions = async () => {
      try {
        const res = await axios.get("/api/doctor/predictions", { params: { page: 1, size: 20 } });
        predictRecords.value = res.data.records;
        recordTotal.value = res.data.total;
        recordPage.value = 1;
      } catch { /* ignore */ }
    };

    const loadMoreRecords = async () => {
      loadingMore.value = true;
      try {
        recordPage.value += 1;
        const res = await axios.get("/api/doctor/predictions", {
          params: { page: recordPage.value, size: 20 },
        });
        predictRecords.value = predictRecords.value.concat(res.data.records);
      } catch { recordPage.value -= 1; }
      finally { loadingMore.value = false; }
    };

    const handleLogout = () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.hash = "#/login";
    };

    onMounted(() => { loadPredictions(); });

    return {
      activeNav, introSections,
      uploadRef, formData, predictInfo, isPredicting,
      dialogVisible, predictionResult,
      predictRecords, hasMoreRecords, loadingMore,
      handleFileChange, submitPrediction, resetAll,
      loadMoreRecords, handleLogout, user, formatTime,
    };
  },
};
