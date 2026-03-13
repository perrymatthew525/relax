import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "home",
      component: () => import("../views/HomeView.vue"),
    },
    {
      path: "/dither",
      name: "dither",
      component: () => import("../views/DitherView.vue"),
    },
    {
      path: "/sim",
      name: "sim",
      component: () => import("../views/SimView.vue"),
    },
    {
      path: "/test",
      name: "test",
      component: () => import("../views/TestView.vue"),
    },
    {
      path: "/palette",
      name: "palette",
      component: () => import("../views/PaletteView.vue"),
    },
  ],
});

export default router;
