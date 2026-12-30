#!/usr/bin/env python3
"""UM361X bridge: lets the projection studio run the NEC UM361X over your network.

    python um361x_bridge.py --projector 192.168.0.10     the projector's address (remembered)
    python um361x_bridge.py --simulate                   practice, no projector needed

Optional. The studio works without it. Python 3.8 or newer, nothing to install.

It listens on this computer only (127.0.0.1:8742), answers only the studio opened as a file or from its
own website, asks each page for the pairing code it prints,
and sends NEC's published control commands to the projector's TCP port 7142.
To power on over the network, the projector's Standby Mode must be set to Network Standby.
"""
import argparse
import asyncio
import base64
import hashlib
import hmac
import json
import os
import secrets
import struct
import sys
import time
from pathlib import Path

# The studio's own website. A browser names only the site, so this covers every page on it, never one page.
SITES = {"https://claws02.github.io"}
SETTINGS = Path(__file__).resolve().with_name("um361x_bridge.json")

# ---------------------------------------------------------------- NEC protocol


def frame(*body):
    """A command with its checksum: the low byte of the sum of everything before it."""
    return bytes(body) + bytes([sum(body) & 0xFF])


POWER_ON, POWER_OFF = frame(2, 0, 0, 0, 0), frame(2, 1, 0, 0, 0)
PICTURE_MUTE = {True: frame(2, 0x10, 0, 0, 0), False: frame(2, 0x11, 0, 0, 0)}
SOUND_MUTE = {True: frame(2, 0x12, 0, 0, 0), False: frame(2, 0x13, 0, 0, 0)}
INPUT = {"hdmi1": frame(2, 3, 0, 0, 2, 1, 0x1A), "hdmi2": frame(2, 3, 0, 0, 2, 1, 0x1B)}
ECO_VALUES = {"off": 0, "auto": 1, "normal": 2, "eco": 3}
ECO_NAMES = {v: k for k, v in ECO_VALUES.items()}
ECO_READ = frame(3, 0xB0, 0, 0, 1, 7)
LAMP_SECONDS, LAMP_LIFE = frame(3, 0x96, 0, 0, 2, 0, 1), frame(3, 0x96, 0, 0, 2, 0, 4)
RUNNING, INPUT_READ, MUTE_READ, MODEL = (frame(0, 0x85, 0, 0, 1, n) for n in (1, 2, 3, 4))


def eco_set(name):
    return frame(3, 0xB1, 0, 0, 2, 7, ECO_VALUES[name])


ERRORS = {
    (0, 0): "The projector does not know that command.",
    (0, 1): "The projector does not support that command.",
    (1, 0): "The projector refused that value.",
    (1, 1): "That input is not available.",
    (2, 3): "That cannot be set right now.",
    (2, 0x0D): "The projector is off.",
    (2, 0x0E): "The projector could not do that.",
}
POWER = {0: ("standby", "Sleep"), 4: ("on", "On"), 5: ("cooling", "Cooling down"), 6: ("standby", "Standby, with an error light"),
         0x0F: ("standby", "Standby, power saving"), 0x10: ("standby", "Network standby")}


class Offline(Exception):
    """The projector did not answer."""


class Refused(Exception):
    """The projector answered with an error."""


class Projector:
    def __init__(self, host, port, timeout=4.0):
        self.host, self.port, self.timeout = host, port, timeout
        self.lock = asyncio.Lock()

    async def send(self, *commands):
        """Send commands in order on one connection. Gives each answer's data, or the Refused it caused."""
        async with self.lock:
            writer = None
            try:
                reader, writer = await asyncio.wait_for(asyncio.open_connection(self.host, self.port), self.timeout)
                return [await asyncio.wait_for(self._one(reader, writer, c), self.timeout) for c in commands]
            except (OSError, EOFError, asyncio.TimeoutError) as e:
                raise Offline(str(e) or "no answer in time") from e
            finally:
                if writer:
                    writer.close()

    @staticmethod
    async def _one(reader, writer, command):
        writer.write(command)
        await writer.drain()
        head = await reader.readexactly(5)
        rest = await reader.readexactly(head[4] + 1)
        if (sum(head) + sum(rest[:-1])) & 0xFF != rest[-1]:
            raise EOFError("the answer was damaged")
        if head[1] != command[1] or head[0] & 0x0F != command[0]:
            raise EOFError("the answer was for another command")
        data = rest[:-1]
        if head[0] >> 4 == 0xA:
            code = tuple(data[:2])
            return Refused(ERRORS.get(code, "The projector refused (code %s)." % " ".join("%02X" % b for b in data[:2])))
        if head[0] >> 4 != 2:
            raise EOFError("the answer was not in NEC's format")
        return data


