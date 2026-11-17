import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import WalletsView from '../views/WalletsView.vue'
import TransactionsView from '../views/TransactionsView.vue'
import BudgetsView from '../views/BudgetsView.vue'
import AccountView from '../views/AccountView.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: LoginView,
    meta: { requiresGuest: true },
  },
  {
    path: '/',
    name: 'Dashboard',
    component: DashboardView,
    meta: { requiresAuth: true },
  },
  {
    path: '/wallets',
    name: 'Wallets',
    component: WalletsView,
    meta: { requiresAuth: true },
  },
  {
    path: '/transactions',
    name: 'Transactions',
    component: TransactionsView,
    meta: { requiresAuth: true },
  },
  {
    path: '/budgets',
    name: 'Budgets',
    component: BudgetsView,
    meta: { requiresAuth: true },
  },
  {
    path: '/account',
    name: 'Account',
    component: AccountView,
    meta: { requiresAuth: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

/* Guard navigasi — tunggu initAuthListener selesai sebelum keputusan arah */
router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore()

  /* Tunggu status onAuthStateChanged pertama kali sebelum navigasi berjalan */
  if (authStore.loading) {
    await authStore.initAuthListener()
  }

  const user = authStore.user
  const requiresAuth = to.matched.some((route) => route.meta.requiresAuth)
  const requiresGuest = to.matched.some((route) => route.meta.requiresGuest)

  if (requiresAuth && !user) {
    return next('/login')
  }

  if (requiresGuest && user) {
    return next('/')
  }

  return next()
})

export default router
