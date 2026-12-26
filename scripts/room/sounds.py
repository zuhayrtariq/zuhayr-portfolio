"""Makes the notes and the noises of the room, and puts them one after the other into one file.

python sounds.py FluidR3_GM.sf2 Purring_cat.oga Meow_of_a_pleading_cat.oga folder

The electric piano, the piano, the guitar, the sitar, the marimba, the dulcimer, the bass, the strings, the flute, the
accordion that stands in for a harmonium and the drums of the kit are single notes from Fluid (R3), which Frank Wen
released under the MIT licence. The purr and the meow are recordings from Wikimedia Commons that their makers gave to
the public domain. Everything else is worked out here. src/lib/room/music.ts plays the notes, and
src/lib/room/sound.ts the noises."""

import json
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

RATE = 32000
#: Silence between two sounds, so that none of them runs into the next when the file is packed.
GAP = 0.06
rng = np.random.default_rng(7)


def seconds(n):
    return np.arange(int(n * RATE)) / RATE


def band(x, low=None, high=None, order=2):
    """Keeps what lies between two frequencies."""
    if low and high:
        return sosfilt(butter(order, [low, high], "band", fs=RATE, output="sos"), x)
    return sosfilt(butter(order, low or high, "high" if low else "low", fs=RATE, output="sos"), x)


def noise(n):
    return rng.standard_normal(int(n * RATE))


def fade(x, start=0.001, end=0.02):
    x = np.array(x, float)
    a, b = max(1, int(start * RATE)), max(1, int(end * RATE))
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


def level(x, peak):
    return x / max(1e-9, np.abs(x).max()) * peak


# ------------------------------------------------------------------------------------------ notes from the SoundFont


