"""Sampled host CPU, RAM, Disk, and Network I/O metrics via psutil."""

from __future__ import annotations

import os
import platform
import time
from datetime import datetime, timezone

import psutil

_last_net = psutil.net_io_counters()
_last_net_ts = time.monotonic()


def sample_system_metrics() -> dict:
    """Return a real-time snapshot of host CPU, RAM, Disk, and Network throughput."""
    global _last_net, _last_net_ts

    cpu_percent = psutil.cpu_percent(interval=None)
    per_core = psutil.cpu_percent(interval=None, percpu=True)
    vm = psutil.virtual_memory()

    root_drive = os.path.splitdrive(os.getcwd())[0] + "\\" if platform.system() == "Windows" else "/"
    disk = psutil.disk_usage(root_drive)

    now_mono = time.monotonic()
    net = psutil.net_io_counters()
    elapsed = max(now_mono - _last_net_ts, 0.1)
    rx_bytes_per_sec = max(0, int((net.bytes_recv - _last_net.bytes_recv) / elapsed))
    tx_bytes_per_sec = max(0, int((net.bytes_sent - _last_net.bytes_sent) / elapsed))
    _last_net = net
    _last_net_ts = now_mono

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cpu": {
            "percent": round(cpu_percent, 1),
            "per_core": [round(c, 1) for c in per_core],
        },
        "memory": {
            "total_bytes": vm.total,
            "used_bytes": vm.used,
            "available_bytes": vm.available,
            "percent": round(vm.percent, 1),
        },
        "disk": {
            "mount": root_drive,
            "total_bytes": disk.total,
            "used_bytes": disk.used,
            "free_bytes": disk.free,
            "percent": round(disk.percent, 1),
        },
        "network": {
            "rx_bytes_per_sec": rx_bytes_per_sec,
            "tx_bytes_per_sec": tx_bytes_per_sec,
            "total_rx_bytes": net.bytes_recv,
            "total_tx_bytes": net.bytes_sent,
        },
    }

