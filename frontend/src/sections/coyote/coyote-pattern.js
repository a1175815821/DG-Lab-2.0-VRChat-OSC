import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Typography,
  Unstable_Grid2 as Grid
} from '@mui/material';
import { PatternPreview } from 'src/components/pattern-preview';
import { getPatternDisplayName, getFirstVariant } from 'src/utils/pattern-names';

export const CoyotePattern = () => {
  const [patternList, setPatternList] = useState([]);
  const [patternDetails, setPatternDetails] = useState({});
  const [patternA, setPatternA] = useState('');
  const [patternB, setPatternB] = useState('');
  const [openSuccess, setOpenSuccess] = useState(false);
  const [openError, setOpenError] = useState(false);
  const [message, setMessage] = useState('');
  const [showPollingError, setShowPollingError] = useState(false);
  const failCountRef = useRef(0);

  // 轮询请求成功时重置失败计数并隐藏告警
  const handlePollingSuccess = useCallback(() => {
    failCountRef.current = 0;
    setShowPollingError(false);
  }, []);

  // 轮询请求失败时累计失败次数，连续 3 次以上显示告警
  const handlePollingError = useCallback(() => {
    failCountRef.current += 1;
    if (failCountRef.current >= 3) {
      setShowPollingError(true);
    }
  }, []);

  const updatePattern = () => {
    const data = { "pattern_a": patternA, "pattern_b": patternB };
    axios.post('/api/coyote/pattern', data).then(() => {
      setOpenSuccess(true);
    }).catch((err) => {
      console.error(err);
      setMessage(err.response?.data?.detail || String(err));
      setOpenError(true);
    });
  }

  const getPatternList = () => {
    axios.get('/api/coyote/patterns').then((res) => {
      setPatternList(res.data.patterns);
      handlePollingSuccess();
    }).catch((err) => {
      console.error(err);
      handlePollingError();
    });
  }

  const getPatternDetails = useCallback(() => {
    axios.get('/api/coyote/patterns/detail').then((res) => {
      setPatternDetails(res.data.patterns || {});
      handlePollingSuccess();
    }).catch((err) => {
      console.error(err);
      handlePollingError();
    });
  }, [handlePollingSuccess, handlePollingError]);

  const getPattern = () => {
    axios.get('/api/coyote/pattern').then((res) => {
      setPatternA(res.data.pattern_a);
      setPatternB(res.data.pattern_b);
      handlePollingSuccess();
    }).catch((err) => {
      console.error(err);
      handlePollingError();
    });
  }

  const handleCloseSuccess = (event, reason) => {
    if (reason === 'clickaway') return;
    setOpenSuccess(false);
  }

  const handleCloseError = (event, reason) => {
    if (reason === 'clickaway') return;
    setOpenError(false);
  }

  useEffect(() => {
    getPatternList();
    getPatternDetails();
    getPattern();
  }, []);

  return (
    <Card>
      <CardHeader
        subheader="管理 Coyote 的输出波形。下方实时预览当前选中的波形。"
        title="波形"
      />
      <Divider />
      <CardContent>
        {showPollingError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            无法获取数据，请检查后端服务
          </Alert>
        )}
        <Grid container spacing={6} wrap="wrap">
          <Grid xs={12} sm={6} md={6}>
            <Stack spacing={2}>
              <FormControl fullWidth variant="standard">
                <InputLabel id="pattern-a-select-label">A 通道波形</InputLabel>
                <Select
                  labelId="pattern-a-select-label"
                  id="pattern-a-select"
                  value={patternA}
                  label="PatternA"
                  onChange={(evt) => setPatternA(evt.target.value)}
                >
                  {patternList.map((pattern) => (
                    <MenuItem value={pattern} key={"PatternA" + pattern}>
                      {getPatternDisplayName(pattern)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>A 通道预览</Typography>
                <PatternPreview
                  pattern={getFirstVariant(patternDetails[patternA])}
                />
              </Box>
            </Stack>
          </Grid>
          {/* Grid2 无 item 属性，子元素天然是 item */}
          <Grid xs={12} sm={6} md={6}>
            <Stack spacing={2}>
              <FormControl fullWidth variant="standard">
                <InputLabel id="pattern-b-select-label">B 通道波形</InputLabel>
                <Select
                  labelId="pattern-b-select-label"
                  id="pattern-b-select"
                  value={patternB}
                  label="PatternB"
                  onChange={(evt) => setPatternB(evt.target.value)}
                >
                  {patternList.map((pattern) => (
                    <MenuItem value={pattern} key={"PatternB" + pattern}>
                      {getPatternDisplayName(pattern)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>B 通道预览</Typography>
                <PatternPreview
                  pattern={getFirstVariant(patternDetails[patternB])}
                />
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </CardContent>
      <Divider />
      <CardActions sx={{ justifyContent: 'flex-end' }}>
        <Button
          id="save-pattern"
          variant="contained"
          onClick={() => updatePattern()}
        >
          保存
        </Button>
        <Snackbar
          open={openSuccess}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          autoHideDuration={5000}
          onClose={handleCloseSuccess}
        >
          <Alert onClose={handleCloseSuccess} severity="success" sx={{ width: '100%' }}>
            波形更新成功！
          </Alert>
        </Snackbar>
        <Snackbar
          open={openError}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          autoHideDuration={5000}
          onClose={handleCloseError}
        >
          <Alert onClose={handleCloseError} severity="error" sx={{ width: '100%' }}>
            波形更新失败：{message}
          </Alert>
        </Snackbar>
      </CardActions>
    </Card>
  );
};
