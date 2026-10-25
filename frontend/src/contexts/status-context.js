import axios from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

const StatusContext = createContext({
  status: null,
  serverError: false,
  refresh: () => {}
});

const POLL_INTERVAL = 2000;

/**
 * 聚合状态的单点轮询 Provider。
 *
 * 此前 /api/coyote/aggregate_status 被三个组件各自 setInterval 轮询
 * （side-nav 2s + overview-osc-status 2s + overview-coyote 3s，概览页约
 * 2.2 请求/秒），Coyote 页还有第 4 个 /status 轮询（3s，且每次都读一次
 * BLE 电量）。这里收敛为一处：2 秒一次、带 in-flight 防堆积、后台标签页
 * 暂停，各组件通过 useStatus() 取同一份数据。
 */
export const StatusProvider = ({ children }) => {
  const [status, setStatus] = useState(null);
  const [serverError, setServerError] = useState(false);
  const failCountRef = useRef(0);
  const inFlightRef = useRef(false);
  const aliveRef = useRef(true);

  const refresh = useCallback(async () => {
    // 上一发还没回来就不再叠加：后端慢时轮询不会越积越多
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const res = await axios.get('/api/coyote/aggregate_status', { timeout: 5000 });
      if (!aliveRef.current) return;
      failCountRef.current = 0;
      setServerError(false);
      setStatus(res.data);
    } catch (err) {
      if (!aliveRef.current) return;
      console.error(err);
      failCountRef.current += 1;
      if (failCountRef.current >= 3) {
        setServerError(true);
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    refresh();
    const id = setInterval(() => {
      // 后台标签页没必要继续打接口，回到前台下一拍自然恢复
      if (typeof document !== 'undefined' && document.hidden) return;
      refresh();
    }, POLL_INTERVAL);
    return () => {
      aliveRef.current = false;
      clearInterval(id);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ status, serverError, refresh }),
    [status, serverError, refresh]
  );

  return <StatusContext.Provider value={value}>{children}</StatusContext.Provider>;
};

export const useStatus = () => useContext(StatusContext);
