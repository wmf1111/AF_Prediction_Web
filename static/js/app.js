/**
 * 应用入口 — 路由 / Axios / 挂载
 */

import { LoginPage } from "./components/LoginPage.js";
import { PatientPage } from "./components/PatientPage.js";
import { DoctorPage } from "./components/DoctorPage.js";

const { createApp } = Vue;
const { createRouter, createWebHashHistory } = VueRouter;

// ---- Axios 拦截器 ----
axios.interceptors.request.use(function (config) {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});

axios.interceptors.response.use(
  function (res) { return res; },
  function (err) {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.hash = "#/login";
    }
    return Promise.reject(err);
  }
);

// ---- 路由 ----
const routes = [
  { path: "/", redirect: "/login" },
  { path: "/login", component: LoginPage },
  { path: "/doctor", component: DoctorPage, meta: { requiresAuth: true, role: "doctor" } },
  { path: "/patient", component: PatientPage, meta: { requiresAuth: true, role: "patient" } },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach(function (to, from, next) {
  const token = localStorage.getItem("token");
  if (to.meta.requiresAuth && !token) { next("/login"); return; }
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (to.meta.role && payload.role !== to.meta.role) {
        next(payload.role === "doctor" ? "/doctor" : "/patient"); return;
      }
      if (to.path === "/login") {
        next(payload.role === "doctor" ? "/doctor" : "/patient"); return;
      }
    } catch {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      next("/login"); return;
    }
  }
  next();
});

// ---- 挂载 ----
const app = createApp({});
app.use(router);
app.use(ElementPlus);
app.mount("#app");
