import { useRef, useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  LinearProgress,
  Snackbar,
  Stack,
  TextField,
  Typography,
  Unstable_Grid2 as Grid
} from '@mui/material';
import BluetoothDisabledIcon from '@mui/icons-material/BluetoothDisabled';
import BluetoothConnectedIcon from '@mui/icons-material/BluetoothConnected';

import { useEffect } from 'react';
import { useStatus } from 'src/contexts/status-context';
import { BatteryIcon } from 'src/components/battery-indicator';

// 后端 coyote_connect_timeout 默认 40 秒；挂载后从 /settings 读取实际值。
// 真正的预算还要加上「扫描 + 重试次数 × 单次超时」，由后端给出
// coyote_connect_budget（见 settings.connect_budget）。
const CONNECT_TIMEOUT = 40;
const CONNECT_BUDGET = 130;

export const CoyoteStats = () => {
  // 设备连接状态 / 电量 / UID / 安全模式：来自全局 StatusProvider 单点轮询。
  // 此前这里自己 3s 轮询 /status（每次都走一次 BLE 读电量），还要单独打
  // /uid、/safe_mode；现在全部并入聚合轮询，本组件不再自建定时器。
  const { status: aggregateStatus, serverError, refresh: refreshStatus } = useStatus();

  const [uid, setUid] = useState('');
  const uidEditedRef = useRef(false);
  const connected = !!(aggregateStatus && aggregateStatus.device_connected);
  // 设备已断开时清空电量显示，避免残留旧数据
  const battery = connected ? ((aggregateStatus && aggregateStatus.battery_level) ?? 0) : 0;
  // 安全模式：状态还没拿到时保守按「已开启」处理，宁可多弹一次二次确认，
  // 也不能误导用户跳过「全功率输出」警告（与旧 getSafeMode 的失败兜底一致）。
  const safeMode = aggregateStatus ? !!aggregateStatus.safe_mode : true;

  const [openSuccess, setOpenSuccess] = useState(false);
  const [openError, setOpenError] = useState(false);
  const [message, setMessage] = useState('');
  // 记录最近一次动作（'start' / 'stop'），用于显示对应的成功提示文案
  const [actionType, setActionType] = useState('start');

  const [confirmOpen, setConfirmOpen] = useState(false);

  // 连接中状态与剩余超时倒计时
  const [connecting, setConnecting] = useState(false);
  const [connectRemaining, setConnectRemaining] = useState(0);
  // 连接总预算（扫描 + 重试 × 单次超时）。以前前端硬编码 40s，
  // 比后端最坏 130s 短得多 → 倒计时先到点就 abort + /stop，
  // 慢一点的蓝牙永远连不上，用户只看到「连接超时」。
  const [connectBudget, setConnectBudget] = useState(CONNECT_BUDGET);
  // 连接会话标识：超时后递增以使迟到的 POST 回调失效，避免重复提示
  const connectSessionRef = useRef(0);
  const connectAbortRef = useRef(null);

  // 已保存的 UID 从 /settings 初始化；连接后再同步实际地址。
  // 用户编辑过就停止回填，包括主动清空以重新扫描的情况。
  useEffect(() => {
    if (!uidEditedRef.current && aggregateStatus?.uid) {
      setUid(aggregateStatus.uid);
    }
  }, [aggregateStatus]);

  // 从后端读取连接超时与总预算，避免前端倒计时与后端实际超时脱节
  const getConnectTimeout = () => {
    axios.get('/settings').then((res) => {
      if (!uidEditedRef.current) setUid(res.data.coyote_uid || '');
      const t = (res.data && res.data.coyote_connect_timeout) || CONNECT_TIMEOUT;
      const budget = res.data && res.data.coyote_connect_budget;
      if (typeof budget === 'number' && budget > 0) {
        setConnectBudget(Math.ceil(budget));
      } else {
        // 旧版后端没有该字段时的兜底：扫描 10s + 3 次重试
        setConnectBudget(t * 3 + 10);
      }
    }).catch((err) => {
      console.error(err);
    });
  }

  const startDevice = () => {
    const data = { "uid": uid };
    setActionType('start');
    // 进入连接中状态并启动倒计时
    connectSessionRef.current += 1;
    const session = connectSessionRef.current;
    setConnecting(true);
    setConnectRemaining(connectBudget);
    connectAbortRef.current = new AbortController();
    axios.post('/api/coyote/start', data, {
      signal: connectAbortRef.current.signal,
      // 给后端留出足够时间：预算 + 5s 余量，避免请求先于倒计时被掐断
      timeout: (connectBudget + 5) * 1000,
    }).then(() => {
      // 超时后迟到的回调，忽略以避免与"连接超时"提示冲突
      if (session !== connectSessionRef.current) return;
      // 必须在这里主动解除 connecting。以前只靠 3 秒一次的 /status 轮询
      // 发现 connected 才解除，一旦 /status 持续 500，按钮会永远卡在
      // 「连接中...」且 disabled，除了刷新页面没有别的出路。
      setConnecting(false);
      setConnectRemaining(0);
      // 立即拉一次聚合状态，让「已连接/电量」不等下一拍轮询（最长 2s）就刷新
      refreshStatus();
      setOpenSuccess(true);
    }).catch((err) => {
      if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError') return;
      console.error(err);
      if (session !== connectSessionRef.current) return;
      setConnecting(false);
      setMessage(err.response?.data?.detail || String(err));
      setOpenError(true);
    }).finally(() => {
      if (session === connectSessionRef.current) {
        connectAbortRef.current = null;
      }
    });
  }

  const stopDevice = () => {
    setActionType('stop');
    // 停止是有副作用的操作，用 POST（GET 形式仅为兼容退出时的优雅停机调用而保留）
    axios.post('/api/coyote/stop').then(() => {
      setOpenSuccess(true);
      // 立即拉一次聚合状态；电量/连接状态由轮询体系接管，不再本地硬清
      refreshStatus();
    }).catch((err) => {
      console.error(err);
      setMessage(err.response?.data?.detail || String(err));
      setOpenError(true);
    });
  }

  const handleCloseSuccess = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setOpenSuccess(false);
  }

  const handleCloseError = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setOpenError(false);
  }

  const handleCloseConfirm = () => {
    setConfirmOpen(false);
  }

  const handleConfirmStart = () => {
    setConfirmOpen(false);
    startDevice();
  }

  useEffect(() => {
    getConnectTimeout();
    return () => {
      if (connectAbortRef.current) {
        connectAbortRef.current.abort();
      }
    };
  }, []);

  // 连接中：轮询检测到 is_connected 变为 true 时恢复正常状态
  useEffect(() => {
    if (connecting && connected) {
      setConnecting(false);
      setConnectRemaining(0);
    }
  }, [connecting, connected]);

  // 连接中：每秒倒计时，到 0 视为连接超时
  useEffect(() => {
    if (!connecting) return;
    if (connectRemaining <= 0) {
      // 递增会话标识，使迟到的 POST 回调失效
      connectSessionRef.current += 1;
      if (connectAbortRef.current) {
        connectAbortRef.current.abort();
        connectAbortRef.current = null;
      }
      // Tell the backend to cancel the in-flight BLE operation as well.
      axios.post('/api/coyote/stop').catch((err) => console.error(err));
      setConnecting(false);
      setMessage('连接超时');
      setOpenError(true);
      return;
    }
    const id = setTimeout(() => setConnectRemaining((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [connecting, connectRemaining]);

  return (
    <Card>
      <CardHeader
        subheader="Coyote 设备的工作状态"
        title="Coyote 状态"
      />
      <Divider />
      <CardContent>
        {serverError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            无法连接到服务器
          </Alert>
        )}
        <Grid
          container
          spacing={6}
          wrap="wrap"
          alignItems="center"
          justifyContent="center"
        >

          <Grid
            xs={12}
            sm={12}
            md={12}
          >
            <TextField
              label="Coyote UID"
              variant="standard"
              value={uid}
              sx={{ ml: 1, width: '100%' }}
              helperText="留空将自动检测设备"
              onChange={(evt) => {
                uidEditedRef.current = true;
                setUid(evt.target.value);
              }} />
          </Grid>

          <Grid
            xs={12}
            sm={6}
            md={4}
          >
            {/* 原来用 <Typography variant="h7">：h7 不是 MUI 的合法变体，
                Typography 会退化渲染成无样式的 <span>，这两个卡片行
                与页面其余排版不一致；且 <span> 里塞 <div> 也是无效嵌套。 */}
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.5}
              flexWrap="wrap"
              useFlexGap
            >
              <BatteryIcon level={battery} />
              <Typography variant="body1">电量：{battery}%</Typography>
            </Stack>
          </Grid>
          <Grid
            md={4}
            sm={6}
            xs={12}
          >
            <Stack direction="row" alignItems="center" spacing={0.5}>
              {
                connected ? <BluetoothConnectedIcon color='success' /> :
                  <BluetoothDisabledIcon color='error' />
              }
              <Typography
                variant="body1"
                color={connected ? 'success.main' : 'error.main'}
              >
                {connected ? '已连接' : '未连接'}
              </Typography>
            </Stack>
          </Grid>
          <Grid
            md={4}
            sm={6}
            xs={12}
          >
            <Stack spacing={1}>
              <Button
                variant="outlined"
                size="medium"
                color={connected ? 'error' : 'success'}
                // 只在「连接中」禁用。原先还叠加了 connected != wantedStatus，
                // 蓝牙意外掉线后 wantedStatus 永远复位不了，按钮会被永久禁用
                // 「等待中」，除了刷新页面没有任何出路。
                disabled={connecting}
                onClick={() => {
                  if (!connected) {
                    if (safeMode) {
                      startDevice();
                    } else {
                      setConfirmOpen(true);
                    }
                  } else {
                    stopDevice();
                  }
                }}
              >
                {connecting ? `连接中... 剩余 ${connectRemaining} 秒` :
                  (connected ? '断开并停止' : '连接并启动')}
              </Button>
              {connecting && <LinearProgress />}
              <Dialog
                open={confirmOpen}
                onClose={handleCloseConfirm}
              >
                <DialogTitle>安全模式已关闭</DialogTitle>
                <DialogContent>
                  <DialogContentText>
                    警告：安全模式已关闭，设备将以全功率（0-200）输出，可能造成不适或风险。确认要继续启动吗？
                  </DialogContentText>
                </DialogContent>
                <DialogActions>
                  <Button onClick={handleCloseConfirm}>取消</Button>
                  <Button onClick={handleConfirmStart} color="warning" variant="contained">
                    确认启动
                  </Button>
                </DialogActions>
              </Dialog>
              <Snackbar open={openSuccess}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                autoHideDuration={5000}
                onClose={handleCloseSuccess}>
                <Alert onClose={handleCloseSuccess}
                  severity="success"
                  sx={{ width: '100%' }}>
                  {actionType === 'start' ? '启动 Coyote 成功！' : '已停止 Coyote'}
                </Alert>
              </Snackbar>
              <Snackbar open={openError}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                autoHideDuration={5000}
                onClose={handleCloseError}>
                <Alert onClose={handleCloseError}
                  severity="error"
                  sx={{ width: '100%' }}>
                  {actionType === 'start' ? '启动 Coyote 失败' : '停止 Coyote 失败'}：{message}
                </Alert>
              </Snackbar>
            </Stack>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
};
