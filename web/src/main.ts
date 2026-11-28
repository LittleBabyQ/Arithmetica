import './styles/app.css';
import './styles/theme-fresh.css';
import { App } from './ui/app';

const root = document.getElementById('app');
if (!root) {
  throw new Error('找不到挂载点 #app');
}

const app = new App(root);
app.mount();

// 便于在控制台核对引擎版本信息（不暴露任何玩家数据）
declare global {
  interface Window {
    __ARITHMETICA__?: { mounted: boolean };
  }
}
window.__ARITHMETICA__ = { mounted: true };
