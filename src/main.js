import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router/index.js";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/base.css";
// 좁은 화면 안전망. base 다음에 와야 덮어쓴다.
import "./styles/responsive.css";

createApp(App).use(createPinia()).use(router).mount("#app");
