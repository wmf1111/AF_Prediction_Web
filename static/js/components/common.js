/**
 * 共享工具函数
 */

/** 生成唯一会话 ID */
export function generateSessionId() {
  return "session_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

/** 从 localStorage 加载对话列表 */
export function loadChatSessions() {
  try {
    return JSON.parse(localStorage.getItem("chat_sessions") || "[]");
  } catch {
    return [];
  }
}

/** 保存对话列表到 localStorage */
export function saveChatSessions(sessions) {
  localStorage.setItem("chat_sessions", JSON.stringify(sessions));
}

/** 加载指定会话的消息 */
export function loadSessionMessages(sessionId) {
  try {
    return JSON.parse(localStorage.getItem("chat_msgs_" + sessionId) || "[]");
  } catch {
    return [];
  }
}

/** 保存指定会话的消息 */
export function saveSessionMessages(sessionId, messages) {
  localStorage.setItem("chat_msgs_" + sessionId, JSON.stringify(messages));
}

/** 删除指定会话的消息 */
export function deleteSessionMessages(sessionId) {
  localStorage.removeItem("chat_msgs_" + sessionId);
}

/** 格式化时间 */
export function formatTime(t) {
  if (!t) return "";
  return t.slice(0, 19).replace("T", " ");
}
