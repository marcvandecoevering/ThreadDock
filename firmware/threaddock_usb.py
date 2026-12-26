"""Local setup for the public XIAO ESP32-C6 ThreadDock USB extender only."""
import argparse
import hashlib
import ipaddress
import json
import re
import sys
import time
import ssl
from http.client import HTTPSConnection
from getpass import getpass

import serial
from serial.tools.list_ports import comports

IMAGE = "87febbd1b5fbd9ab956c87fa703314cc37485b6ac5b92d16948b39c6066f1e6d"
SIZE = 787952
NVS = (0x390000, 0x70000)
ROLES = {"READY", "BUSY", "CONFIGURED", "CHILD", "ROUTER", "LEADER", "DETACHED"}


class Stop(Exception):
    pass


def require(ok, message):
    if not ok:
        raise Stop(message)


def device(port):
    devices = [p for p in comports() if (p.vid, p.pid) == (0x303a, 0x1001)]
    if port:
        devices = [p for p in devices if p.device == port]
    require(len(devices) == 1, "Connect only the extender using a data cable, or specify --port.")
    return devices[0]


def session(port):
    link = serial.Serial(None, 115200, timeout=0.15, write_timeout=3)
    link.dtr = link.rts = False
    link.port = port
    link.open()
    time.sleep(0.35)
    return link


def exchange(link, message):
    link.reset_input_buffer()
    link.write(message + b"\n")
    link.flush()
    until = time.monotonic() + 5
    buf = b""
    while time.monotonic() < until:
        buf = buf[-2048:] + link.read(512)
        match = re.search(rb"TD:([A-Z]+)(?:\x1b\[[0-9;]*m)*\r?\n", buf)
        if match:
            return match.group(1).decode("ascii")
    raise Stop("No USB reply. Check the firmware, cable and port. Close other serial tools.")


def status(link):
    state = exchange(link, b"TD?")
    require(state in ROLES, "Unexpected response. No changes made.")
    return state


def read_lan(host):
    ticket = getpass("One-time USB code from ThreadDock > ").strip()
    require(re.fullmatch(r"[a-fA-F0-9]{64}\.[a-zA-Z0-9_-]{43}", ticket), "Invalid USB code.")
    fingerprint, token = ticket.split(".")
    # Pin this specific self-signed certificate before sending the one-time token.
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    client = HTTPSConnection(host, 8585, timeout=8, context=context)
    client.auto_open = False
    try:
        client.connect()
        cert = client.sock.getpeercert(binary_form=True)
        require(hashlib.sha256(cert).hexdigest() == fingerprint.lower(), "Wrong ThreadDock certificate.")
        client.request("POST", "/api/usb", body=b"", headers={"Authorization":"Bearer " + token})
        reply = client.getresponse()
        require(reply.status == 200, "Request a fresh USB code in ThreadDock.")
        return json.loads(reply.read(16384))
    finally:
        client.close()


def active(host):
    response = read_lan(host)
    node = response.get("thread") or {}
    require(node.get("state") in ("router", "leader"), "Thread network not ready.")
    raw = response["dataset"].encode("ascii")
    require(re.fullmatch(rb"[0-9a-fA-F]{20,508}", raw) and len(raw) % 2 == 0, "Invalid dataset.")
    data, fields = bytes.fromhex(raw.decode("ascii")), {}
    while data:
        require(len(data) >= 2, "Incomplete dataset.")
        tag, n = data[:2]
        require(n > 0 and n + 2 <= len(data) and tag not in fields, "Invalid dataset fields.")
        fields[tag], data = data[2:2+n], data[2+n:]
    for tag, size in [(0, 3), (1, 2), (2, 8), (5, 16), (7, 8), (14, 8)]:
        require(len(fields.get(tag, b"")) == size, "Incomplete network credentials.")
    name = fields.get(3, b"").decode("utf8")
    channel = int.from_bytes(fields[0], "big")
    require(name and name.isprintable() and name == node.get("name") and
            str(channel) == str(node.get("channel")), "Network changed. Retry.")
    return name, channel, raw