class Control:
    """What the projector is doing, and the commands the studio may send."""

    def __init__(self, projector, sim=False):
        self.p, self.sim = projector, sim
        self.model, self.lamp, self.lamp_read = "", {}, float("-inf")
        self.chosen = None  # (input name, the raw status it had) for models that report inputs differently
        self.state = {"type": "status", "online": None, "sim": sim}

    async def read(self):
        s = {"type": "status", "online": True, "sim": self.sim}
        try:
            running, model = await self.p.send(RUNNING, MODEL)
            if isinstance(running, Refused):
                raise Offline(str(running))
            if not isinstance(model, Refused):
                self.model = model.split(b"\0")[0].decode("ascii", "replace").strip() or self.model
            code = running[5] if len(running) > 5 else -1
            s["power"], s["label"] = POWER.get(code, ("unknown", "State %02X" % (code & 0xFF)))
            if len(running) > 4 and running[4]:
                s["power"], s["label"] = "busy", "Powering on or off"
            elif len(running) > 3 and running[3]:
                s["power"], s["label"] = "cooling", "Cooling down"
            s["model"] = self.model
            if s["power"] == "on":
                source, mute, eco = await self.p.send(INPUT_READ, MUTE_READ, ECO_READ)
                s["input"] = self._input(source)
                s["mute"] = None if isinstance(mute, Refused) else bool(mute[0])
                s["eco"] = None if isinstance(eco, Refused) else ECO_NAMES.get(eco[1])
            if s["power"] in ("on", "standby") and time.monotonic() - self.lamp_read > 60:
                used, life = await self.p.send(LAMP_SECONDS, LAMP_LIFE)
                if not isinstance(used, Refused):
                    self.lamp["lampHours"] = struct.unpack("<I", used[2:6])[0] // 3600
                if not isinstance(life, Refused):
                    self.lamp["lampLife"] = struct.unpack("<i", life[2:6])[0]
                self.lamp_read = time.monotonic()
            s.update(self.lamp)
        except (Offline, struct.error, IndexError) as e:
            s = {"type": "status", "online": False, "sim": self.sim, "error": str(e)}
        self.state = s
        return s

    def _input(self, data):
        if isinstance(data, Refused) or len(data) < 4:
            return self.chosen[0] if self.chosen else None
        raw = bytes(data[2:4])
        if raw[1] == 0x21 and raw[0] in (1, 2):
            return "hdmi%d" % raw[0]
        if self.chosen:
            if self.chosen[1] is None:
                self.chosen = (self.chosen[0], raw)
            if self.chosen[1] == raw:
                return self.chosen[0]
        return None

    async def do(self, m):
        """Run one request from the studio. Anything not listed here is refused."""
        cmd, on, value = m.get("cmd"), m.get("on"), m.get("value")
        if cmd == "power" and isinstance(on, bool):
            todo = [POWER_ON if on else POWER_OFF]
        elif cmd == "mute" and isinstance(on, bool):
            todo = [PICTURE_MUTE[on], SOUND_MUTE[on]]
        elif cmd == "input" and isinstance(value, str) and value in INPUT:
            todo = [INPUT[value]]
        elif cmd == "eco" and isinstance(value, str) and value in ECO_VALUES:
            todo = [eco_set(value)]
        else:
            raise Refused("The bridge does not know that request.")
        for answer in await self.p.send(*todo):
            if isinstance(answer, Refused):
                raise answer
            if cmd == "input" and answer[:1] == b"\xff":
                raise Refused("The projector could not switch to that input.")
            if cmd == "eco" and answer[-1:] != b"\0":
                raise Refused("The projector could not change the eco mode.")
        if cmd == "input":
            self.chosen = (value, None)


# ---------------------------------------------------------------- WebSocket server (RFC 6455, small text messages only)


