import axios from 'axios';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import PropTypes from 'prop-types';
import ArrowTopRightOnSquareIcon from '@heroicons/react/24/solid/ArrowTopRightOnSquareIcon';
import {
  Box,
  Button,
  Divider,
  Drawer,
  Grid,
  Slider,
  Stack,
  SvgIcon,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { Scrollbar } from 'src/components/scrollbar';
import { items } from './config';
import { SideNavItem } from './side-nav-item';
import { useState, useEffect, useRef } from 'react';
import { useOnboarding } from 'src/contexts/onboarding-context';
import { useStatus } from 'src/contexts/status-context';
import { SIGNAL_COLORS, channelDotColor } from 'src/utils/status-colors';
import GitHubIcon from '@mui/icons-material/GitHub';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import CallSplitRoundedIcon from '@mui/icons-material/CallSplitRounded';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';

export const SideNav = (props) => {
  const { open, onClose } = props;
  const pathname = usePathname();
  const { reopenOnboarding, sharedSafeMode } = useOnboarding();
  const theme = useTheme();
  const lgUp = useMediaQuery((theme) => theme.breakpoints.up('lg'));
  const isDark = theme.palette.mode === 'dark';

  const [stars, setStars] = useState(0);
  const [forks, setForks] = useState(0);

  // OSC 链接状态 / 后端连接错误 / 聚合状态数据：来自全局 StatusProvider 单点轮询。
  // 此前这里自己 setInterval 2s 轮询 aggregate_status，与概览页两个组件各轮各的，
  // 同一接口约 2.2 请求/秒；现在全站只轮询一处。
  const { status: aggregateStatus, serverError, refresh: refreshStatus } = useStatus();
  const oscRunning = !!(aggregateStatus && aggregateStatus.osc_running);
  const aActive = !!(aggregateStatus && aggregateStatus.a_active);
  const bActive = !!(aggregateStatus && aggregateStatus.b_active);

  // 强度上限（A/B 通道），范围 0-200，对齐 DG-Lab Coyote 官方规格
  const [maxPowerA, setMaxPowerA] = useState(0);
  const [maxPowerB, setMaxPowerB] = useState(0);
  const [powerHint, setPowerHint] = useState('');
  // 安全模式：限制滑块上限为 100，否则 200
  const [safeMode, setSafeMode] = useState(true);
  // 用户正在拖动滑块 / 正在输入数值。为 true 时轮询不回写，
  // 否则每 2 秒一次的服务端值会把用户还没保存的输入直接冲掉。
  const editingPowerRef = useRef(false);
  // 强度保存串行化：in-flight 标记 + 拖动期间最后一次取值的暂存
  const savingPowerRef = useRef(false);
  const pendingPowerRef = useRef(null);
  // 是否已经成功从服务端读到过一次强度上限。
  // 两个滑块的初值都是 0，接口是「同时提交 A 和 B」的语义：
  // 首次轮询成功之前用户若改了 A 并失焦，会把 B 一起提交成 0，
  // 静默清掉 B 通道的强度上限（服务器返回 200，界面也显示「已保存」）。
  const loadedPowerRef = useRef(false);

  // GitHub 统计：缓存优先 + 后台刷新。
  // 侧边栏随页面重挂载，此前每次切页都重新请求未认证的 GitHub API
  // （60 次/小时/IP），localStorage 缓存只在请求失败时兜底 —— 一旦被限流，
  // stars/forks 就显示空白。现在先渲染缓存值，缓存超过保鲜期才真正打 API。
  const getGithubStats = () => {
    const GITHUB_STATS_TTL = 6 * 60 * 60 * 1000; // 6 小时
    try {
      const cached = JSON.parse(localStorage.getItem('github_stats') || 'null');
      if (cached && typeof cached.stars === 'number') {
        setStars(cached.stars);
        setForks(cached.forks);
        if (Date.now() - (cached.ts || 0) < GITHUB_STATS_TTL) return;
      }
    } catch (e) {}
    axios.get('https://api.github.com/repos/a1175815821/DG-Lab-2.0-VRChat-OSC', { timeout: 5000 }).then((res) => {
      setStars(res.data.stargazers_count);
      setForks(res.data.forks_count);
      // 缓存到 localStorage
      try {
        localStorage.setItem('github_stats', JSON.stringify({
          stars: res.data.stargazers_count,
          forks: res.data.forks_count,
          ts: Date.now()
        }));
      } catch (e) {}
    }).catch((err) => {
      // 拉不到就保持缓存值（或初始 0），不打断界面
      console.error(err);
    });
  }

  // 服务端聚合状态 → 本地可编辑状态同步。
  // 用户正在拖动/输入时不回写，否则每 2 秒一次的服务端值会把
  // 用户还没保存的输入直接冲掉。
  useEffect(() => {
    if (!aggregateStatus) return;
    if (!editingPowerRef.current) {
      setMaxPowerA(aggregateStatus.max_power_a);
      setMaxPowerB(aggregateStatus.max_power_b);
    }
    loadedPowerRef.current = true;
    setSafeMode(!!aggregateStatus.safe_mode);
  }, [aggregateStatus]);

  // 松开滑块时自动保存
  const saveMaxPower = (a, b) => {
    // 还没读到服务端配置就保存，会把另一个通道写成 0（见 loadedPowerRef 注释）
    if (!loadedPowerRef.current) {
      editingPowerRef.current = false;
      setPowerHint('配置同步中，请稍后重试');
      setTimeout(() => setPowerHint(''), 2000);
      refreshStatus();
      return;
    }
    // 拖动会连续触发 onChangeCommitted，并发 POST 会让后端按
    // 「当前 pow / 旧 max_power」的比例反复换算，结果互相覆盖。
    // 这里串行化：保存进行中只记录最后一次取值，结束后补发。
    if (savingPowerRef.current) {
      pendingPowerRef.current = { a, b };
      return;
    }
    savingPowerRef.current = true;
    const data = { "pow_a": a, "pow_b": b };
    // 设备已连接时后端会顺带写蓝牙，请求可能长时间不回；
    // 不给超时的话 editingPowerRef 永远解不了锁，强度就不再从服务端回写。
    axios.post('/api/coyote/max_power', data, { timeout: 8000 }).then(() => {
      setPowerHint('已保存');
      setTimeout(() => setPowerHint(''), 1500);
    }).catch((err) => {
      console.error(err);
      setPowerHint('保存失败');
      setTimeout(() => setPowerHint(''), 2000);
    }).finally(() => {
      // 保存完成（成功或失败）后才解除编辑锁：
      // 失败时让下一轮轮询把真实值拉回来，用户能看到自己改的没生效
      savingPowerRef.current = false;
      editingPowerRef.current = false;
      const pending = pendingPowerRef.current;
      if (pending) {
        pendingPowerRef.current = null;
        saveMaxPower(pending.a, pending.b);
      }
    });
  };

  useEffect(() => {
    getGithubStats();
    // 聚合状态轮询已上移到全局 StatusProvider，这里不再自建定时器
  }, []);

  useEffect(() => {
    setSafeMode(sharedSafeMode);
  }, [sharedSafeMode]);

  // 侧边栏背景色：深色模式下用更深的色调，浅色模式下用品牌色 indigo 的深色变体
  const sideBg = isDark ? '#0B1220' : '#1C2536';
  // 滑块上限：安全模式 100，否则 200
  const powerMax = safeMode ? 100 : 200;
  const sideColor = 'common.white';
  const mutedColor = isDark ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.75)';
  const dimColor = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.55)';

  const content = (
    <Scrollbar
      sx={{
        height: '100%',
        '& .simplebar-content': {
          height: '100%'
        },
        '& .simplebar-scrollbar:before': {
          background: 'rgba(255,255,255,0.3)'
        }
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%'
        }}
      >
        <Box sx={{ p: 3 }}>
          <Box
            sx={{
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              borderRadius: 1,
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              mt: 2,
              p: '12px'
            }}
          >
            <MonitorHeartOutlinedIcon sx={{ fontSize: 40, color: 'primary.main' }} />
            <div>
              <Typography
                color="inherit"
                variant="subtitle1"
              >
                DG-Lab 2.0
              </Typography>
              <Typography
                sx={{ color: dimColor }}
                variant="body2"
              >
                VRChat OSC
              </Typography>
            </div>
            <SvgIcon
              fontSize="small"
              sx={{ color: mutedColor }}
            >
            </SvgIcon>
          </Box>
        </Box>

        {/* 强度上限调整：放在 “OSC Toys / 玩具 VRC 插件” 标识下方，方便随时调整 */}
        <Box sx={{ px: 2, pb: 2 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography sx={{ color: 'common.white', fontSize: 12, fontWeight: 600 }}>
              强度上限
            </Typography>
            {/* OSC 整体状态指示 */}
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: oscRunning ? SIGNAL_COLORS.ok : SIGNAL_COLORS.idle,
                  display: 'inline-block'
                }}
              />
              <Typography sx={{ color: mutedColor, fontSize: 10 }}>
                {oscRunning ? 'OSC 运行中' : 'OSC 未启动'}
              </Typography>
            </Stack>
          </Stack>
          <Typography sx={{ color: dimColor, fontSize: 11, mb: 1 }}>
            满信号时的输出上限（0–200，默认 1:1）。松开或回车保存。
          </Typography>

          {/* 连续 3 次轮询失败时的可见提示。
              以前只 setServerError(true) 却从不渲染，等于状态白算 ——
              后端挂了用户看不到任何线索，只以为「调了没反应」。 */}
          {serverError && (
            <Box
              sx={{
                mb: 1,
                px: 1,
                py: 0.75,
                borderRadius: 1,
                backgroundColor: 'rgba(240, 68, 56, 0.15)',
                border: '1px solid rgba(240, 68, 56, 0.4)'
              }}
            >
              <Typography sx={{ color: '#FDA29B', fontSize: 11, lineHeight: 1.4 }}>
                无法连接到后端服务，强度设置可能未生效
              </Typography>
            </Box>
          )}

          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
            {/* A 通道标签 + 信号状态圆点 */}
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ width: 24 }}>
              <Typography sx={{ color: 'common.white', fontSize: 12 }}>A</Typography>
              <Box
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: channelDotColor(oscRunning, aActive),
                  display: 'inline-block'
                }}
              />
            </Stack>
            <Slider
              value={maxPowerA}
              onChange={(e, v) => {
                editingPowerRef.current = true;
                setMaxPowerA(v);
              }}
              onChangeCommitted={(e, v) => saveMaxPower(v, maxPowerB)}
              max={powerMax}
              size="small"
              sx={{ color: 'primary.main', flex: 1 }}
            />
            <TextField
              value={maxPowerA}
              onFocus={() => { editingPowerRef.current = true; }}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) setMaxPowerA(Math.min(powerMax, Math.max(0, v)));
                else setMaxPowerA(0);
              }}
              onBlur={() => saveMaxPower(maxPowerA, maxPowerB)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              inputProps={{ min: 0, max: powerMax, style: { color: '#fff', textAlign: 'center', padding: '2px 4px', fontSize: 12 } }}
              variant="standard"
              sx={{ width: 44, '.MuiInput-root:before': { borderBottomColor: 'rgba(255,255,255,0.3)' } }}
            />
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            {/* B 通道标签 + 信号状态圆点 */}
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ width: 24 }}>
              <Typography sx={{ color: 'common.white', fontSize: 12 }}>B</Typography>
              <Box
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: channelDotColor(oscRunning, bActive),
                  display: 'inline-block'
                }}
              />
            </Stack>
            <Slider
              value={maxPowerB}
              onChange={(e, v) => {
                editingPowerRef.current = true;
                setMaxPowerB(v);
              }}
              onChangeCommitted={(e, v) => saveMaxPower(maxPowerA, v)}
              max={powerMax}
              size="small"
              sx={{ color: 'primary.main', flex: 1 }}
            />
            <TextField
              value={maxPowerB}
              onFocus={() => { editingPowerRef.current = true; }}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) setMaxPowerB(Math.min(powerMax, Math.max(0, v)));
                else setMaxPowerB(0);
              }}
              onBlur={() => saveMaxPower(maxPowerA, maxPowerB)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              inputProps={{ min: 0, max: powerMax, style: { color: '#fff', textAlign: 'center', padding: '2px 4px', fontSize: 12 } }}
              variant="standard"
              sx={{ width: 44, '.MuiInput-root:before': { borderBottomColor: 'rgba(255,255,255,0.3)' } }}
            />
          </Stack>

          {/* 通道状态说明 */}
          {oscRunning && (
            <Typography sx={{ color: dimColor, fontSize: 10, mt: 0.5 }}>
              绿点=信号活跃 · 黄点=等待信号
            </Typography>
          )}

          {powerHint && (
            <Typography
              sx={{
                color: powerHint === '保存失败' ? 'error.main' : 'success.main',
                fontSize: 11,
                mt: 0.5,
                textAlign: 'right'
              }}
            >
              {powerHint}
            </Typography>
          )}
        </Box>

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.12)' }} />
        <Box
          component="nav"
          sx={{
            flexGrow: 1,
            px: 2,
            py: 3
          }}
        >
          <Stack
            component="ul"
            spacing={0.5}
            sx={{
              listStyle: 'none',
              p: 0,
              m: 0
            }}
          >
            {items.map((item) => {
              const active = item.path ? (pathname === item.path) : false;

              return (
                <SideNavItem
                  active={active}
                  disabled={item.disabled}
                  external={item.external}
                  icon={item.icon}
                  key={item.title}
                  path={item.path}
                  title={item.title}
                />
              );
            })}
          </Stack>
        </Box>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.12)' }} />
        <Box
          sx={{
            px: 2,
            py: 3
          }}
        >
          <Button
            fullWidth
            size="small"
            variant="outlined"
            onClick={reopenOnboarding}
            sx={{ mb: 2, color: 'common.white', borderColor: 'rgba(255,255,255,0.3)' }}
          >
            重新打开新手引导
          </Button>
          <Typography
            sx={{ color: 'common.white' }}
            variant="subtitle2"
          >
            喜欢这个项目？
          </Typography>
          <Typography
            sx={{ color: dimColor }}
            variant="body2"
          >
            欢迎参与开发或点个 Star！
          </Typography>

          <Box sx={{ mt: 1, color: 'common.white' }}>
            <Grid container>
              <Grid item xs={2}>
                <Box
                  component={NextLink}
                  target="_blank"
                  href="https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC"
                  sx={{ mt: 1, color: 'common.white' }}
                >
                  <GitHubIcon sx={{ fontSize: 40 }} />
                </Box>
              </Grid>
              <Grid item xs={9}>
                <Grid container>
                  <Grid item xs={12} style={{ height: "18px" }}>
                    <Typography
                      variant="body1"
                      sx={{ color: 'common.white', height: "18px", marginLeft: "4px" }}
                    >
                      GitHub
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography
                      sx={{ color: mutedColor }}
                      variant="body2"
                      component={'span'}
                    >
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                      }}>
                        <StarBorderRoundedIcon /> {stars}
                        &nbsp;&nbsp;
                        <CallSplitRoundedIcon /> {forks}
                      </div>
                    </Typography>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </Box>
          <Button
            component="a"
            endIcon={(
              <SvgIcon fontSize="small">
                <ArrowTopRightOnSquareIcon />
              </SvgIcon>
            )}
            fullWidth
            href="https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC"
            sx={{ mt: 2 }}
            target="_blank"
            variant="contained"
          >
            前往 GitHub 仓库
          </Button>
        </Box>
      </Box>
    </Scrollbar>
  );

  const paperProps = {
    sx: {
      backgroundColor: sideBg,
      color: sideColor,
      width: 280
    }
  };

  if (lgUp) {
    return (
      <Drawer
        anchor="left"
        open
        PaperProps={paperProps}
        variant="permanent"
      >
        {content}
      </Drawer>
    );
  }

  return (
    <Drawer
      anchor="left"
      onClose={onClose}
      open={open}
      PaperProps={paperProps}
      sx={{ zIndex: (theme) => theme.zIndex.appBar + 100 }}
      variant="temporary"
    >
      {content}
    </Drawer>
  );
};

SideNav.propTypes = {
  onClose: PropTypes.func,
  open: PropTypes.bool
};