def join(board, server):
    addr = ipaddress.IPv4Address(server or input("ThreadDock server IPv4 address (no port) > ").strip())
    require(addr.is_private and not addr.is_loopback and not addr.is_link_local
            and not addr.is_unspecified and not addr.is_reserved, "Use the trusted private LAN address.")
    with session(board.device) as link:
        require(status(link) == "READY", "This board is not empty. Check status and the map first.")
        name, channel, dataset = active(str(addr))
        started = time.monotonic()
        print(f"Join {name} on channel {channel} using {board.device}. Only proceed on a trusted LAN.")
        require(input("Type JOIN to save this network > ").strip() == "JOIN", "Cancelled.")
        require(time.monotonic() - started < 120, "Confirmation timed out. Use a new code.")
        require(status(link) == "READY", "Board state changed. No write sent.")
        require(exchange(link, b"TD=" + dataset) == "SAVED", "Save unconfirmed. Check status before retrying.")
    print("Network saved. Power-cycle near the border router and check Thread Network after a few minutes.")


def clear_settings(esp, api):
    # This offset is valid only for the exact public image. Never erase the USB radio.
    require(esp.CHIP_NAME == "ESP32-C6", "Wrong chip.")
    firmware = api.read_flash(esp, 0, SIZE, no_progress=True)
    require(hashlib.sha256(firmware).hexdigest() == IMAGE, "Unrecognized image. Refusing to erase.")
    api.erase_region(esp, *NVS)
    require(api.read_flash(esp, *NVS, no_progress=True) == b"\xff" * NVS[1],
            "Erase could not be verified. Check the board.")


def remove(board):
    import esptool
    with session(board.device) as link:
        state = status(link)
    require(state in {"CONFIGURED", "LEADER", "ROUTER", "CHILD", "DETACHED"},
            "No saved configuration confirmed. No changes made.")
    print(f"Selected {board.device}, state {state}. Disconnect every other ESP board from this computer.")
    print("This permanently clears ALL stored settings on this USB extender, including its network keys.")
    print("Other routers and the server are unaffected. Children may lose connectivity temporarily.")
    phrase = "REMOVE " + board.device
    require(input("Type " + phrase + " to confirm > ").strip() == phrase, "Cancelled.")
    require(board.serial_number and device(board.device).serial_number == board.serial_number,
            "USB device changed. Refusing to erase.")
    with esptool.detect_chip(port=board.device) as chip:
        require(chip.CHIP_NAME == "ESP32-C6", "Wrong chip.")
        esp = esptool.run_stub(chip)
        try:
            esptool.attach_flash(esp)
            clear_settings(esp, esptool)
        finally:
            esptool.reset_chip(esp)
    print("Settings erased. Power-cycle and check for READY before joining again.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["status", "join", "remove"])
    parser.add_argument("--port", help="Local USB port when more than one ESP is connected")
    parser.add_argument("--server", help="ThreadDock private LAN IPv4 address")
    args = parser.parse_args()
    board = device(args.port)
    if args.action == "status":
        with session(board.device) as link:
            state = status(link)
        print(board.device, state)
        if state == "READY":
            print("Run join while the board is connected by USB.")
        else:
            print("Compare with ThreadDock's map. Two leaders can mean separate partitions.")
    elif args.action == "join":
        join(board, args.server)
    else:
        remove(board)


if __name__ == "__main__":
    try:
        main()
    except serial.SerialException:
        sys.exit("USB port unavailable. Close the flasher and other serial tools, then reconnect.")
    except (Stop, KeyboardInterrupt, EOFError) as exc:
        sys.exit(str(exc) or "Cancelled.")
    except Exception as exc:
        # Never include raw serial messages, dataset bytes or a network response.
        sys.exit(f"Operation stopped ({type(exc).__name__}). Check USB access, server address and status.")
