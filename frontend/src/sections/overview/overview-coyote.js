import PropTypes from 'prop-types';
import { Avatar, Card, CardContent, Stack, Typography } from '@mui/material';

import BluetoothDisabledIcon from '@mui/icons-material/BluetoothDisabled';
import BluetoothConnectedIcon from '@mui/icons-material/BluetoothConnected';
import BoltSharpIcon from '@mui/icons-material/BoltSharp';
import { yellow } from '@mui/material/colors';
import { useStatus } from 'src/contexts/status-context';
import { BatteryIcon } from 'src/components/battery-indicator';

export const OverviewCoyote = (props) => {
  const { sx } = props;

  // 设备状态来自全局 StatusProvider 单点轮询（此前这里自己 3s 轮询一次）
  const { status } = useStatus();
  const isConnected = !!(status && status.device_connected);
  // 设备已断开时清空电量显示，避免残留旧数据
  const battery = isConnected ? ((status && status.battery_level) ?? 0) : 0;

  return (
    <Card sx={sx}>
      <CardContent>
        <Stack
          alignItems="flex-start"
          direction="row"
          justifyContent="space-between"
          spacing={3}
        >
          <Stack spacing={1}>
            <Typography
              color="text.secondary"
              variant="overline"
            >
              Coyote
            </Typography>
            <Typography variant="h4">
              <div style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}>
                {/* 未连接时不要显示 0%：那会被误读成「电量耗尽」 */}
                {!isConnected && <>—</>}
                {isConnected && <BatteryIcon level={battery} fontSize={40} />}
                {isConnected && `${battery}%`}
              </div>
            </Typography>
          </Stack>
          <Avatar
            sx={{
              backgroundColor: yellow[700],
              height: 56,
              width: 56
            }}
          >
            <BoltSharpIcon sx={{ fontSize: 40, color: 'white' }} />
          </Avatar>
        </Stack>
        <Stack
          alignItems="center"
          direction="row"
          spacing={2}
          sx={{ mt: 2 }}
        >
          <Stack
            alignItems="center"
            direction="row"
            spacing={0.5}
          >
            {
              isConnected ? <BluetoothConnectedIcon color='success' /> :
                <BluetoothDisabledIcon color='error' />
            }
            <Typography
              color={isConnected ? 'success.main' : 'error.main'}
              variant="body2"
            >
              {isConnected ? '已连接' : '未连接'}
            </Typography>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
};

OverviewCoyote.propTypes = {
  sx: PropTypes.object
};
