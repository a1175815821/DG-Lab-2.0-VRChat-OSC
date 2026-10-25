// A/B 通道信号状态色（活跃度圆点、进度条）。
// 用固定的 Material 500 系色值而不是主题 palette：这些指示元素同时出现在
// 深色侧边栏（两种主题下都是深底）和浅色/深色卡片上，而 palette 的
// success.main 在浅色主题下是深绿（#2e7d32），在深色侧边栏上对比度不足。
// 此前这些色值在 side-nav 与 overview-osc-status 各硬编码了一份。
export const SIGNAL_COLORS = {
  ok: '#4caf50',     // 信号活跃（绿）
  wait: '#ff9800',   // 等待信号（橙）
  idle: '#9e9e9e',   // 未运行 / 未收到信号（灰）
  mapped: '#2196f3', // 映射强度进度条（蓝）
};

// 通道圆点颜色：OSC 未运行一律灰，其次活跃绿 / 等待橙
export const channelDotColor = (oscRunning, active) =>
  !oscRunning ? SIGNAL_COLORS.idle : (active ? SIGNAL_COLORS.ok : SIGNAL_COLORS.wait);
