"""Run the dashboard on isolated loopback addresses with different server identities."""
import http.client
import json
import os
from pathlib import Path
import subprocess
import time
import unittest

ROOT = Path(__file__).resolve().parents[1]


def request(ip, host):
    conn = http.client.HTTPConnection(ip, 8585, timeout=2)
    try:
        conn.request("GET", "/api/status", headers={"Host": host + ":8585"})
        res = conn.getresponse()
        return res.status, res.read()
    finally:
        conn.close()


class ServerIdentity(unittest.TestCase):
    def check_server(self, ip, host, label):
        env = dict(os.environ, THREADDOCK_TEST="loopback", LAN_IP=ip, BACKBONE_IF="eno1", SERVER_HOSTNAME=host, SERVER_NAME=label)
        process = subprocess.Popen(["node", "web/server.mjs"], cwd=ROOT, env=env)
        try:
            for _ in range(80):
                self.assertIsNone(process.poll(), "Dashboard exited before responding")
                try:
                    status, payload = request(ip, ip)
                    if status == 200:
                        break
                except ConnectionError:
                    pass
                time.sleep(0.1)
            else:
                self.fail("No dashboard status")
            result = json.loads(payload)
            self.assertEqual(result["ip"], ip)
            self.assertEqual(result["nic"], "eno1")
            self.assertEqual(result["serverName"], label or host)
            for alias in (host.lower(), host.upper() + ".local"):
                self.assertEqual(request(ip, alias)[0], 200)
            self.assertEqual(request(ip, "other.invalid")[0], 403)
        finally:
            process.terminate()
            process.wait(timeout=5)

    def test_auto_name(self):
        self.check_server("127.0.0.2", "Tower", "")

    def test_named_server(self):
        self.check_server("127.0.0.3", "NAS-02", "Kitchen & Studio")


if __name__ == "__main__":
    unittest.main()