class Fluid:
    """Just as much of a SoundFont as is needed for single notes."""

    def __init__(self, path):
        self.data = np.memmap(path, dtype=np.uint8, mode="r")
        self.parts = {}
        at, end = 12, 8 + self.whole(4)
        while at < end:
            size = self.whole(at + 4)
            if bytes(self.data[at : at + 4]) == b"LIST":
                i = at + 12
                while i < at + 8 + size:
                    n = self.whole(i + 4)
                    self.parts[bytes(self.data[i : i + 4]).decode()] = (i + 8, n)
                    i += 8 + n + (n & 1)
            at += 8 + size + (size & 1)
        at, n = self.parts["shdr"]
        raw = bytes(self.data[at : at + n])
        self.notes = {}
        for i in range(0, n - 46, 46):
            name, start, stop, a, b, rate, *_ = struct.unpack("<20sIIIIIBbHH", raw[i : i + 46])
            self.notes[name.split(b"\0")[0].decode("latin1")] = (start, stop, a - start, b - start, rate)

    def whole(self, at):
        return struct.unpack("<I", bytes(self.data[at : at + 4]))[0]

    def note(self, name):
        """A note at the rate of our file, and where its steady part repeats, in seconds."""
        start, stop, a, b, rate = self.notes[name]
        at, _ = self.parts["smpl"]
        wave = np.frombuffer(bytes(self.data[at + start * 2 : at + stop * 2]), "<i2").astype(float) / 32768
        by = np.gcd(rate, RATE)
        return resample_poly(wave, RATE // by, rate // by), a / rate, b / rate


def pitch_of(x, low=30, high=1400):
    """The frequency of a steady note, from how it repeats."""
    x = x[int(0.12 * RATE) : int(0.62 * RATE)]
    x = x - x.mean()
    n = 1 << int(np.ceil(np.log2(len(x) * 2)))
    power = np.abs(np.fft.rfft(x, n)) ** 2
    same = np.fft.irfft(power)[: len(x)]
    same /= np.arange(len(x), 0, -1)
    first, last = int(RATE / high), min(len(x) - 2, int(RATE / low))
    window = same[first:last]
    top = window.max()
    # The first repeat that is nearly as good as the best one, so that a lower octave is not taken by mistake.
    i = next(k for k in range(1, len(window) - 1) if window[k] > 0.93 * top and window[k] >= window[k - 1] and window[k] >= window[k + 1]) + first
    a, b, c = same[i - 1 : i + 2]
    return RATE / (i + 0.5 * (a - c) / (a - 2 * b + c))


def plucked(x, repeat, long, half):
    """A note that dies away. After its recording ends it goes on with its last waves, more and more quietly."""
    a, b = (int(s * RATE) for s in repeat)
    n = int(long * RATE)
    if len(x) < n and b > a + 8:
        times = int(np.ceil((n - b) / (b - a))) + 1
        x = np.concatenate([x[:b], np.tile(x[a:b], times)])
    x = x[:n]
    t = np.arange(len(x)) / RATE
    return fade(x * 0.5 ** (np.maximum(0, t - 0.25) / half), 0.0005, 0.25)


def held(x, repeat, long=None):
    """A note that can be held: its steady part goes over into itself without a seam."""
    a, b = (int(s * RATE) for s in repeat)
    over = min(int(0.05 * RATE), a - 1, (b - a) // 3)
    x = x[: b].copy()
    w = np.linspace(0, 1, over)
    x[b - over : b] = x[b - over : b] * np.cos(w * np.pi / 2) ** 2 + x[a - over : a] * np.sin(w * np.pi / 2) ** 2
    return x, a / RATE, b / RATE


# ------------------------------------------------------------------------------------------ strings and drums made here


def tanpura(pitch, long=5.2):
    """A long string over a flat bridge, whose overtones shine one after the other."""
    t = seconds(long)
    out = np.zeros_like(t)
    peak = 1.4 + 2.5 * np.exp(-t / 1.9) + 0.35 * np.exp(-((t - 0.5) ** 2) / 0.3)
    for n in range(1, 46):
        f = pitch * n * (1 + 0.000012 * n * n)
        if f > 6500:
            break
        shine = 0.16 + np.exp(-((np.log2(n) - peak) ** 2) / 0.62)
        fall = np.exp(-t / (3.4 / (1 + 0.035 * n)))
        for cents, share in ((-0.7, 0.55), (0.8, 0.45)):
            out += share * shine * fall / n**0.62 * np.sin(2 * np.pi * f * 2 ** (cents / 1200) * t + rng.uniform(0, 6.28))
    pick = band(noise(0.03), 700, 3500) * np.exp(-seconds(0.03) / 0.006)
    out[: len(pick)] += pick * 0.6
    return fade(out, 0.006, 0.6)


def drum(parts, long, hit=0.0, colour=(1500, 5200), bend=None):
    """A drumhead: each part is (frequency, strength, how long it rings)."""
    t = seconds(long)
    turn = np.cumsum(np.ones_like(t) if bend is None else bend(t)) / RATE
    out = sum(a * np.sin(2 * np.pi * f * turn) * np.exp(-t / fall) for f, a, fall in parts)
    if hit:
        n = int(0.012 * RATE)
        out[:n] += hit * band(noise(0.012), *colour)[:n] * np.exp(-seconds(0.012)[:n] / 0.0028)
    return fade(out, 0.0004, 0.04)


SA = 146.832


def tabla():
    return {
        "na": drum([(SA, 0.16, 0.16), (2 * SA, 1, 0.3), (3 * SA, 0.72, 0.24), (4 * SA, 0.3, 0.16), (5 * SA, 0.16, 0.1), (6.1 * SA, 0.07, 0.06)], 0.75, 0.75),
        "tin": drum([(SA, 0.5, 0.42), (2 * SA, 0.85, 0.4), (3 * SA, 0.2, 0.2), (4 * SA, 0.08, 0.12)], 0.95, 0.28, (900, 3600)),
        "tu": drum([(SA, 1, 0.34), (2 * SA, 0.24, 0.2), (3.02 * SA, 0.06, 0.1)], 0.8, 0.2, (700, 2600), lambda t: 1 + 0.05 * np.exp(-t / 0.05)),
        "te": drum([(2.4 * SA, 0.55, 0.026), (3.7 * SA, 0.4, 0.02), (1.3 * SA, 0.4, 0.03)], 0.16, 0.8, (900, 4200)),
        "ge": drum([(1, 1, 0.34), (2, 0.2, 0.16), (3.1, 0.07, 0.08)], 0.95, 0.12, (300, 1500), lambda t: 74 + 26 * np.exp(-(((t - 0.13) / 0.085) ** 2)) + 22 * np.exp(-t / 0.018)),
        "ke": drum([(118, 0.5, 0.03), (240, 0.4, 0.022)], 0.14, 0.7, (350, 1800)),
        "kick": drum([(1, 1, 0.16)], 0.42, 0.06, (600, 2400), lambda t: 47 + 60 * np.exp(-t / 0.026)),
        "brush": fade(band(noise(0.26), 1800, 7800) * (np.exp(-seconds(0.26) / 0.055) + 0.25 * np.exp(-(((seconds(0.26) - 0.05) / 0.05) ** 2))), 0.006, 0.05),
        "shaker": fade(band(noise(0.13), 5200, 11500) * np.exp(-(((seconds(0.13) - 0.03) / 0.022) ** 2)), 0.004, 0.02),
    }


def crackle(long=4.0):
    """The surface of a record. It goes over into itself, so that it can run for ever."""
    n = int(long * RATE)
    x = np.zeros(n)
    for _ in range(int(long * 9)):
        at, much = rng.integers(0, n), rng.pareto(2.4) * 0.05 + 0.03
        grain = band(noise(0.004), 1200, 7000) * np.exp(-seconds(0.004) / 0.0007) * min(much, 0.5)
        x[(at + np.arange(len(grain))) % n] += grain
    hiss = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) * np.interp(np.fft.rfftfreq(n, 1 / RATE), [0, 60, 400, 3000, 9000, 16000], [0, 0.6, 0.35, 0.2, 0.12, 0]), n)
    return x + hiss * 0.02


