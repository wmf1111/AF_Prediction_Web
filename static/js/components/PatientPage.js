/**
 * 患者页面 — AI 助手 / 房颤宣讲 / 个人中心
 */

import { patientEduData } from "../data/patient-edu.js";
import {
  generateSessionId, loadChatSessions, saveChatSessions,
  loadSessionMessages, saveSessionMessages, deleteSessionMessages,
} from "./common.js";

const { ref, reactive, computed, onMounted } = Vue;
const ElMessage = ElementPlus.ElMessage;

export const PatientPage = {
  template: `
    <div class="app-container">
      <div class="top-header">
        <h3>房颤导管消融术后复发风险预测系统 - 患者端</h3>
        <div class="user-area">
          <span class="user-tag">账号: {{ user.username }}</span>
          <el-button size="small" type="danger" plain @click="handleLogout">退出登录</el-button>
        </div>
      </div>

      <div class="main-content">
        <div class="sidebar-nav">
          <div class="nav-item" :class="{active:activeNav==='chat'}" @click="activeNav='chat'"><span>💬</span> AI助手</div>
          <div class="nav-item" :class="{active:activeNav==='edu'}" @click="activeNav='edu'"><span>📖</span> 房颤宣讲</div>
          <div class="nav-item" :class="{active:activeNav==='profile'}" @click="activeNav='profile'"><span>👤</span> 个人中心</div>
        </div>

        <div class="page-area">
          <!-- ======== AI 助手 ======== -->
          <div v-show="activeNav==='chat'" style="height:100%;overflow:hidden;">
            <div class="chat-layout">
              <div class="chat-main">
                <div class="preset-questions" v-if="!currentSessionId">
                  <div class="question-grid">
                    <div v-for="(q,i) in presetQuestions" :key="i" class="question-item" @click="startWithPreset(q)">{{ q }}</div>
                  </div>
                </div>
                <div class="chat-container">
                  <div class="chat-messages" ref="chatRef">
                    <div v-if="currentMessages.length===0" class="chat-welcome">
                      <h3>👋 你好！</h3>
                      <p>我是房颤知识助手，请告诉我您想了解什么？</p>
                    </div>
                    <div v-for="(msg,idx) in currentMessages" :key="idx" class="chat-msg" :class="msg.role">
                      <div class="chat-bubble" :class="msg.role + (msg._streaming?' streaming':'')">{{ msg.content }}</div>
                    </div>
                    <div v-if="isSending&&!streamBuffer" class="chat-msg ai">
                      <div class="chat-bubble ai" style="color:#909399;">AI 正在输入...</div>
                    </div>
                  </div>
                  <div class="chat-input-area">
                    <el-input v-model="chatInput" placeholder="请输入您关于房颤的问题..." @keyup.enter="sendMessage" :disabled="isSending" clearable />
                    <el-button type="primary" @click="sendMessage" :loading="isSending&&!streamBuffer">发送</el-button>
                  </div>
                </div>
              </div>
              <div class="chat-sidebar">
                <h4>对话记录</h4>
                <el-button size="small" type="primary" plain @click="newSession" style="margin-bottom:10px;">+ 新建对话</el-button>
                <div class="chat-history-list">
                  <div v-for="sess in chatSessions" :key="sess.id"
                    class="chat-history-item" :class="{active:sess.id===currentSessionId}"
                    @click="switchSession(sess.id)">
                    <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ sess.title||'新对话' }}</span>
                    <span class="del-btn" @click.stop="deleteSession(sess.id)">×</span>
                  </div>
                  <div v-if="chatSessions.length===0" style="text-align:center;color:#c0c4cc;font-size:13px;padding:20px 0;">暂无对话记录</div>
                </div>
              </div>
            </div>
          </div>

          <!-- ======== 房颤宣讲 ======== -->
          <div v-show="activeNav==='edu'" style="height:100%">
            <div class="edu-layout">
              <div class="edu-sidebar">
                <div class="edu-nav-item" :class="{active:eduSection==='af_intro'}" @click="eduSection='af_intro'">房颤介绍</div>
                <div class="edu-nav-item" :class="{active:eduSection==='ablation'}" @click="eduSection='ablation'">消融讲解</div>
                <div class="edu-nav-item" :class="{active:eduSection==='recovery'}" @click="eduSection='recovery'">术后修养</div>
              </div>
              <div class="edu-content">
                <h3>{{ eduData[eduSection].title }}</h3>
                <div class="content-text" v-html="eduData[eduSection].content"></div>
                <div class="content-source" v-if="eduData[eduSection].source">
                  <strong>知识来源：</strong>{{ eduData[eduSection].source }}
                </div>
              </div>
            </div>
          </div>

          <!-- ======== 个人中心 ======== -->
          <div v-show="activeNav==='profile'">
            <div class="profile-card">
              <h3 style="margin-bottom:20px;">个人中心</h3>
              <div class="info-row"><span class="info-label">账号</span><span class="info-value">{{ user.username }}</span></div>
              <div class="profile-menu">
                <div class="profile-menu-item" @click="openProfileEdit">
                  <span>个人信息</span>
                  <span class="menu-arrow">›</span>
                </div>
              </div>
              <div style="margin-top:32px;">
                <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 个人信息弹窗（首次登录 + 手动编辑共用） -->
      <el-dialog v-model="showProfileDialog" :title="profileDialogTitle" width="400px" :close-on-click-modal="false" :show-close="profileDialogMode==='edit'">
        <el-form :model="editProfileForm" label-position="top">
          <el-form-item label="年龄">
            <el-input-number v-model="editProfileForm.age" :min="1" :max="150" :controls="false" style="width:100%;" placeholder="请输入年龄" />
          </el-form-item>
          <el-form-item label="性别">
            <el-select v-model="editProfileForm.gender" placeholder="请选择性别" style="width:100%;">
              <el-option label="男" value="男" /><el-option label="女" value="女" />
            </el-select>
          </el-form-item>
          <el-form-item label="身高（cm）">
            <el-input-number v-model="editProfileForm.height" :min="50" :max="250" :step="0.5" :controls="false" style="width:100%;" placeholder="请输入身高" />
          </el-form-item>
          <el-form-item label="体重（kg）">
            <el-input-number v-model="editProfileForm.weight" :min="20" :max="300" :step="0.5" :controls="false" style="width:100%;" placeholder="请输入体重" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button v-if="profileDialogMode==='edit'" @click="showProfileDialog=false">取消</el-button>
          <el-button type="primary" :loading="savingProfile" @click="saveProfileData">保存</el-button>
        </template>
      </el-dialog>
    </div>
  `,

  setup() {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const activeNav = ref("chat");

    // ---- 聊天 ----
    const chatInput = ref("");
    const isSending = ref(false);
    const chatRef = ref(null);
    const streamBuffer = ref("");
    let abortController = null;
    const currentSessionId = ref(null);
    const currentMessages = ref([]);
    const chatSessions = ref(loadChatSessions());
    const presetQuestions = [
      "什么是房颤？",
      "房颤有哪些症状？",
      "房颤怎么治疗？",
      "消融手术是怎么做的？",
      "术后需要注意什么？",
      "房颤患者饮食要注意什么？",
    ];

    const MAX_SESSIONS = 20;

    /** 检测用户是否在聊天底部（距底部 < 80px） */
    const isNearBottom = () => {
      const el = chatRef.value;
      if (!el) return true;
      return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    };

    const scrollToBottom = () => {
      Vue.nextTick(() => {
        const el = chatRef.value;
        if (el) el.scrollTop = el.scrollHeight;
      });
    };

    const saveCurrentSession = () => {
      if (currentSessionId.value) {
        saveSessionMessages(currentSessionId.value, currentMessages.value);
        const sess = chatSessions.value.find(s => s.id === currentSessionId.value);
        if (sess && sess.title === "新对话") {
          const first = currentMessages.value.find(m => m.role === "user");
          if (first) {
            sess.title = first.content.slice(0, 30) + (first.content.length > 30 ? "..." : "");
            saveChatSessions(chatSessions.value);
          }
        }
      }
    };

    const newSession = () => {
      const id = generateSessionId();
      chatSessions.value.unshift({ id, title: "新对话", createdAt: Date.now() });
      // 限制最多保存 20 个会话，超出时清理最旧的
      if (chatSessions.value.length > MAX_SESSIONS) {
        const removed = chatSessions.value.splice(MAX_SESSIONS);
        removed.forEach(s => deleteSessionMessages(s.id));
      }
      saveChatSessions(chatSessions.value);
      currentSessionId.value = id;
      currentMessages.value = [];
    };

    const switchSession = (id) => {
      if (abortController) { abortController.abort(); abortController = null; }
      currentSessionId.value = id;
      currentMessages.value = loadSessionMessages(id);
    };

    const deleteSession = (id) => {
      const idx = chatSessions.value.findIndex(s => s.id === id);
      if (idx !== -1) {
        chatSessions.value.splice(idx, 1);
        saveChatSessions(chatSessions.value);
        deleteSessionMessages(id);
      }
      if (currentSessionId.value === id) {
        currentSessionId.value = null;
        currentMessages.value = [];
      }
    };

    const startWithPreset = (question) => {
      if (!currentSessionId.value) newSession();
      chatInput.value = question;
      sendMessage();
    };

    const sendMessage = async () => {
      const msg = chatInput.value.trim();
      if (!msg || isSending.value) return;
      if (!currentSessionId.value) newSession();

      currentMessages.value.push({ role: "user", content: msg });
      chatInput.value = "";
      isSending.value = true;
      streamBuffer.value = "";
      scrollToBottom();

      const history = currentMessages.value.slice(0, -1).map(m => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.content,
      }));

      const aiMsgIdx = currentMessages.value.length;
      currentMessages.value.push({ role: "ai", content: "", _streaming: true });

      abortController = new AbortController();
      try {
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + localStorage.getItem("token"),
          },
          body: JSON.stringify({ message: msg, history }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          currentMessages.value[aiMsgIdx].content = "AI服务暂时不可用，请稍后重试。";
          currentMessages.value[aiMsgIdx]._streaming = false;
          isSending.value = false;
          saveCurrentSession();
          scrollToBottom();
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.content) {
                  currentMessages.value[aiMsgIdx].content += data.content;
                  if (isNearBottom()) scrollToBottom();
                } else if (data.error) {
                  currentMessages.value[aiMsgIdx].content = data.error;
                }
              } catch { /* skip parse errors */ }
            }
          }
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          currentMessages.value[aiMsgIdx].content = "AI服务调用失败，请稍后重试。";
        }
      } finally {
        currentMessages.value[aiMsgIdx]._streaming = false;
        isSending.value = false;
        abortController = null;
        saveCurrentSession();
        scrollToBottom();
      }
    };

    // ---- 教育 ----
    const eduSection = ref("af_intro");
    const eduData = patientEduData;

    // ---- 个人中心 ----
    const showProfileDialog = ref(false);
    const profileDialogMode = ref("first"); // "first" | "edit"
    const savingProfile = ref(false);
    const editProfileForm = reactive({ age: null, gender: "", height: null, weight: null });

    const profileDialogTitle = computed(() =>
      profileDialogMode.value === "first" ? "完善个人信息" : "个人信息"
    );

    const loadProfile = async () => {
      try {
        const res = await axios.get("/api/patient/profile");
        if (res.data.profile) {
          editProfileForm.age = res.data.profile.age;
          editProfileForm.gender = res.data.profile.gender || "";
          editProfileForm.height = res.data.profile.height;
          editProfileForm.weight = res.data.profile.weight;
        }
      } catch { /* ignore */ }
    };

    const openProfileEdit = () => {
      profileDialogMode.value = "edit";
      // 从已加载的数据填充表单
      loadProfile().then(() => {
        showProfileDialog.value = true;
      });
    };

    const saveProfileData = async () => {
      if (editProfileForm.age === null || editProfileForm.age === "") {
        ElMessage.warning("请输入年龄"); return;
      }
      if (!editProfileForm.gender) {
        ElMessage.warning("请选择性别"); return;
      }
      savingProfile.value = true;
      try {
        await axios.post("/api/patient/profile", {
          age: editProfileForm.age, gender: editProfileForm.gender,
          height: editProfileForm.height, weight: editProfileForm.weight,
        });
        ElMessage.success("个人信息保存成功");
        showProfileDialog.value = false;
        if (profileDialogMode.value === "first") {
          const u = JSON.parse(localStorage.getItem("user") || "{}");
          u.profile_completed = true;
          localStorage.setItem("user", JSON.stringify(u));
        }
      } catch (err) {
        ElMessage.error(err.response?.data?.detail || "保存失败");
      } finally {
        savingProfile.value = false;
      }
    };

    const checkFirstLogin = async () => {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      if (u.role === "patient" && !u.profile_completed) {
        try {
          const res = await axios.get("/api/auth/me");
          if (!res.data.user?.profile_completed) {
            profileDialogMode.value = "first";
            showProfileDialog.value = true;
          }
        } catch { /* ignore */ }
      }
    };

    const handleLogout = () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.hash = "#/login";
    };

    onMounted(() => {
      loadProfile();
      checkFirstLogin();
    });

    return {
      user, activeNav, chatInput, isSending, chatRef, streamBuffer,
      currentSessionId, currentMessages, chatSessions, presetQuestions,
      eduSection, eduData,
      showProfileDialog, profileDialogTitle, profileDialogMode,
      editProfileForm, savingProfile,
      newSession, switchSession, deleteSession, sendMessage, startWithPreset,
      openProfileEdit, saveProfileData, handleLogout,
    };
  },
};
