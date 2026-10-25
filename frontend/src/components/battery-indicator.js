import { Box } from '@mui/material';
import { red, orange, green } from '@mui/material/colors';
import Battery20Icon from '@mui/icons-material/Battery20';
import Battery30Icon from '@mui/icons-material/Battery30';
import Battery50Icon from '@mui/icons-material/Battery50';
import Battery60Icon from '@mui/icons-material/Battery60';
import Battery80Icon from '@mui/icons-material/Battery80';
import Battery90Icon from '@mui/icons-material/Battery90';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';

// 电量图标梯度。此前 coyote-status 与 overview-coyote 各有一份完全相同的
// 七档阈值逻辑，调阈值容易漏改另一份。
export const BatteryIcon = ({ level = 0, fontSize }) => {
  const sx = fontSize ? { fontSize, color: undefined } : undefined;
  const colorSx = (c) => (fontSize ? { fontSize, color: c } : { color: c });
  return (
    <Box component="span" sx={sx}>
      {level <= 20 && <Battery20Icon sx={colorSx(red[500])} />}
      {level > 20 && level <= 30 && <Battery30Icon sx={colorSx(orange[500])} />}
      {level > 30 && level <= 50 && <Battery50Icon sx={colorSx(orange[500])} />}
      {level > 50 && level <= 60 && <Battery60Icon sx={colorSx(green[500])} />}
      {level > 60 && level <= 80 && <Battery80Icon sx={colorSx(green[500])} />}
      {level > 80 && level <= 90 && <Battery90Icon sx={colorSx(green[500])} />}
      {level > 90 && <BatteryFullIcon sx={colorSx(green[500])} />}
    </Box>
  );
};
