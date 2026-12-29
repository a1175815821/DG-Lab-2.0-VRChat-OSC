"""v3.5.0 regressions: final OSC samples, zero limits, and waveform order."""
import asyncio
import time
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from pythonosc.udp_client import SimpleUDPClient

from routers import coyote
from settings import Settings
from toys.estim.coyote import dg_encoding, dg_interface


class TestOscWindowOutput(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.config = Settings(window_size=0.03)
        self.writes = []

        async def set_pwm(a, b):
            self.writes.append((a, b))
            if a >= 0:
                self.device.pow_a = a
            if b >= 0:
                self.device.pow_b = b

        self.device = SimpleNamespace(
            is_connected=True, pow_a=0, pow_b=0,
            set_pwm=AsyncMock(side_effect=set_pwm),
            stop=AsyncMock(), disconnect=AsyncMock(),
            ble_link_alive=lambda: True,
        )
        self.patches = [
            patch.object(coyote, "settings", self.config),
            patch.object(coyote, "ci", self.device),
            patch.object(dg_interface, "_can_update_power_set_time", time.time()),
        ]
        for item in self.patches:
            item.start()
        coyote._reset_power_windows()

    async def asyncTearDown(self):
        coyote._reset_power_windows()
        await asyncio.sleep(0)
        for item in reversed(self.patches):
            item.stop()

    async def test_single_final_sample_is_flushed_without_another_packet(self):
        coyote.coyote_handler_a("/test", "A", 1.0)
        coyote.coyote_handler_b("/test", "B", 0.5)
        await asyncio.sleep(0.06)
        self.assertIn((50, -1), self.writes)
        self.assertIn((-1, 37), self.writes)
        self.assertEqual(coyote.param_queue_a, [])
        self.assertEqual(coyote.param_queue_b, [])

    async def test_current_sample_is_included_when_window_expires(self):
        coyote.param_queue_a[:] = [0.2]
        coyote.last_time_a = time.time() - 1
        coyote.coyote_handler_a("/test", "A", 0.8)
        await asyncio.sleep(0)
        self.assertAlmostEqual(coyote.latest_avg_a, 0.5)
        self.assertEqual(self.device.pow_a, 37)

    async def test_zero_inside_window_cancels_pending_high_output(self):
        for handler, channel in ((coyote.coyote_handler_a, "A"), (coyote.coyote_handler_b, "B")):
            handler("/test", channel, 1.0)
            self.config.can_update_power = False
            handler("/test", channel, 0.0)
        await asyncio.sleep(0.06)
        self.assertEqual(self.writes, [(0, -1), (-1, 0)])
        self.assertEqual(coyote.latest_mapped_a, 0.0)
        self.assertEqual(coyote.latest_mapped_b, 0.0)

    async def test_zero_after_window_does_not_replay_previous_high(self):
        coyote.param_queue_a[:] = [1.0]
        coyote.last_time_a = time.time() - 1
        coyote.coyote_handler_a("/test", "A", 0.0)
        await asyncio.sleep(0)
        self.assertEqual(self.writes, [(0, -1)])
        self.assertEqual(coyote.param_queue_a, [])

    async def test_locked_final_sample_is_written_after_unlock(self):
        self.config.can_update_power = False
        coyote.coyote_handler_a("/test", "A", 1.0)
        await asyncio.sleep(0.04)
        self.assertEqual(self.writes, [])
        self.config.can_update_power = True
        await asyncio.sleep(0.03)
        self.assertEqual(self.writes, [(50, -1)])

    async def test_stop_cancels_pending_window(self):
        coyote.coyote_handler_a("/test", "A", 1.0)
        await coyote._stop_coyote()
        await asyncio.sleep(0.06)
        self.assertEqual(self.writes, [])
        self.device.stop.assert_awaited_once()
        self.device.disconnect.assert_awaited_once()

    async def test_udp_final_zero_reaches_both_channels(self):
        dispatcher = coyote._build_dispatcher()
        transport, _ = await coyote._bind_osc("127.0.0.1", 0, dispatcher)
        try:
            client = SimpleUDPClient("127.0.0.1", transport.get_extra_info("sockname")[1])
            for address in (self.config.coyote_addr_a, self.config.coyote_addr_b):
                client.send_message(address, 1.0)
            await asyncio.sleep(0.06)
            self.assertEqual((self.device.pow_a, self.device.pow_b), (50, 50))
            for address in (self.config.coyote_addr_a, self.config.coyote_addr_b):
                client.send_message(address, 0.0)
            await asyncio.sleep(0.06)
            self.assertEqual((self.device.pow_a, self.device.pow_b), (0, 0))
            self.assertEqual(self.writes[-2:], [(0, -1), (-1, 0)])
        finally:
            client.close()
            transport.close()


class RecordingDevice:
    def __init__(self):
        self.writes = []

    async def write_gatt_char(self, characteristic, message):
        self.writes.append((characteristic, message, time.monotonic()))

    async def read_gatt_char(self, characteristic):
        return bytes(3)


class TestPowerAndWaveformOutput(unittest.IsolatedAsyncioTestCase):
    async def test_raising_zero_limits_does_not_create_power(self):
        config = Settings(coyote_max_power_a=0, coyote_max_power_b=0)
        device = dg_interface.CoyoteInterface(device_uid="")
        device.is_connected = True
        device.device = RecordingDevice()
        device._pwm_ab2 = SimpleNamespace(uuid="power")
        with patch.object(coyote, "ci", device), patch.object(coyote, "settings", config), patch.object(Settings, "dump", return_value=True):
            response = await coyote.update_max_power(coyote.UpdatePowerRequest(pow_a=50, pow_b=80))
        self.assertEqual((device.pow_a, device.pow_b), (0, 0))
        self.assertEqual(device.device.writes, [])
        self.assertEqual((response["max_power_a"], response["max_power_b"]), (50, 80))

    async def test_waveform_states_are_sent_in_order_without_skips(self):
        device = dg_interface.CoyoteInterface(device_uid="")
        device.is_connected = True
        device.device = RecordingDevice()
        device._pwm_a34, device._pwm_b34 = "a", "b"
        states = device.patterns["vibrator_2"]
        await device.signal(0, "vibrator_2", 350, "a")
        writes = device.device.writes
        self.assertGreaterEqual(len(writes), 3)
        self.assertEqual([message for _, message, _ in writes], [dg_encoding.encode_pattern(*state) for state in states[:len(writes)]])
        for previous, current in zip(writes, writes[1:]):
            self.assertGreaterEqual(current[2] - previous[2], 0.09)


if __name__ == "__main__":
    unittest.main()