class Bridge:
    def __init__(self, control, code, port):
        self.c, self.code, self.port = control, code, port
        self.clients, self.misses = set(), []
        self.wake = None

    async def poll(self):
        """Read the projector while a studio is listening. Quiet otherwise."""
        while True:
            if self.clients:
                try:
                    await self.c.read()
                except Exception as e:  # one strange answer must not end the readings
                    self.c.state = {"type": "status", "online": False, "sim": self.c.sim, "error": str(e)}
                await self.tell(self.c.state)
            try:
                await asyncio.wait_for(self.wake.wait(), 5)
            except asyncio.TimeoutError:
                pass
            self.wake.clear()

    async def tell(self, m, only=None):
        data = json.dumps(m).encode()
        head = bytes([0x81, len(data)]) if len(data) < 126 else b"\x81\x7e" + struct.pack(">H", len(data))
        for w in [only] if only else list(self.clients):
            try:
                w.write(head + data)
                await asyncio.wait_for(w.drain(), 5)
            except (OSError, asyncio.TimeoutError):
                self.clients.discard(w)

    def allowed(self, h):
        """Only pages opened from this computer, or from the one website in SITES. Each still has to give the code."""
        local = {"127.0.0.1", "localhost"}
        origin = h.get("origin", "")
        name = origin.split("://", 1)[-1].rsplit(":", 1)[0] if origin.startswith("http://") else ""
        return h.get("host", "").rsplit(":", 1)[0] in local and (origin in ("null", "file://") or origin in SITES or name in local)

    async def serve(self, reader, writer):
        try:
            raw = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 5)
            lines = raw.decode("latin-1").split("\r\n")
            h = {k.strip().lower(): v.strip() for k, _, v in (x.partition(":") for x in lines[1:]) if v}
            key = h.get("sec-websocket-key", "")
            if not self.allowed(h) or "websocket" not in h.get("upgrade", "").lower() or not key:
                writer.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                await writer.drain()
                return
            accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest())
            writer.write(b"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + b"\r\n\r\n")
            await writer.drain()
            await self.talk(reader, writer)
        except (OSError, EOFError, asyncio.TimeoutError, asyncio.LimitOverrunError):
            pass
        finally:
            self.clients.discard(writer)
            writer.close()

    async def talk(self, reader, writer):
        paired = False
        while True:
            text = await asyncio.wait_for(self.message(reader, writer), None if paired else 20)
            if text is None:
                return
            try:
                m = json.loads(text)
                if not isinstance(m, dict):
                    raise ValueError
            except ValueError:
                continue
            if not paired:
                why = self.check(m)
                if why:
                    await self.tell({"type": "refused", "error": why}, writer)
                    return
                paired = True
                self.clients.add(writer)
                await self.tell({"type": "hello"}, writer)
                self.wake.set()
                continue
            try:
                await self.c.do(m)
                done = {"type": "done", "ok": True}
            except Refused as e:
                done = {"type": "done", "ok": False, "error": str(e)}
            except (Offline, IndexError):
                done = {"type": "done", "ok": False, "error": "The projector is not answering. It ignores commands while it warms up or cools down."}
            print("  %s: %s" % (m.get("cmd"), "done" if done["ok"] else done["error"]), flush=True)
            await self.tell(done, writer)
            self.wake.set()

    def check(self, m):
        now = time.monotonic()
        self.misses = [t for t in self.misses if now - t < 60]
        if len(self.misses) >= 5:
            return "Too many wrong codes. Wait a minute."
        given = m.get("code")
        if m.get("cmd") == "hello" and isinstance(given, str) and hmac.compare_digest(given.encode(), self.code.encode()):
            return None
        self.misses.append(now)
        return "That pairing code is not right. The bridge prints it when it starts."

    async def message(self, reader, writer):
        """The next text message, or None when the page has left."""
        text = b""
        while True:
            a, b = await reader.readexactly(2)
            op, size = a & 0x0F, b & 0x7F
            if size == 126:
                size = struct.unpack(">H", await reader.readexactly(2))[0]
            if not b & 0x80 or size > 4096 or len(text) + size > 4096:
                return None
            mask = await reader.readexactly(4)
            data = bytes(c ^ mask[i & 3] for i, c in enumerate(await reader.readexactly(size)))
            if op == 8:
                writer.write(b"\x88\x00")
                return None
            if op == 9:
                writer.write(bytes([0x8A, min(size, 125)]) + data[:125])
            elif op in (0, 1):
                text += data
                if a & 0x80:
                    return text.decode("utf-8", "replace")
            elif op != 10:
                return None


# ---------------------------------------------------------------- practice projector


class FakeProjector:
    """Answers like a UM361X, warm-up and cool-down included, so the panel can be tried without one."""

    def __init__(self, warm=4.0):
        self.on, self.until, self.warm = False, 0.0, warm
        self.input, self.mute, self.sound, self.eco = 1, 0, 0, 0

    async def serve(self, reader, writer):
        try:
            while True:
                head = await reader.readexactly(5)
                rest = await reader.readexactly(head[4] + 1)
                body = head + rest[:-1]
                out = self.answer(body) if sum(body) & 0xFF == rest[-1] else None
                if out:
                    writer.write(out)
                    await writer.drain()
        except (OSError, EOFError):
            pass
        finally:
            writer.close()

    def answer(self, b):
        kind, cmd, data = b[0], b[1], b[5:]
        busy = time.monotonic() < self.until

        def ok(*d):
            return frame(0x20 | kind, cmd, 1, 0x10, len(d), *d)

        def bad(e1, e2):
            return frame(0xA0 | kind, cmd, 1, 0x10, 2, e1, e2)

        if (kind, cmd) == (0, 0x85):
            if data == b"\x01":
                now = 4 if self.on and not busy else 5 if busy and not self.on else 0x10
                return ok(0, 0, int(self.on), int(busy and not self.on), int(busy), now, *[0] * 10)
            if data == b"\x02":
                return ok(0, 0, self.input, 0x21, *[0] * 12)
            if data == b"\x03":
                return ok(self.mute, self.sound, *[0] * 14)
            if data == b"\x04":
                return ok(*b"UM361X".ljust(32, b"\0"))
        if (kind, cmd) == (3, 0x96):
            return ok(0, data[1], *struct.pack("<i", 1234 * 3600 + 55 if data[1] == 1 else 69))
        if busy:
            return None
        if (kind, cmd) in ((2, 0), (2, 1)):
            self.on, self.until = cmd == 0, time.monotonic() + self.warm
            return ok()
        if (kind, cmd) == (3, 0xB0):
            return ok(7, self.eco)
        if not self.on:
            return bad(2, 0x0D)
        if (kind, cmd) == (2, 3):
            if data[1] not in (0x1A, 0x1B):
                return ok(0xFF)
            self.input = data[1] - 0x19
            return ok(0)
        if kind == 2 and cmd in (0x10, 0x11):
            self.mute = int(cmd == 0x10)
            return ok()
        if kind == 2 and cmd in (0x12, 0x13):
            self.sound = int(cmd == 0x12)
            return ok()
        if (kind, cmd) == (3, 0xB1):
            self.eco = data[1]
            return ok(7, 0)
        return bad(0, 0)


# ---------------------------------------------------------------- start


def settings():
    try:
        s = json.loads(SETTINGS.read_text("utf-8"))
        return s if isinstance(s, dict) else {}
    except (OSError, ValueError):
        return {}


def save(s):
    try:
        SETTINGS.write_text(json.dumps(s, indent=2), "utf-8")
        os.chmod(SETTINGS, 0o600)
    except OSError as e:
        print("Could not save the settings (%s). The pairing code will change next time." % e)


async def run(args, s):
    keep = []
    if args.simulate:
        fake = await asyncio.start_server(FakeProjector().serve, "127.0.0.1", 0)
        keep.append(fake)
        host, port = fake.sockets[0].getsockname()[:2]
    else:
        host, port = args.projector, args.port
    bridge = Bridge(Control(Projector(host, port), args.simulate), s["code"], args.listen)
    bridge.wake = asyncio.Event()
    server = await asyncio.start_server(bridge.serve, "127.0.0.1", args.listen, limit=8192)
    keep.append(server)
    print("\n  UM361X bridge is running%s" % (" in practice mode" if args.simulate else ", projector at %s" % host))
    print("  Pairing code: %s" % s["code"])
    print("  In the studio press NEC control, type the code and press Connect. Ctrl+C stops it.\n", flush=True)
    first = await bridge.c.read()
    print("  Projector: %s" % (first.get("label") if first["online"] else "not answering yet. Check its address and that it is on the same network."), flush=True)
    await bridge.poll()


def main():
    a = argparse.ArgumentParser(description="Lets the projection studio run the NEC UM361X over your network.")
    a.add_argument("--projector", help="the projector's address on your network, such as 192.168.0.10")
    a.add_argument("--port", type=int, default=7142, help="the projector's control port (default 7142)")
    a.add_argument("--listen", type=int, default=8742, help="the port the studio connects to (default 8742)")
    a.add_argument("--simulate", action="store_true", help="practice with a pretend projector")
    a.add_argument("--new-code", action="store_true", help="make a new pairing code")
    args = a.parse_args()
    s = settings()
    if args.new_code or not (isinstance(s.get("code"), str) and len(s["code"]) >= 6):
        s["code"] = "%08d" % secrets.randbelow(10 ** 8)
    if not args.simulate:
        args.projector = args.projector or s.get("projector")
        if not args.projector and sys.stdin.isatty():
            args.projector = input("The projector's address (its network menu shows it): ").strip()
        if not args.projector:
            a.error("give the projector's address with --projector, or use --simulate")
        s["projector"] = args.projector
    save(s)
    try:
        asyncio.run(run(args, s))
    except KeyboardInterrupt:
        print("\n  Stopped.")
    except OSError as e:
        sys.exit("Could not start: %s\nIs another copy of the bridge already running?" % e)


if __name__ == "__main__":
    main()
