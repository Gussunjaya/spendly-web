import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import WalletsView from '../views/WalletsView.vue'
import TransactionsView from '../views/TransactionsView.vue'
import BudgetsView from '../views/BudgetsView.vue'
import AccountView from '../views/AccountView.vue'
import AppLayout from '../components/AppLayout.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: LoginView,
    meta: { requiresGuest: true },
  },
  {
    path: '/',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: DashboardView,
      },
      {
        path: 'wallets',
        name: 'Wallets',
        component: WalletsView,
      },
      {
        path: 'transactions',
        name: 'Transactions',
        component: TransactionsView,
      },
      {
        path: 'budgets',
        name: 'Budgets',
        component: BudgetsView,
      },
      {
        path: 'account',
        name: 'Account',
        component: AccountView,
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

/* Guard navigasi — tunggu initAuthListener selesai sebelum keputusan arah.
   Vue Router 4: kembalikan nilai (string rute / true), bukan memanggil next() */
router.beforeEach(async (to, from) => {
  const authStore = useAuthStore()

  /* Tunggu status onAuthStateChanged pertama kali sebelum navigasi berjalan */
  if (authStore.loading) {
    await authStore.initAuthListener()
  }

  const user = authStore.user
  const requiresAuth = to.matched.some((route) => route.meta.requiresAuth)
  const requiresGuest = to.matched.some((route) => route.meta.requiresGuest)

  if (requiresAuth && !user) {
    return '/login'
  }

  if (requiresGuest && user) {
    return '/'
  }

  return true
})

export default router