# ------------------------------------------------------------------------------------------ noises


def put(into, x, at, much=1.0):
    a = int(at * RATE)
    n = min(len(x), len(into) - a)
    into[a : a + n] += x[:n] * much
    return into


def thud(low, long, much=1.0):
    t = seconds(long * 5)
    return much * (np.sin(2 * np.pi * np.cumsum(low * (1 + 0.5 * np.exp(-t / 0.012))) / RATE) * np.exp(-t / long) + 0.35 * band(noise(long * 5), 60, low * 5) * np.exp(-t / (long * 0.7)))


def click(low, high, long=0.004, much=1.0):
    t = seconds(long * 8)
    return much * band(noise(long * 8), low, high) * np.exp(-t / long)


def rub(low, high, long, shape):
    """A rustle: noise that gets louder and softer, and changes its colour on the way."""
    t = seconds(long)
    x = noise(long)
    steps = 24
    out = np.zeros_like(t)
    for i in range(steps):
        s = (i + 0.5) / steps
        w = np.clip(1 - np.abs(t / long * steps - i - 0.5), 0, 1)
        f = np.exp(np.log(low) + (np.log(high) - np.log(low)) * s)
        out += band(x, f * 0.6, min(f * 1.9, RATE * 0.47)) * w
    return out * shape(t / long)


