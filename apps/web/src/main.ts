import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import './styles.css';
import './motion/motion.css';
import './styles/audit.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./features/Student.vue') },
    { path: '/admin', component: () => import('./features/Admin.vue') },
    { path: '/check-in', component: () => import('./features/Scanner.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});
createApp(App).use(router).mount('#app');
