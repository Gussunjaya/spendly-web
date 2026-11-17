import { createRouter, createWebHistory } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/index'

/* Placeholder views (ringan) — diganti dengan implementasi penuh di langkah berikutnya */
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

/* Tunggu status onAuthStateChanged pertama kali sebelum navigasi berjalan */
let authReady = false
const authReadyPromise = new Promise((resolve) => {
  onAuthStateChanged(auth, (user) => {
    authReady = true
    resolve(user)
  })
})

router.beforeEach(async (to, from, next) => {
  await authReadyPromise

  const user = auth.currentUser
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