def noises():
    out = {}
    for i, (low, soft) in enumerate([(92, 0.2), (84, 0.26), (99, 0.16)]):
        x = np.zeros(int(0.2 * RATE))
        put(x, thud(low, 0.022), 0)
        put(x, click(500, 2600, 0.012, 0.35), 0.002)
        out[f"step{i}"] = put(x, rub(1600, 3400, 0.09, lambda s: np.sin(np.pi * s) ** 2) * soft, 0.03)
    for i, (f, body) in enumerate([(3400, 310), (2900, 285), (3900, 340), (3100, 300)]):
        x = np.zeros(int(0.12 * RATE))
        put(x, click(f * 0.7, f * 1.6, 0.0016, 0.8), 0)
        put(x, thud(body, 0.007, 0.5), 0.003)
        out[f"keys{i}"] = put(x, click(f * 0.9, f * 1.9, 0.0012, 0.35), 0.062)
    x = np.zeros(int(1.1 * RATE))
    put(x, click(900, 3800, 0.004, 0.9), 0.02)
    put(x, thud(210, 0.014, 0.5), 0.024)
    put(x, click(1300, 4200, 0.003, 0.5), 0.1)
    out["door"] = put(x, rub(180, 620, 0.9, lambda s: np.sin(np.pi * s**0.6) ** 2) * 0.35, 0.12)
    x = np.zeros(int(0.5 * RATE))
    put(x, thud(76, 0.055), 0)
    put(x, click(300, 1600, 0.012, 0.5), 0.004)
    out["clasp"] = put(x, click(1500, 4600, 0.003, 0.6), 0.05)
    x = np.zeros(int(0.16 * RATE))
    put(x, click(1800, 6000, 0.0018, 0.9), 0)
    put(x, thud(520, 0.005, 0.4), 0.001)
    out["switch"] = put(x, click(2400, 7000, 0.0014, 0.5), 0.045)
    x = np.zeros(int(0.42 * RATE))
    put(x, rub(420, 1500, 0.26, lambda s: np.sin(np.pi * s) ** 1.5) * 0.9, 0)
    out["book"] = put(x, thud(128, 0.026, 0.9), 0.2)
    flutter = 1 + 0.55 * np.interp(seconds(0.5), np.linspace(0, 0.5, 26), rng.uniform(-1, 1, 26))
    out["page"] = rub(1300, 5200, 0.5, lambda s: np.sin(np.pi * np.clip(s * 1.06, 0, 1) ** 1.4) ** 2.2) * flutter[: int(0.5 * RATE)]
    x = np.zeros(int(1.9 * RATE))
    for i in range(6):
        put(x, rub(900, 4200, 0.3, lambda s: np.sin(np.pi * s**0.7) ** 2) * rng.uniform(0.5, 1), 0.02 + i * 0.27)
        put(x, click(1500, 7000, 0.005, rng.uniform(0.4, 0.9)), 0.12 + i * 0.27)
    out["paper"] = x
    x = np.zeros(int(0.5 * RATE))
    put(x, rub(700, 3600, 0.16, lambda s: s**1.5 * (1 - s) ** 0.4 * 2) * 0.7, 0)
    out["pop"] = put(x, drum([(587.33, 1, 0.05), (1174.7, 0.35, 0.03), (1762, 0.12, 0.02)], 0.3, 0.5, (1500, 6000)) * 0.8, 0.13)
    x = np.zeros(int(0.22 * RATE))
    put(x, drum([(880, 0.6, 0.016), (1730, 0.45, 0.012), (2960, 0.2, 0.008)], 0.12, 0.6, (1500, 6500)), 0)
    out["laptop"] = put(x, thud(170, 0.013, 0.6), 0.002)
    x = np.zeros(int(0.09 * RATE))
    put(x, click(1600, 4800, 0.0014, 0.7), 0)
    out["tap"] = put(x, thud(240, 0.006, 0.6), 0.001)
    t = seconds(1.5)
    line = (np.sin(2 * np.pi * 23 * t) > -0.35).astype(float)
    line = sosfiltfilt(butter(1, 220, fs=RATE, output="sos"), line)
    motor = sum(np.sin(2 * np.pi * f * t + p) * a for f, p, a in [(184, 0, 0.5), (368, 1, 0.34), (552, 2, 0.22), (1104, 0.4, 0.1)])
    out["print"] = fade((band(noise(1.5), 1400, 5200) * 0.5 + motor * 0.5) * line, 0.02, 0.08)
    out["hop"] = rub(260, 1500, 0.42, lambda s: np.sin(np.pi * s**0.8) ** 2)
    x = np.zeros(int(0.5 * RATE))
    put(x, rub(900, 260, 0.4, lambda s: np.exp(-s * 4.5) * np.clip(s * 14, 0, 1)), 0)
    out["sit"] = put(x, thud(68, 0.04, 0.8), 0.01)
    t = seconds(1.15)
    grit = np.zeros_like(t)
    for at in np.arange(0.05, 1.05, 0.021):
        put(grit, click(700, 2800, 0.0022, rng.uniform(0.1, 0.5)), at + rng.uniform(0, 0.014))
    out["roll"] = fade((band(noise(1.15), 70, 420) * 1.3 + grit) * np.sin(np.pi * t / 1.15) ** 0.8, 0.03, 0.2)
    x = np.zeros(int(0.9 * RATE))
    put(x, thud(58, 0.05), 0)
    put(x, thud(88, 0.03, 0.4), 0.09)
    for at in rng.uniform(0.02, 0.85, 26):
        put(x, click(1400, 7000, 0.0008, rng.uniform(0.15, 0.7)), at)
    out["needle"] = put(x, band(noise(0.85), 300, 5000) * np.exp(-seconds(0.85) / 0.4) * 0.05, 0.02)
    x = rub(620, 340, 1.5, lambda s: (1 - s) ** 1.6 * np.clip(s * 20, 0, 1)) * 0.8
    at = 0.0
    while at < 1.4:
        put(x, click(2000, 5200, 0.0012, 0.5 * (1 - at / 1.5)), at)
        at += 0.045 + 0.11 * at
    out["spin"] = x
    # Outside the window: a bird by day, and a cricket by night.
    x = np.zeros(int(0.9 * RATE))
    for at, f, up in [(0, 3300, 700), (0.15, 3900, -500), (0.3, 3500, 900), (0.52, 4100, -700)]:
        t = seconds(0.11)
        put(x, np.sin(2 * np.pi * np.cumsum(f + up * t / 0.11 + 160 * np.sin(2 * np.pi * 42 * t)) / RATE) * np.sin(np.pi * t / 0.11) ** 1.5, at, 0.8)
    out["bird"] = x
    x = np.zeros(int(0.5 * RATE))
    for i in range(3):
        t = seconds(0.09)
        put(x, np.sin(2 * np.pi * 4350 * t) * (0.5 - 0.5 * np.cos(2 * np.pi * 66 * t)) * np.sin(np.pi * t / 0.09), 0.02 + i * 0.13)
    out["cricket"] = x
    # Soft paws after a jump, the front ones first.
    x = np.zeros(int(0.32 * RATE))
    for at, low, much in [(0, 118, 0.7), (0.012, 131, 0.5), (0.085, 104, 1.0), (0.094, 96, 0.8)]:
        put(x, thud(low, 0.016, much), at)
    out["land"] = put(x, rub(420, 1300, 0.2, lambda s: np.sin(np.pi * s**0.6) ** 2) * 0.22, 0.01)
    # Muezza's food: shaken in its tin, poured into the bowl, and eaten.
    x = np.zeros(int(0.62 * RATE))
    for beat in (0.02, 0.2, 0.38):
        for _ in range(16):
            put(x, click(900, 4800, 0.0022, rng.uniform(0.2, 0.8)), beat + rng.gamma(2.2, 0.012))
        put(x, drum([(610, 0.5, 0.02), (1340, 0.3, 0.014), (2210, 0.16, 0.01)], 0.1), beat + 0.02, 0.5)
    out["rattle"] = x
    x = np.zeros(int(1.5 * RATE))
    for at in np.sort(rng.beta(1.3, 1.8, 62)) * 1.3:
        ring = rng.uniform(0.9, 1.15)
        put(x, drum([(1900 * ring, 0.4, 0.016), (3350 * ring, 0.5, 0.012), (5200 * ring, 0.25, 0.007)], 0.07, 0.5, (1400, 6500)), at, rng.uniform(0.25, 1) * (1 - 0.45 * at / 1.3))
    out["pour"] = x
    for i in range(3):
        x = np.zeros(int(0.24 * RATE))
        for at in np.sort(rng.uniform(0, 0.12, 5)):
            put(x, click(700, 3600, rng.uniform(0.004, 0.009), rng.uniform(0.4, 1)), at)
        out[f"crunch{i}"] = put(x, rub(500, 1500, 0.14, lambda s: np.sin(np.pi * s) ** 2) * 0.35, 0.03)
    # A padel ball on a stone floor, and a camera.
    x = np.zeros(int(0.26 * RATE))
    put(x, drum([(1, 1, 0.03), (2.7, 0.34, 0.014), (5.1, 0.16, 0.007)], 0.2, 0.5, (900, 3800), lambda t: 176 + 60 * np.exp(-t / 0.008)), 0)
    out["bounce"] = x
    x = np.zeros(int(0.3 * RATE))
    put(x, click(1500, 5200, 0.0032, 0.9), 0)
    put(x, thud(230, 0.008, 0.5), 0.001)
    put(x, rub(2400, 5200, 0.09, lambda s: np.sin(np.pi * s) ** 2) * 0.3, 0.02)
    out["shutter"] = put(x, click(1200, 4400, 0.0042, 1.0), 0.105)
    return out


