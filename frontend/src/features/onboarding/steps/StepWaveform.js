import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Alert, Box, Button, Typography, Stack, FormControl, InputLabel, Select } from '@mui/material';
import { useOnboarding } from 'src/contexts/onboarding-context';
import axios from 'axios';
import { PatternPreview } from 'src/components/pattern-preview';
import { getPatternDisplayName, getFirstVariant } from 'src/utils/pattern-names';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

export const StepWaveform = ({ onPrev }) => {
  // onboardingData 必须一起解构：漏掉它的话下面读 onboardingData.patternA
  // 会直接 ReferenceError，引导最后一步整树崩溃（_app 无 ErrorBoundary → 白屏）。
  const { onboardingData, updateData, completeOnboarding } = useOnboarding();
  // 从已保存的配置初始化：重开引导时若硬编码成 vibrator_4，
  // 用户一路点「下一步」就会把自己选好的波形悄悄改回默认值
  const [patternA, setPatternA] = useState(onboardingData.patternA || 'vibrator_4');
  const [patternB, setPatternB] = useState(onboardingData.patternB || 'vibrator_4');
  const [patternList, setPatternList] = useState([]);
  const [patternDetails, setPatternDetails] = useState({});
  const [isReady, setIsReady] = useState(false);
  // 保存失败要显式告诉用户。以前 catch 里直接 completeOnboarding()，
  // 波形根本没写进去却照样显示「准备就绪」，用户事后才发现设备没反应。
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    // 引导页也要兜底：后端没起时静默失败只会得到空下拉框 + 控制台
    // unhandled rejection，用户毫无线索。
    axios.get('/api/coyote/patterns').then((res) => {
      setPatternList(res.data.patterns || []);
    }).catch((err) => {
      console.error(err);
    });
    axios.get('/api/coyote/patterns/detail').then((res) => {
      setPatternDetails(res.data.patterns || {});
    }).catch((err) => {
      console.error(err);
    });
  }, []);

  // /settings 是异步拉取的，拿到后回填一次
  useEffect(() => {
    if (onboardingData.patternA) setPatternA(onboardingData.patternA);
    if (onboardingData.patternB) setPatternB(onboardingData.patternB);
  }, [onboardingData.patternA, onboardingData.patternB]);

  const handleStart = async () => {
    setSaveError('');
    try {
      await axios.post('/api/coyote/pattern', { pattern_a: patternA, pattern_b: patternB });
      updateData({ patternA, patternB });
      setIsReady(true);
      setTimeout(() => completeOnboarding(), 1500);
    } catch (err) {
      console.error(err);
      setSaveError(
        err.response?.data?.detail
          || '波形保存失败。请检查后端是否正常运行，然后重试。'
      );
    }
  };

  if (isReady) {
    return (
      <Stack spacing={3} alignItems="center" justifyContent="center" minHeight={300}>
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        >
          <CheckCircleIcon sx={{ fontSize: 80, color: '#22c55e' }} />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Typography variant="h5" fontWeight={600} textAlign="center">
            准备就绪
          </Typography>
          <Typography variant="body2" color="text.secondary" textAlign="center" mt={1}>
            正在进入主界面...
          </Typography>
        </motion.div>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" fontWeight={600} gutterBottom>
          选择你喜欢的波形
        </Typography>
        <Typography variant="body2" color="text.secondary">
          不同的波形带来不同的体验。你可以随时在设置中更改。
        </Typography>
      </Box>

      <Stack spacing={2}>
        <FormControl fullWidth size="small">
          <InputLabel id="pat-a-label">A 通道波形</InputLabel>
          <Select
            native
            value={patternA}
            label="A 通道波形"
            onChange={(e) => setPatternA(e.target.value)}
          >
            {patternList.map((p) => (
              <option key={p} value={p}>{getPatternDisplayName(p)}</option>
            ))}
          </Select>
        </FormControl>

        <Box sx={{ height: 120 }}>
          <PatternPreview pattern={getFirstVariant(patternDetails[patternA])} height={120} />
        </Box>

        <FormControl fullWidth size="small">
          <InputLabel id="pat-b-label">B 通道波形</InputLabel>
          <Select
            native
            value={patternB}
            label="B 通道波形"
            onChange={(e) => setPatternB(e.target.value)}
          >
            {patternList.map((p) => (
              <option key={p} value={p}>{getPatternDisplayName(p)}</option>
            ))}
          </Select>
        </FormControl>

        <Box sx={{ height: 120 }}>
          <PatternPreview pattern={getFirstVariant(patternDetails[patternB])} height={120} />
        </Box>
      </Stack>

      {saveError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => completeOnboarding()}>
              仍然继续
            </Button>
          }
        >
          {saveError}
        </Alert>
      )}

      <Stack direction="row" spacing={2}>
        <Button variant="outlined" onClick={onPrev} sx={{ flex: 1, borderRadius: 3 }}>
          ← 上一步
        </Button>
        <Button
          variant="contained"
          onClick={handleStart}
          sx={{
            flex: 1,
            borderRadius: 3,
            py: 1.5,
            background: 'linear-gradient(135deg, #22c55e, #16a34a)',
            '&:hover': { transform: 'scale(1.02)' },
          }}
        >
          ✓ 开始使用
        </Button>
      </Stack>
    </Stack>
  );
};
