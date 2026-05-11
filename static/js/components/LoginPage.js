/**
 * 登录 / 注册 / 忘记密码 页面
 */

const { ref, reactive, watch } = Vue;
const SECURITY_QUESTION = "你最信任的人的名字是？";
const ElMessage = ElementPlus.ElMessage;

export const LoginPage = {
  template: `
    <div class="login-page">
      <div class="login-card">
        <div class="login-header">
          <h2>房颤导管消融术后复发风险预测系统</h2>
          <p v-if="!showForgotPassword">请选择身份登录</p>
          <p v-else>忘记密码</p>
        </div>

        <!-- ===== 忘记密码 ===== -->
        <template v-if="showForgotPassword">
          <template v-if="forgotStep === 1">
            <el-form label-position="top" class="login-form" @keyup.enter="verifySecurity">
              <el-form-item label="账号">
                <el-input v-model="forgotForm.username" placeholder="请输入注册时使用的账号" />
              </el-form-item>
              <el-form-item label="密保答案（你最信任的人的名字是？）">
                <el-input v-model="forgotForm.securityAnswer" placeholder="请输入密保答案" />
              </el-form-item>
              <el-button type="primary" class="login-btn" :loading="forgotLoading" @click="verifySecurity">验证身份</el-button>
            </el-form>
          </template>
          <template v-if="forgotStep === 2">
            <el-form label-position="top" class="login-form" @keyup.enter="doResetPassword">
              <el-form-item label="新密码">
                <el-input v-model="forgotForm.newPassword" type="password" placeholder="请输入新密码（至少6位）" show-password />
              </el-form-item>
              <el-form-item label="确认新密码">
                <el-input v-model="forgotForm.confirmPassword" type="password" placeholder="请再次输入新密码" show-password />
              </el-form-item>
              <el-button type="primary" class="login-btn" :loading="resetLoading" @click="doResetPassword">重置密码</el-button>
            </el-form>
          </template>
          <div class="login-footer">
            <a @click="resetForgot">返回登录</a>
          </div>
        </template>

        <!-- ===== 正常登录 / 注册 ===== -->
        <template v-else>
          <el-tabs v-model="loginRole" class="login-tabs">
            <el-tab-pane label="医生入口" name="doctor" />
            <el-tab-pane label="患者入口" name="patient" />
          </el-tabs>

          <el-form v-if="!isRegister" label-position="top" class="login-form" @keyup.enter="handleLogin">
            <el-form-item label="用户名">
              <el-input v-model="loginForm.username" placeholder="请输入用户名" />
            </el-form-item>
            <el-form-item label="密码">
              <el-input v-model="loginForm.password" type="password" placeholder="请输入密码" show-password />
            </el-form-item>
            <el-button type="primary" class="login-btn" :loading="loginLoading" @click="handleLogin">登 录</el-button>
          </el-form>

          <el-form v-else label-position="top" class="login-form" @keyup.enter="handleRegister">
            <el-form-item label="身份">
              <el-radio-group v-model="registerForm.role">
                <el-radio value="patient">患者</el-radio>
                <el-radio value="doctor">医生</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="账号（字母和数字，最多11位）">
              <el-input v-model="registerForm.username" placeholder="请输入账号（字母和数字）" maxlength="11" />
            </el-form-item>
            <el-form-item label="密码">
              <el-input v-model="registerForm.password" type="password" placeholder="请输入密码（至少6位）" show-password />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="registerForm.confirmPassword" type="password" placeholder="请再次输入密码" show-password />
            </el-form-item>
            <el-form-item label="密保答案（你最信任的人的名字是？）">
              <el-input v-model="registerForm.securityAnswer" placeholder="请输入密保答案" />
            </el-form-item>
            <el-form-item>
              <el-checkbox v-model="registerForm.disclaimerAccepted">
                <span class="disclaimer-checkbox">我已阅读并同意 <a @click.stop="showDisclaimer = true">《免责声明》</a></span>
              </el-checkbox>
            </el-form-item>
            <el-button type="success" class="login-btn" :loading="registerLoading" @click="handleRegister">注 册</el-button>
          </el-form>

          <div class="login-footer">
            <a @click="toggleRegister">{{ isRegister ? '已有账号？立即登录' : '没有账号？立即注册' }}</a>
            <span style="margin:0 8px;color:#dcdfe6;">|</span>
            <a @click="showForgotPassword = true">忘记密码？</a>
          </div>
        </template>
      </div>

      <el-dialog v-model="showDisclaimer" title="免责声明" width="500px">
        <div style="font-size:14px;line-height:1.8;color:#606266;">
          <p>1. 本系统提供的预测结果仅供参考，不构成医疗建议。</p>
          <p>2. 所有预测结果应由专业医生结合临床实际情况进行判断。</p>
          <p>3. 系统不对因使用预测结果而导致的任何直接或间接损失承担责任。</p>
          <p>4. 用户应妥善保管个人账号信息，因账号泄露导致的问题由用户自行承担。</p>
          <p>5. 使用本系统即表示您同意以上条款。</p>
        </div>
        <template #footer>
          <el-button @click="showDisclaimer = false">关闭</el-button>
        </template>
      </el-dialog>
    </div>
  `,

  setup() {
    const loginRole = ref("doctor");
    const isRegister = ref(false);
    const loginLoading = ref(false);
    const registerLoading = ref(false);
    const forgotLoading = ref(false);
    const resetLoading = ref(false);
    const showForgotPassword = ref(false);
    const forgotStep = ref(1);
    const showDisclaimer = ref(false);

    const loginForm = reactive({ username: "", password: "" });
    const registerForm = reactive({
      role: "doctor", username: "", password: "",
      confirmPassword: "", securityAnswer: "",
      disclaimerAccepted: false,
    });
    const forgotForm = reactive({
      username: "", securityAnswer: "",
      newPassword: "", confirmPassword: "",
    });

    const handleLogin = async () => {
      if (!loginForm.username || !loginForm.password) {
        ElMessage.warning("请填写用户名和密码");
        return;
      }
      loginLoading.value = true;
      try {
        const res = await axios.post("/api/auth/login", {
          username: loginForm.username, password: loginForm.password,
        });
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("user", JSON.stringify(res.data.user));
        ElMessage.success("登录成功");
        window.location.hash = res.data.user.role === "doctor" ? "#/doctor" : "#/patient";
      } catch (err) {
        ElMessage.error(err.response?.data?.detail || "登录失败");
      } finally {
        loginLoading.value = false;
      }
    };

    const handleRegister = async () => {
      const f = registerForm;
      if (!f.username || !f.password || !f.confirmPassword) {
        ElMessage.warning("请填写所有注册信息"); return;
      }
      if (!/^[a-zA-Z0-9]+$/.test(f.username)) {
        ElMessage.warning("账号只能包含字母和数字"); return;
      }
      if (f.username.length > 11) {
        ElMessage.warning("账号长度不能超过11位"); return;
      }
      if (f.password.length < 6) {
        ElMessage.warning("密码至少6位"); return;
      }
      if (f.password !== f.confirmPassword) {
        ElMessage.warning("两次密码输入不一致"); return;
      }
      if (!f.securityAnswer) {
        ElMessage.warning("请设置密保答案"); return;
      }
      if (!f.disclaimerAccepted) {
        ElMessage.warning("请先阅读并同意免责声明"); return;
      }
      registerLoading.value = true;
      try {
        const res = await axios.post("/api/auth/register", {
          username: f.username, password: f.password,
          role: f.role,
          security_answer: f.securityAnswer,
          disclaimer_accepted: true,
        });
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("user", JSON.stringify(res.data.user));
        ElMessage.success("注册成功");
        window.location.hash = res.data.user.role === "doctor" ? "#/doctor" : "#/patient";
      } catch (err) {
        ElMessage.error(err.response?.data?.detail || "注册失败");
      } finally {
        registerLoading.value = false;
      }
    };

    const verifySecurity = async () => {
      if (!forgotForm.username) { ElMessage.warning("请输入账号"); return; }
      if (!forgotForm.securityAnswer) { ElMessage.warning("请输入密保答案"); return; }
      forgotLoading.value = true;
      try {
        await axios.post("/api/auth/forgot-password/verify", {
          username: forgotForm.username,
          security_answer: forgotForm.securityAnswer,
        });
        ElMessage.success("身份验证通过");
        forgotStep.value = 2;
      } catch (err) {
        ElMessage.error(err.response?.data?.detail || "验证失败");
      } finally {
        forgotLoading.value = false;
      }
    };

    const doResetPassword = async () => {
      if (!forgotForm.newPassword || forgotForm.newPassword.length < 6) {
        ElMessage.warning("密码至少6位"); return;
      }
      if (forgotForm.newPassword !== forgotForm.confirmPassword) {
        ElMessage.warning("两次密码输入不一致"); return;
      }
      resetLoading.value = true;
      try {
        await axios.post("/api/auth/reset-password", {
          username: forgotForm.username,
          new_password: forgotForm.newPassword,
        });
        ElMessage.success("密码重置成功，请重新登录");
        resetForgot();
      } catch (err) {
        ElMessage.error(err.response?.data?.detail || "重置失败");
      } finally {
        resetLoading.value = false;
      }
    };

    const resetForgot = () => {
      showForgotPassword.value = false;
      forgotStep.value = 1;
      forgotForm.username = "";
      forgotForm.securityAnswer = "";
      forgotForm.newPassword = "";
      forgotForm.confirmPassword = "";
    };

    const toggleRegister = () => {
      isRegister.value = !isRegister.value;
      registerForm.role = loginRole.value === "doctor" ? "doctor" : "patient";
    };

    // 身份标签切换时同步注册身份
    watch(loginRole, (val) => {
      registerForm.role = val === "doctor" ? "doctor" : "patient";
    });

    return {
      loginRole, isRegister, loginLoading, registerLoading,
      forgotLoading, resetLoading, showForgotPassword, forgotStep, showDisclaimer,
      loginForm, registerForm, forgotForm, SECURITY_QUESTION,
      handleLogin, handleRegister, verifySecurity, doResetPassword,
      resetForgot, toggleRegister,
    };
  },
};