# ------------------------------------------------------------------------------------------ Muezza


def recording(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def loudness(x, long):
    """How loud it is around each moment."""
    n = int(long * RATE) | 1
    return np.sqrt(np.convolve(x**2, np.hanning(n) / np.hanning(n).sum(), "same") + 1e-9)


def purr(path, long=5.2, over=0.45):
    """A few breaths of purring that go over into themselves, so that they can run for ever."""
    x = sosfiltfilt(butter(1, [45, 620], "band", fs=RATE, output="sos"), recording(path))
    # The microphone was moved now and then. That is taken back, and the breaths stay.
    x = x / loudness(x, 0.5) ** 0.85
    # Between its beats a purr is quieter than the noise of the room in which it was recorded.
    x *= (loudness(x, 0.013) / loudness(x, 0.1)) ** 1.3
    x = np.tanh(x / (3 * np.sqrt((x**2).mean()))) * 3
    start, n, m = int(1.2 * RATE), int(long * RATE), int(over * RATE)
    # The end has to meet the start in step with the beats of the purr.
    beat = loudness(x, 0.012)
    first = beat[start : start + m] - beat[start : start + m].mean()
    best = max(range(-int(0.03 * RATE), int(0.03 * RATE), 16), key=lambda d: float(np.dot(first, beat[start + n + d : start + n + d + m])))
    n += best
    out = x[start : start + n].copy()
    t = np.linspace(0, np.pi / 2, m)
    out[:m] = out[:m] * np.sin(t) + x[start + n : start + n + m] * np.cos(t)
    return out


def meow(path):
    """The first and gentlest thing that this cat says."""
    x = recording(path)[int(0.27 * RATE) : int(1.42 * RATE)]
    x = band(x, 320, 3800)
    t = seconds(len(x) / RATE)
    return fade(x[: len(t)] * np.exp(-np.clip(t - 0.35, 0, None) / 0.5), 0.02, 0.25)


# ------------------------------------------------------------------------------------------ all of it

#: Which recording is used, and how the note dies away: how long it is, and how soon it is half as loud. A last number
#: is by how many decibels the high part of a mellow instrument is raised, so that it is heard next to the others.
PLUCKED = {
    "piano": (["Rhodes C4(L)", "Rhodes G4(L)", "Rhodes C5(L)", "Rhodes G5(L)", "Rhodes C6(L)", "Rhodes G6(L)"], 3, 1.4),
    "santoor": (["dulci_c3(L)", "dulci_g3(L)", "dulci_c4(L)", "dulci_g4(L)", "dulci_c5(L)"], 2.2, 0.5),
    "bass": (["Acoustic Bass F2", "Acoustic Bass C3", "Acoustic Bass F3", "Acoustic Bass A#3"], 1.7, 0.75),
    "grand": (["P200 Piano D4(L)", "P200 Piano A#4(L)", "P200 Piano F#5(L)", "P200 Piano D6(L)", "P200 Piano C7(L)"], 2.6, 0.8),
    "guitar": (["Nylon A3", "Nylon D4", "Nylon G4", "Nylon B4", "Nylon E5", "Nylon A5", "Nylon E6"], 1.6, 0.5, 5),
    "sitar": (["sitar_e2(L)", "sitar_g2(L)", "sitar_c3(L)", "sitar_e3(L)", "sitar_c4(L)"], 1.8, 0.5),
    "marimba": (["Marimba C 5(L)", "Marimba F# 5(L)", "Marimba C 6(L)", "Marimba F# 6(L)", "Marimba C 7(L)"], 1.0, 0.3, 4),
}
HELD = {"strings": ["Strings E4L", "Strings A#4L", "Strings E5L", "Strings A#5L"], "flute": ["Flute E4(L)", "Flute G4(L)", "Flute B4(L)", "Flute D5(L)", "Flute F#5(L)"]}
#: A harmonium is held as well. Its recordings are long, so a second of each is made to go over into itself here.
REEDS = {"harmonium": (["Accordian C5(L)", "Accordian F#5(L)", "Accordian C6(L)"], (0.7, 1.7))}
#: The drums of a kit, and how much of each recording is kept.
KIT = {"kick2": ("Std Kick 2(L)", 0.34), "rim": ("Rim Tap(L)", 0.22), "hat": ("Hi-Hat Closed(L)", 0.16), "clap": ("Clap(L)", 0.34), "tamb": ("Tambourine(L)", 0.3)}


def main(source, purring, meowing, folder):
    fluid = Fluid(source)
    sheet, notes = [], {}
    # A click at the very start: programs that unpack the file shift it by a little, and the page measures by how much.
    mark = np.zeros(int(0.1 * RATE))
    mark[int(0.05 * RATE)] = 0.98
    sheet.append(mark)
    at = len(mark)

    def add(name, x, peak, more=None):
        nonlocal at
        x = level(np.asarray(x, float), peak)
        notes[name] = {"at": round(at / RATE, 5), "long": round(len(x) / RATE, 5), **(more or {})}
        gap = np.zeros(int(GAP * RATE))
        sheet.extend([x, gap])
        at += len(x) + len(gap)

    for kind, (names, long, half, *shine) in PLUCKED.items():
        for i, name in enumerate(names):
            x, a, b = fluid.note(name)
            f = pitch_of(x)
            x = plucked(x, (a, b), long, half)
            if shine:
                x = x + (10 ** (shine[0] / 20) - 1) * band(x, low=1300, order=1)
            add(f"{kind}{i}", x, 0.9, {"pitch": round(f, 3)})
    for kind, names in HELD.items():
        for i, name in enumerate(names):
            x, a, b = held(*(lambda n: (n[0], (n[1], n[2])))(fluid.note(name)))
            add(f"{kind}{i}", x, 0.8, {"pitch": round(pitch_of(x), 3), "repeat": [round(a, 5), round(b, 5)]})
    for kind, (names, repeat) in REEDS.items():
        for i, name in enumerate(names):
            x, a, b = held(fluid.note(name)[0], repeat)
            add(f"{kind}{i}", x, 0.8, {"pitch": round(pitch_of(x), 3), "repeat": [round(a, 5), round(b, 5)]})
    for i, pitch in enumerate([SA / 2 * 1.5, SA]):
        add(f"tanpura{i}", tanpura(pitch), 0.8, {"pitch": round(pitch, 3)})
    for name, x in tabla().items():
        add(name, x, 0.9)
    for name, (recorded, long) in KIT.items():
        add(name, fade(fluid.note(recorded)[0][: int(long * RATE)], 0.0004, 0.05), 0.9)
    add("crackle", crackle(), 0.7)
    for name, x in noises().items():
        add(name, fade(x, 0.0004, 0.02), 0.9)
    add("purr", purr(purring), 0.9)
    add("meow", meow(meowing), 0.9)

    folder = Path(folder)
    wave = np.concatenate(sheet)
    raw = (np.clip(wave, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", str(folder / "sounds.mp3")], input=raw, check=True)
    (folder / "sounds.json").write_text(json.dumps(notes, separators=(",", ":")))
    print("sounds", round(len(wave) / RATE, 1), "s,", round((folder / "sounds.mp3").stat().st_size / 1024), "KB,", len(notes), "of them")
    for name, note in notes.items():
        if "pitch" in note:
            print(" ", name, note["pitch"], round(69 + 12 * np.log2(note["pitch"] / 440), 2), note["long"])


if __name__ == "__main__":
    main(*sys.argv[1:5])
