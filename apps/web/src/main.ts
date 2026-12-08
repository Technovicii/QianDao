import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import Student from './features/Student.vue';
import Admin from './features/Admin.vue';
import Scanner from './features/Scanner.vue';
import './styles.css';
import './motion/motion.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Student },
    { path: '/admin', component: Admin },
    { path: '/check-in', component: Scanner },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});
createApp(App).use(router).mount('#app');
