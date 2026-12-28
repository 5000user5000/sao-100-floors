#!/usr/bin/env python3
"""Composes the music of Floor 26 and plays it on instruments made of arithmetic. No recordings are used anywhere.

    python compose_floor026.py              every piece
    python compose_floor026.py town night   only these

Writes NN-name.mid beside this file and NN-name.wav into ./out (git-ignored). The .ogg files are those WAVs encoded as Opus.
Every piece is a seamless loop: what is still ringing at the end is folded back onto the beginning.
Needs numpy. Music: CC BY-SA 4.0. This script: MIT.
"""
import re
import sys
from pathlib import Path

import numpy as np

SR = 48000
TAU = 2 * np.pi
HERE = Path(__file__).resolve().parent


# ================================================================ writing music down
def midi(name):
    """'F#4' -> 66"""
    return dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)[name[0]] + name.count('#') + 12 * (int(name[-1]) + 1)


def hz(m):
    return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)


def line(text, bar, start=0):
    """'A4:2 E5:4\\' | D5:3 r:3' -> notes. Lengths are eighths, r is a rest, start counts bars.
    Marks after a length:  , breathe    ^ tongue    ' grace note"""
    notes, at = [], start * bar
    for i, group in enumerate(text.split('|')):
        begin = at
        for token in group.split():
            name, length, marks = re.fullmatch(r'(\S+?):(\d+)(.*)', token).groups()
            if name != 'r':
                notes.append(dict(at=at, len=int(length), m=midi(name), marks=marks))
            at += int(length)
        assert at - begin == bar, f'bar {i + 1} holds {at - begin} eighths, not {bar}: {group}'
    return notes


STRINGS = [40, 45, 50, 55, 59, 64]  # a guitar's open strings, lowest first
CHORDS = {
    'G': '320033', 'G/B': 'x20033', 'C': 'x32010', 'Cadd9': 'x32033', 'Cmaj7': 'x32000', 'D': 'xx0232', 'Dsus4': 'xx0233',
    'D7': 'xx0212', 'D/F#': '2x0232', 'Em': '022000', 'Em7': '022033', 'Am7': 'x02010', 'Bm7': 'x24232',
}


def shape(chord):
    """Pitch on each string that sounds"""
    return {i: STRINGS[i] + int(f) for i, f in enumerate(CHORDS[chord]) if f != 'x'}


def picking(rows, force=lambda bar: 1.0):
    """rows: one (chord names, pattern) per 6/8 bar. A pattern has one place per eighth:
    b bass, a second bass, 3 2 1 the upper strings, p two strings together, - nothing.
    Returns (start, stop, string, pitch, level). A string rings until it is played again or its fret changes, even past the loop."""
    done, ringing, first = [], {}, {}
    for bar, (names, pattern) in enumerate(rows):
        names = names.split()
        for half, name in enumerate(names):
            frets, t = shape(name), bar * 6 + half * 3
            for k in [k for k in ringing if ringing[k][2] != frets.get(k)]:
                a, _, m, v = ringing.pop(k)
                done.append((a, t, k, m, v))
            order = sorted(frets)
            for p in range(half * 3, half * 3 + 6 // len(names)):
                role = 'b' if len(names) > 1 and p == 3 else pattern[p]
                if role == '-':
                    continue
                at = bar * 6 + p
                for role in ('3', '2') if role == 'p' else (role,):
                    k = order[0] if role == 'b' else order[1] if role == 'a' else max(order[1], 6 - int(role))
                    k = k if k in frets else order[-1]
                    v = {'b': .60, 'a': .46}.get(role, .38) + (.05 if p == 3 else 0)
                    if k in ringing:
                        a, _, m, old = ringing.pop(k)
                        done.append((a, at, k, m, old))
                    first.setdefault(k, at)
                    ringing[k] = (at, k, frets[k], v * force(bar))
    end, opening = len(rows) * 6, shape(rows[0][0].split()[0])
    for k, (a, _, m, v) in ringing.items():
        done.append((a, end + (first[k] if opening.get(k) == m else 0) + .1, k, m, v))
    return sorted(done)


def voicing(chord, last):
    """Three close notes for the accordion, moving as little as possible from the chord before"""
    order = list(dict.fromkeys(m % 12 for m in sorted(shape(chord).values())))
    pool = [m for m in range(55, 73) if m % 12 in order]
    best = None
    for i, a in enumerate(pool):
        for j, b in enumerate(pool[i + 1:], i + 1):
            for c in pool[j + 1:]:
                if len({a % 12, b % 12, c % 12}) == 3 and b - a > 1 and c - b > 1 and c - a < 13:
                    cost = sum(abs(x - y) for x, y in zip((a, b, c), last)) + (0 if order[0] in (a % 12, b % 12, c % 12) else 2)
                    if best is None or cost < best[0]:
                        best = (cost, [a, b, c])
    return best[1]


def write_midi(path, title, bpm, meter, tracks):
    """tracks: (name, General MIDI program or None for drums, [(start, length, pitch, level)]) with times in eighths"""
    def var(v):
        out = [v & 127]
        while v > 127:
            v >>= 7
            out.append(v & 127 | 128)
        return bytes(reversed(out))
    text = lambda kind, s: b'\0\xff' + bytes([kind]) + var(len(s.encode())) + s.encode()
    chunk = lambda b: b'MTrk' + len(b + b'\0\xff\x2f\0').to_bytes(4, 'big') + b + b'\0\xff\x2f\0'
    tick = lambda e: int(round(e * 240))
    head = text(3, title) + text(2, 'CC BY-SA 4.0') + b'\0\xff\x51\x03' + int(round(6e7 / bpm)).to_bytes(3, 'big')
    head += b'\0\xff\x58\x04' + bytes([meter[0], {4: 2, 8: 3}[meter[1]], 24, 8])
    out = [chunk(head)]
    channels = iter([c for c in range(16) if c != 9])
    for name, program, notes in tracks:
        ch = 9 if program is None else next(channels)
        body, events, last = text(3, name), [], 0
        if program is not None:
            body += bytes([0, 0xC0 | ch, program])
        for a, d, m, v in notes:
            events += [(tick(a), 1, m, max(1, min(127, int(v * 127)))), (max(tick(a) + 1, tick(a + d) - 2), 0, m, 0)]
        for t, on, m, v in sorted(events):
            body += var(t - last) + bytes([(0x90 if on else 0x80) | ch, m, v])
            last = t
        out.append(chunk(body))
    path.write_bytes(b'MThd' + (6).to_bytes(4, 'big') + (1).to_bytes(2, 'big') + len(out).to_bytes(2, 'big') + (480).to_bytes(2, 'big') + b''.join(out))


# ================================================================ instruments
def power_of_two(n):
    return 2 ** int(np.ceil(np.log2(n)))


def wander(n, width, rng):
    """Smooth random movement around zero, one unit in size"""
    w = np.hanning(width)
    return np.convolve(rng.normal(0, 1, n), w / np.sqrt((w ** 2).sum()), 'same')


def box(n, seed, modes, crowd, direct, top, floor):
    """Frequency response of a resonant wooden body: a few named low resonances, then a crowd of weak ones"""
    f, rng = np.fft.rfftfreq(n, 1 / SR), np.random.default_rng(seed)
    x, end, gain = crowd
    modes = list(modes)
    begin = x
    while x < end:
        modes.append((x, 30, gain * (begin / x) ** 0.55 * rng.uniform(0.5, 1.3)))
        x *= rng.uniform(1.05, 1.16)
    h = np.full(len(f), direct, complex)
    for f0, q, g in modes:
        r = f / (f0 * 2 ** (rng.normal(0, 10) / 1200))
        h += g * (1j * r / q) / (1 - r * r + 1j * r / q) * rng.choice([1, 1, -1])
    low = (f / floor) ** 5
    return h / np.sqrt(1 + (f / top) ** 2) * low / (1 + low)


def box_for(size, seed, kind):
    """The same response, worked out over the second or so that a body rings, then stretched to a long recording"""
    ring, long = np.fft.irfft(box(65536, seed, **kind)), np.zeros(size)
    long[:32768], long[-32768:] = ring[:32768], ring[32768:]
    return np.fft.rfft(long)


GUITAR = dict(modes=[(98, 14, 1.15), (192, 20, 1.35), (233, 24, .6), (287, 26, .45), (362, 28, .55), (418, 30, .7), (505, 30, .5),
                     (590, 32, .45), (705, 32, .42), (840, 34, .36), (985, 34, .34)], crowd=(1100, 7500, .34), direct=.34, top=5200, floor=72)
HARP = dict(modes=[(150, 9, .4), (240, 11, .5), (370, 13, .45), (560, 15, .35)], crowd=(900, 5000, .12), direct=.8, top=6500, floor=120)
CELLO = dict(modes=[(102, 9, .8), (172, 12, .8), (198, 13, .7), (232, 13, .6), (300, 14, .8), (405, 15, .95), (530, 15, .9), (690, 16, .85),
                    (880, 16, .8), (1100, 15, .75), (1450, 11, .7), (1900, 8, .6), (2400, 7, .5)], crowd=(2800, 6000, .14), direct=.42, top=3000, floor=52)


def in_box(y, kind):
    """The same body heard from slightly different places by the left and right ear"""
    size = power_of_two(len(y) + SR // 2)
    spec = np.fft.rfft(y, size)
    left, right = box_for(size, 11, kind), box_for(size, 29, kind)
    middle = 0.5 * (left + right)
    return np.stack([np.fft.irfft(spec * (0.65 * middle + 0.35 * side), size)[:len(y)] for side in (left, right)], 1)


def string(period, decay_low, decay_high, excite, n):
    """One plucked string: a delay loop with a filter that tunes it between samples and wears it down.

    decay_low is the time the pitch itself takes to fall 60 dB. High partials settle at decay_high, as they do on a
    real string, because only a small share of each trip round the loop passes through the dulling half of the filter.
    """
    f0, half = SR / period, 13
    d = int(period - half)
    taps = np.arange(2 * half + 2) - half - (period - half - d)
    clean = np.sinc(taps) * np.i0(8 * np.sqrt(np.clip(1 - (taps / (half + 1)) ** 2, 0, 1)))  # this window keeps every partial below unity
    dull = np.exp(-taps ** 2 / (2 * 4.2 ** 2))
    share = min(0.5, 6.91 / f0 * max(0, 1 / decay_high - 1 / decay_low))
    h = ((1 - share) * clean / clean.sum() + share * dull / dull.sum()) * 10 ** (-3 / (f0 * decay_low))
    k = len(h)
    y = np.zeros(n + d + k)
    m = min(n, len(excite))
    y[d + k:d + k + m] = excite[:m]
    s = d + k
    while s < len(y):
        e = min(s + d, len(y))
        y[s:e] += np.convolve(y[s - d - k + 1:s], h, 'valid')[:e - s]
        s = e
    return y[d + k:]


def pluck(m, dur, vel, rng, harmonic=False):
    """A fingertip on a string. A harp harmonic is plucked at the middle, which leaves a clear, bell-like tone."""
    n = int((dur + 0.03) * SR)
    f0 = float(hz(m)) * 2 ** (rng.normal(0, 0.7) / 1200)
    where = 0.5 if harmonic else 0.21 + rng.normal(0, 0.02)
    soft = 0.1325 / ((900 + 1500 * vel) if harmonic else (2000 + 3400 * vel)) * SR  # flesh rounds the corner; harder plucks less
    period = SR / f0
    t = np.arange(int(period + 9 * soft))
    edge = lambda at: 0.5 * (1 + np.tanh(1.2 * (t - at) / soft))
    a = 3 * soft  # one full turn of the string's own wave, balanced around zero so the pluck starts without a thud
    excite = edge(a) - edge(a + where * period) - where * (edge(a) - edge(a + period))
    touch = rng.normal(0, 1, len(t)) * np.exp(-t / (0.0014 * SR))
    excite = excite + (0.012 if harmonic else 0.05) * np.convolve(touch, np.ones(4) / 4, 'same')
    if harmonic:
        low, high = np.interp(m, [55, 67, 79, 91], [8.0, 7.0, 5.5, 4.0]), 1.1
    else:
        low, high = np.interp(m, [40, 55, 64, 76, 88], [7.5, 6.0, 5.5, 3.9, 2.1]), np.interp(m, [40, 50, 55, 76], [.75, .80, .52, .34])
    # the string swings in two planes that decay at different rates and are a hair apart in pitch
    y = 0.7 * string(period, low * 0.70, high * 0.8, excite, n) + 0.3 * string(period * 2 ** (-0.9 / 1200), low * 1.6, high * 1.3, excite, n)
    fade = int(0.028 * SR)
    y[-fade:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(fade) / fade)
    return vel * y


def step(x):
    return 1 / (1 + np.exp(-np.clip(x, -40, 40)))


def whistle(notes, n, rng, slow=False):
    """notes: dicts with t, d, m, level, tongue, cut. One continuous line driven by breath."""
    hop = 48
    c = np.arange(n // hop + 2) * hop / SR
    pitch = np.full(len(c), float(notes[0]['m']))
    target, dip, chiff, bend, wob = np.zeros(len(c)), np.ones(len(c)), np.zeros(len(c)), np.zeros(len(c)), np.zeros(len(c))
    swell, wait, depth = (0.26, 0.45, 0.13) if slow else (0.12, 0.26, 0.085)
    for i, a in enumerate(notes):
        t, d = a['t'], a['d']
        if i:
            pitch += (a['m'] - notes[i - 1]['m']) * step((c - t + 0.004) / 0.0045)
        inside = (c >= t) & (c < t + d)
        x = np.clip((c[inside] - t) / d, 0, 1)
        target[inside] = a['level'] * (1.02 - swell + swell * np.sin(np.pi * x ** 0.8))
        if a['tongue']:
            dip *= 1 - 0.85 * np.exp(-((c - t + 0.010) / 0.015) ** 2)
            chiff += 0.9 * np.exp(-((c - t - 0.006) / 0.016) ** 2)
            bend -= 0.30 * np.exp(-np.clip(c - t, 0, None) / 0.030) * (c >= t)
        else:
            dip *= 1 - 0.20 * np.exp(-((c - t) / 0.012) ** 2)
        if a['cut']:  # a finger flicked off its hole: a grace note too short to hear as a pitch
            bend += a['cut'] * (step((c - t) / 0.0016) - step((c - t - 0.040) / 0.0022))
        if d > wait + 0.25:
            ramp = np.clip((c - t - wait) / (0.6 if slow else 0.35), 0, 1) * (c < t + d)
            wob += ramp * np.sin(TAU * rng.normal(4.7 if slow else 4.9, 0.12) * (c - t) + rng.uniform(0, 1))
    glue = np.hanning(61 if slow else 41)
    amp = np.convolve(target, glue / glue.sum(), 'same') * dip * (1 + 0.10 * wob) * (1 + 0.035 * wander(len(c), 401, rng))
    pitch = pitch + bend + depth * wob + 0.022 * wander(len(c), 601, rng)

    grid, base = np.arange(n) / hop, np.arange(len(c))
    up = lambda v: np.interp(grid, base, v)
    amp_a, pitch_a, chiff_a = up(amp), up(pitch), up(chiff)
    phase = np.cumsum(TAU * hz(pitch_a) / SR)
    height, quiet = (pitch_a - 62) / 24, np.clip(1 - amp_a, 0, 1)
    flutter = lambda: up(wander(len(c), 9, rng))
    y = amp_a * ((1 + 0.045 * flutter()) * np.sin(phase) + 0.045 * flutter() * np.cos(phase))
    # strong second harmonic low down, thinning out as the line climbs or softens
    for k, (start, per_height, per_quiet) in enumerate([(-4, 13, 8), (-10, 16, 12), (-18, 14, 15), (-25, 13, 18), (-31, 12, 20), (-37, 10, 20)], 2):
        level = 10 ** ((start - per_height * height - per_quiet * quiet + (5 * chiff_a if k < 4 else 0)) / 20)
        y += amp_a * level * (1 + 0.10 * flutter()) * np.sin(k * phase + 0.7 * k)
    spec, f = np.fft.rfft(rng.normal(0, 1, power_of_two(n))), np.fft.rfftfreq(power_of_two(n), 1 / SR)
    hiss = np.fft.irfft(spec * (f / 1500) ** 1.2 / (1 + (f / 2600) ** 2.6))[:n]
    return y + hiss / hiss.std() * (0.013 * amp_a ** 0.7 + 0.040 * chiff_a * np.clip(up(target), 0, 1))


def table(a, rng):
    """One turn of a wave with harmonic strengths a, at unit loudness"""
    turn = np.arange(4097) / 4096 * TAU
    k = np.arange(1, len(a) + 1)
    w = (a[:, None] * np.sin(k[:, None] * turn + rng.uniform(0, TAU, len(a))[:, None])).sum(0)
    return w / np.sqrt((w ** 2).mean())


def read(wave, turns):
    at = turns % 1 * 4096
    j = at.astype(int)
    return wave[j] + (at - j) * (wave[j + 1] - wave[j])


def accordion(chords, n, rng):
    """chords: (time, length, [pitches], level). Two reeds a few cents apart per note, behind a soft lid."""
    y = np.zeros(n)
    for t, d, pitches, level in chords:
        i = int(t * SR)
        m = min(int((d + .22) * SR), n - i)
        x = np.arange(m) / SR
        env = np.sin(.5 * np.pi * np.clip(x / .15, 0, 1)) ** 2 * np.cos(.5 * np.pi * np.clip((x - d) / .22, 0, 1)) ** 2
        env *= .86 + .14 * np.sin(np.pi * np.clip(x / (d + .22), 0, 1))
        for p in pitches:
            f = np.arange(1, max(3, int(6500 / hz(p)))) * hz(p)
            wave = table((f / hz(p)) ** -.75 / (1 + (f / 1450) ** 3) ** .62 * (1 + .5 * np.exp(-((f - 720) / 260) ** 2)), rng)
            for cents in (-3.6, 3.6):
                y[i:i + m] += level * env * read(wave, x * hz(p) * 2 ** ((cents + rng.normal(0, .5)) / 1200) + rng.uniform())
    return y


def bowed(notes, n, rng, players=3):
    """notes: (time, length, pitch, level, attack, release). A few players on one line, never quite together."""
    y = np.zeros((n, 2))
    for player in range(players):
        side = np.linspace(-1, 1, players)[player] if players > 1 else 0
        out = np.zeros(n)
        for t, d, m, vel, attack, release in notes:
            begin = max(0, int((t + rng.normal(0, min(.012, attack * .3))) * SR))
            size = min(int((d + release) * SR), n - begin)
            if size < 100:
                continue
            x, f0 = np.arange(size) / SR, float(hz(m))
            k = np.arange(1, max(3, int(7000 / f0)))
            f = k * f0
            dark, bright = table(k ** -.95 / (1 + (f / 1100) ** 2), rng), table(k ** -.62 / (1 + (f / 2600) ** 2), rng)
            env = np.clip(x / attack, 0, 1) ** .7 * np.cos(.5 * np.pi * np.clip((x - d) / release, 0, 1)) ** 2
            hop = np.arange(0, size + 480, 480)
            slow = lambda width, amount: np.interp(np.arange(size), hop, amount * wander(len(hop), width, rng))
            vib = np.clip((x - .35) / .5, 0, 1) * np.sin(TAU * rng.normal(5.3, .25) * x + rng.uniform(0, TAU)) if d > .7 else 0
            cents = rng.normal(0, 4) + slow(5, 3) + 13 * vib
            turns = np.cumsum(f0 * 2 ** (cents / 1200)) / SR + rng.uniform()
            shine = np.clip(vel * (.55 + .45 * env) + .35 * np.exp(-x / .05) * (attack < .05), 0, 1)
            tone = (1 - shine) * read(dark, turns) + shine * read(bright, turns)
            rosin = np.convolve(rng.normal(0, 1, size), [.3, .4, .3], 'same') * (.020 + .10 * np.exp(-x / .03) * (attack < .05))
            out[begin:begin + size] += vel * env * (1 + slow(3, .05)) * (tone + rosin)
        y += pan(out, .45 * side)
    size = power_of_two(n + SR // 2)
    return np.fft.irfft(np.fft.rfft(y, size, axis=0) * box_for(size, 17, CELLO)[:, None], size, axis=0)[:n]


DRUMS = {  # strength and ringing time of each mode of the skin, then hand or stick noise, its dullness, how fast it dies, pitch, droop
    'low': ([1, .22, .14, .30, .08, .09, .05, .12, .05], [.62, .36, .26, .24, .18, .16, .14, .13, .10], .10, 500, .012, 80, .09),
    'tap': ([.10, .22, .30, .12, .30, .18, .30, .22, .28], [.22, .17, .15, .13, .12, .11, .10, .09, .08], .34, 5200, .010, 80, .03),
    'deep': ([1, .34, .20, .42, .12, .12, .08, .16, .06], [1.05, .62, .42, .46, .30, .26, .22, .20, .15], .16, 1300, .009, 57, .14),
}
SKIN = np.array([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.600, 4.06])


def drums(hits, n, rng):
    """hits: (time, kind, level)"""
    y = np.zeros(n)
    x = np.arange(int(1.4 * SR)) / SR
    f = np.fft.rfftfreq(len(x), 1 / SR)
    for t, kind, vel in hits:
        amps, t60, noise, dull, fall, base, droop = DRUMS[kind]
        glide = np.cumsum(1 + droop * vel * np.exp(-x / .028)) / SR * base * 2 ** (rng.normal(0, 14) / 1200)
        s = sum(a * np.exp(-6.91 * x / d) * np.sin(TAU * r * glide + rng.uniform(0, .5)) for a, d, r in zip(amps, t60, SKIN))
        skin = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, len(x))) / (1 + (f / dull) ** 2), len(x))
        s = vel * (s + noise * skin / skin.std() * np.exp(-x / fall)) * np.clip(x / .0012, 0, 1)
        if kind == 'deep':
            s = np.tanh(1.9 * s) / 1.9
        i = int(t * SR)
        y[i:i + len(s)] += s[:n - i]
    return y


def grass(n, rng):
    """Wind moving over long grass. Built in a circle of n samples, so it loops without a seam."""
    f, x = np.fft.rfftfreq(n, 1 / SR), np.arange(n) / n
    out = []
    gust = sum(a * np.sin(TAU * k * x + rng.uniform(0, TAU)) for k, a in [(3, .5), (5, .7), (8, .5), (13, .3)])
    for _ in range(2):
        own = gust + sum(a * np.sin(TAU * k * x + rng.uniform(0, TAU)) for k, a in [(7, .3), (11, .3), (17, .2)])
        level = np.exp(.55 * own)
        noise = np.exp(1j * rng.uniform(0, TAU, len(f)))
        low = np.fft.irfft(noise * (f / 300) / (1 + (f / 420) ** 2.6), n)
        high = np.fft.irfft(np.exp(1j * rng.uniform(0, TAU, len(f))) * (f / 2500) ** 1.5 / (1 + (f / 3300) ** 3.6), n)
        out.append(level * low / low.std() + .5 * level ** 1.8 * high / high.std())
    return np.stack(out, 1)


# ================================================================ mixing
def pan(mono, where):
    """where: -1 left to 1 right, equal power"""
    a = (where + 1) * np.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)], 1)


def lean(stereo, where):
    a = (where + 1) * np.pi / 4
    return stereo * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)


def room(t60, seed=5):
    """Two unlike channels of decaying noise, treble dying first, with a few early bounces"""
    rng = np.random.default_rng(seed)
    n = int((t60 * 1.25 + .1) * SR)
    x, f = np.arange(n) / SR, np.fft.rfftfreq(n, 1 / SR)
    edges, out = [120, 300, 700, 1500, 3200, 6500, 12000], []
    for _ in range(2):
        spec, y = np.fft.rfft(rng.normal(0, 1, n)), np.zeros(n)
        for lo, hi, k in zip(edges, edges[1:], [1.05, 1.0, .92, .75, .52, .34]):
            y += np.fft.irfft(spec * ((f >= lo) & (f < hi)), n) * np.exp(-6.91 * x / (t60 * k))
        y *= np.clip((x - .014) / .030, 0, 1)
        y /= np.sqrt((y ** 2).sum())
        for _ in range(7):
            y[int(rng.uniform(.009, .055) * SR)] += rng.choice([-1, 1]) * rng.uniform(.08, .2)
        out.append(y)
    return np.stack(out, 1)


def loudness(x):
    """Integrated loudness in LUFS (ITU-R BS.1770: ear weighting, then only the parts that count)"""
    n = power_of_two(len(x) + SR // 4)
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    k = np.tan(np.pi * 1681.974450955533 / SR)
    q, vh = .7071752369554196, 10 ** (3.999843853973347 / 20)
    vb, a0 = vh ** .4996667741545416, 1 + k / q + k * k
    h = ((vh + vb * k / q + k * k) + 2 * (k * k - vh) * z + (vh - vb * k / q + k * k) * z * z) / (a0 + 2 * (k * k - 1) * z + (1 - k / q + k * k) * z * z)
    k, q = np.tan(np.pi * 38.13547087602444 / SR), .5003270373238773
    a0 = 1 + k / q + k * k
    h = h * (1 - z) ** 2 / (1 + 2 * (k * k - 1) / a0 * z + (1 - k / q + k * k) / a0 * z * z)
    y = np.fft.irfft(np.fft.rfft(x, n, axis=0) * h[:, None], n, axis=0)[:len(x)]
    total = np.concatenate([[0], np.cumsum((y ** 2).sum(1))])
    i = np.arange(0, len(y) - int(.4 * SR) + 1, SR // 10)
    power = (total[i + int(.4 * SR)] - total[i]) / (.4 * SR)
    level = -.691 + 10 * np.log10(power + 1e-20)
    keep = power[level > -70]
    return -.691 + 10 * np.log10(power[(level > -70) & (level > -.691 + 10 * np.log10(keep.mean()) - 10)].mean())


def peak(x):
    """Highest point between samples, in dB. Works through the music in overlapping blocks."""
    top, size, edge = 0.0, 65536, 512
    for i in range(0, len(x), size - 2 * edge):
        block = np.zeros((size, 2))
        part = x[max(0, i - edge):i - edge + size] if i else x[:size - edge]
        block[:len(part)] = part
        wide = np.zeros((2 * size + 1, 2), complex)
        wide[:size // 2 + 1] = np.fft.rfft(block, axis=0)
        y = np.abs(np.fft.irfft(wide, 4 * size, axis=0)) * 4
        top = max(top, y[(4 * edge if i else 0):4 * (len(part) - (edge if len(part) == size else 0))].max(initial=0))
    return 20 * np.log10(top)


def tame(x, ceiling):
    """Turns the loudest instants down just enough to stay under the ceiling (dB). Works in a circle, so loops stay seamless."""
    g = np.minimum(1, 10 ** (ceiling / 20) / np.maximum(np.abs(x).max(1), 1e-9))
    if g.min() >= 1:
        return x
    for k in (1, 2, 4, 8, 16, 32, 64, 128, 256):  # the lowest gain within 11 ms either way
        g = np.minimum(g, np.minimum(np.roll(g, k), np.roll(g, -k)))
    w = np.hanning(1023)
    return x * np.convolve(np.concatenate([g[-511:], g, g[:511]]), w / w.sum(), 'valid')[:, None]


def save_wav(path, x):
    """16-bit stereo with a whisper of dither, so quiet tails do not turn grainy"""
    rng = np.random.default_rng(0)
    b = np.clip(np.round(x * 32767 + rng.uniform(-.5, .5, x.shape) + rng.uniform(-.5, .5, x.shape)), -32768, 32767).astype('<i2').tobytes()
    u = lambda v, k: v.to_bytes(k, 'little')
    path.write_bytes(b'RIFF' + u(36 + len(b), 4) + b'WAVEfmt ' + u(16, 4) + u(1, 2) + u(2, 2) + u(SR, 4) + u(SR * 4, 4) + u(4, 2) + u(16, 2) + b'data' + u(len(b), 4) + b)


class Piece:
    """Collects parts, then mixes them, folds the tail back to the start and writes both files. bpm counts quarter notes."""
    LEAD = SR // 4  # room before the first beat; whatever sounds there belongs to the end of the loop
    def __init__(self, name, title, bpm, meter, bars, lufs, t60, tail=6.0, seed=26):
        self.name, self.title, self.bpm, self.meter, self.lufs, self.t60 = name, title, bpm, meter, lufs, t60
        self.eighth, self.bar = 30 / bpm, meter[0] * 8 // meter[1]
        self.loop = int(round(bars * self.bar * self.eighth * SR))
        self.n = self.LEAD + self.loop + int(tail * SR)
        self.rng = np.random.default_rng(seed)
        self.parts, self.tracks, self.sung = [], [], []

    def add(self, sound, db, send):
        """db: how loud against the others. send: how much also goes into the room, in dB"""
        self.parts.append((sound * 10 ** ((db - 20 - loudness(sound)) / 20), send))

    def when(self, at, loose=0.0):
        return self.LEAD / SR + at * self.eighth + (np.clip(self.rng.normal(0, loose), -3 * loose, 3 * loose) if loose else 0)

    def sing(self, notes, db, where=0.0, send=-11, level=.76, slow=False, name='Low whistle'):
        """A whistle line, shaped by the phrase: louder toward the middle and with height, a breath where it is marked"""
        out = []
        for i, x in enumerate(notes):
            before = notes[i - 1] if i else None
            gap = before is None or before['at'] + before['len'] < x['at']
            phrase = (x['at'] % (4 * self.bar)) / (4 * self.bar)
            v = level + .10 * np.sin(np.pi * min(1, phrase + .1)) + .012 * (x['m'] - 69)
            a, z = self.when(x['at'], .005) + .010, self.when(x['at'] + x['len'])
            breath = (1.1 if slow else .55) * self.eighth if ',' in x['marks'] else 0
            out.append(dict(t=a, d=z - a - breath, m=x['m'], level=float(np.clip(v, .5, .97)), cut=3 if "'" in x['marks'] else 0,
                            tongue=gap or ',' in before['marks'] or before['m'] == x['m'] or '^' in x['marks']))
        for a, b in zip(out, out[1:]):  # legato notes meet exactly
            if a['t'] + a['d'] > b['t'] - .03:
                a['d'] = b['t'] - a['t']
        self.sung += out
        self.tracks.append((name, 74, [(x['at'], x['len'], x['m'], o['level']) for x, o in zip(notes, out)]))
        self.add(pan(whistle(out, self.n, self.rng, slow), where), db, send)

    def strings(self, plucks, db, where, send=-14, loose=.004, name='Nylon guitar', body=GUITAR, program=24):
        """plucks: (start, stop, string, pitch, level)"""
        y = np.zeros(self.n)
        for a, stop, _, m, v in plucks:
            t = self.when(a, loose)
            i, vel = int(t * SR), float(np.clip(v + self.rng.normal(0, .025), .12, .95))
            s = pluck(m, min(self.when(stop) - t, 7.0), vel, self.rng, body is HARP)[:self.n - i]
            y[i:i + len(s)] += s
        self.tracks.append((name, program, [(a, stop - a, m, v) for a, stop, _, m, v in plucks]))
        self.add(lean(in_box(y, body), where), db, send)

    def tune(self, notes, db, where, level=.72, **more):
        """A melody on the guitar: each note rings until the next"""
        plucks = []
        for i, x in enumerate(notes):
            after = notes[i + 1]['at'] if i + 1 < len(notes) else x['at'] + x['len'] + 3
            plucks.append((x['at'], min(after, x['at'] + x['len'] + 3) + .12, 0, x['m'], level + (.05 if x['at'] % self.bar == 0 else 0)))
        self.strings(plucks, db, where, name=more.pop('name', 'Nylon guitar, tune'), **more)

    def reeds(self, rows, bars, db, where, level=lambda bar: 1.0):
        out, last = [], [55, 59, 62]
        for bar in bars:
            names = rows[bar][0].split()
            for half, chord in enumerate(names):
                last = voicing(chord, last)
                out.append((bar * 6 + half * 3, 6 / len(names), last, .8 * level(bar)))
        self.tracks.append(('Accordion', 21, [(a, d, m, .5 * v) for a, d, ms, v in out for m in ms]))
        self.add(pan(accordion([(self.when(a), d * self.eighth - .02, ms, v) for a, d, ms, v in out], self.n, self.rng), where), db, -9)

    def beat(self, hits, db, where=0.0, send=-15, name='Frame drum'):
        """hits: (eighth, kind, level)"""
        self.tracks.append((name, None, [(a, .5, {'low': 41, 'tap': 62, 'deep': 35}[k], v) for a, k, v in hits]))
        self.add(pan(drums([(self.when(a, .003), k, v * self.rng.uniform(.92, 1.08)) for a, k, v in hits], self.n, self.rng), where), db, send)

    def bow(self, notes, db, send, attack, release, players=3, name='Cello', program=42, short=1.0):
        """notes: (start, length, pitch, level) in eighths. short below 1 lifts the bow early"""
        self.tracks.append((name, program, [(a, d * short, m, v) for a, d, m, v in notes]))
        self.add(bowed([(self.when(a), d * self.eighth * short, m, v, attack, release) for a, d, m, v in notes], self.n, self.rng, players), db, send)

    def finish(self, extra=None):
        """extra: an already circular sound and its level against the finished music, in dB"""
        ir = room(self.t60)
        size = power_of_two(self.n + len(ir))
        f = np.fft.rfftfreq(size, 1 / SR)
        dry = sum(x for x, _ in self.parts)
        wet = sum(x * 10 ** (send / 20) for x, send in self.parts)
        out = np.fft.rfft(dry, size, axis=0) + np.fft.rfft(wet, size, axis=0) * np.fft.rfft(ir, size, axis=0)
        x = np.fft.irfft(out * ((f / 34) ** 4 / (1 + (f / 34) ** 4))[:, None], size, axis=0)[:self.n + len(ir)]
        y = np.zeros((self.loop, 2))
        y[-self.LEAD:] = x[:self.LEAD]
        for i in range(self.LEAD, len(x), self.loop):  # what rings past the end belongs to the beginning
            y[:len(x[i:i + self.loop])] += x[i:i + self.loop]
        if extra:
            sound, db = extra
            y += sound * 10 ** ((loudness(y) + db - loudness(sound)) / 20)
        for _ in range(3):
            y = tame(y * 10 ** ((self.lufs - loudness(y)) / 20), -2.0)
        (HERE / 'out').mkdir(exist_ok=True)
        save_wav(HERE / 'out' / f'{self.name}.wav', y)
        write_midi(HERE / f'{self.name}.mid', self.title, self.bpm, self.meter, self.tracks)
        print(f'{self.name}: {len(y) / SR:.2f} s, {loudness(y):.1f} LUFS, peak {peak(y):.1f} dB')
        return self


# ================================================================ the music
# Everything grows from one tune. It opens on the 2nd and 6th notes of the scale, for Floor 26: up a wide fifth, down a step,
# down a fifth, like looking out from the hilltop and letting your eyes fall to the valley.
VIEW = ("A4:2 E5:4' | D5:3 G4:3 | A4:2 B4:1 G4:2 E4:1 | D4:6, | A4:2 E5:4 | D5:3 B4:3 | C5:2 B4:1 A4:2 G4:1 | A4:6, |"
        "B4:2 G5:4' | F#5:3 D5:3 | E5:2 D5:1 B4:3 | A4:6, | A4:2 E5:4 | D5:3 G4:3 | E4:2 G4:1 A4:2 F#4:1 | G4:6,")
VIEW_CHORDS = 'Am7|G/B|Cmaj7|Dsus4 D|Cadd9|G/B|Am7|Dsus4 D|Em7|Bm7|Cmaj7|Dsus4 D|Am7|G/B|Cadd9 D|G'
# The same tune upside down: where it rose it falls. The view from the roots.
ROOTS = ("A4:2 D4:4 | E4:3 B4:3 | A4:2 C5:1 B4:2 D5:1 | E5:6 | A4:2 D4:4 | E4:3 G4:3 | F#4:2 G4:1 A4:2 B4:1 | A4:6 |"
         "G4:2 B3:4 | C4:3 E4:3 | D4:2 E4:1 G4:3 | A4:6 | A4:2 D4:4 | E4:3 B4:3 | D5:2 B4:1 A4:2 C5:1 | B4:6")
ROOTS_CHORDS = 'D/F#|Em7|Am7|Cadd9|D/F#|Em7|Bm7|Dsus4 D|Em|Cadd9|G/B|Dsus4 D|D/F#|Em7|G D7|G'


def rows(chords, patterns, hold=()):
    """Pairs each bar's chord with a picking pattern. Bars in hold, where the tune rests on one note, get a rising fill."""
    names = chords.split('|')
    return [(c, 'ba3212' if i in hold else patterns[i % len(patterns)]) for i, c in enumerate(names)]


def town():
    """Bellwether. Wooden houses, warm bread, no hurry. Whistle, then guitar with the tune upside down, then both calling to each other."""
    p = Piece('01-the-view-town', 'The View (Bellwether)', 126, (6, 8), 72, -18, 1.35)
    roll, held = ['b32123', 'b32a23'], (3, 7, 11, 15)
    plan = (rows('G|Cadd9|G/B|Dsus4 D', roll) + rows(VIEW_CHORDS, roll, held)            # 0 opening, 4 the view
            + rows(ROOTS_CHORDS, ['b-p--3', 'b-p-3-']) + rows(VIEW_CHORDS, roll, held)   # 20 the roots, 36 the view again
            + rows('Am7|D/F#|Bm7|Em7|Cadd9|D7|Dsus4|D', ['b-32--'])                      # 52 calling across the hill
            + rows('Em7|Bm7|Cmaj7|Dsus4 D|Am7|G/B|Cadd9 D|G', roll, (3,))                # 60 all together
            + rows('Cadd9|G/B|Am7|Dsus4 D', roll))                                       # 68 and back to the opening
    size = [(0, .85), (4, .92), (20, .80), (36, 1.0), (52, .78), (60, 1.06), (68, .88)]
    force = lambda bar: [v for b, v in size if b <= bar][-1]
    p.strings(picking(plan, force), -2.5, -.20)
    again = ("A4:2 E5:4' | D5:3 G4:3 | A4:2 B4:1 G4:1 A4:1 E4:1 | D4:6, | A4:2 E5:2 F#5:1 E5:1 | D5:3 B4:3 | C5:2 B4:1 A4:2 G4:1 | A4:6, |"
             "B4:2 G5:4' | F#5:3 D5:3 | E5:2 D5:1 B4:3 | A4:6, | A4:2 E5:4' | D5:3 G4:3 | E4:2 G4:1 A4:2 F#4:1 | G4:6,")
    calls = "A4:2 E5:4, | r:6 | B4:2 F#5:4, | r:6 | C5:2 G5:4, | r:6 | D5:6, | r:6"
    last = "B4:2 G5:4' | F#5:3 D5:3 | E5:2 D5:1 B4:3 | A4:6, | A4:2 E5:4' | D5:3 G4:3 | E4:2 G4:1 A4:2 F#4:1 | G4:6,"
    p.sing(line(VIEW, 6, 4) + line(again, 6, 36) + line(calls, 6, 52) + line(last, 6, 60), 0, .06)
    p.sing(line("G4:2 B4:4 | A4:3 F#4:3 | C5:2 B4:1 G4:3 | G4:3 F#4:3, | E4:2 C5:4 | B4:3 D4:3,", 6, 60), -5, -.32, level=.68, name='Second whistle')
    answers = "r:6 | A4:2 D4:4 | r:6 | B4:2 E4:4 | r:6 | C5:2 F#4:4 | r:6 | D4:2 F#4:1 A4:2 C5:1"
    p.tune(line(ROOTS, 6, 20) + line(answers, 6, 52), -.3, .22)
    p.reeds(plan, [*range(12, 52), *range(60, 70)], -11.5, .34, lambda b: {12: .8, 13: .9, 68: .8, 69: .55}.get(b, 1))
    walk = [(0, 'low', .40), (4, 'tap', .17), (5, 'tap', .22)]  # tap, tap, step: how a goat tests the ground
    lively = walk + [(3, 'tap', .10)]
    beats = [(b, walk, .85) for b in range(12, 20)] + [(b, lively, 1) for b in range(20, 52)]
    beats += [(b, walk[1:], .9) for b in (55, 59)] + [(b, lively, 1.12) for b in range(60, 68)] + [(b, walk, .7) for b in (68, 69)]
    p.beat(sorted((b * 6 + at, k, v * f) for b, hits, f in beats for at, k, v in hits), -9.5, -.06)
    return p.finish()


def morning():
    """The hills at dawn. The tune is there, but in pieces, like shapes in mist that has not lifted."""
    p = Piece('02-before-the-mist-lifts-morning', 'Before the Mist Lifts (morning)', 48, (4, 4), 13, -20, 3.2)
    tune = [(2, 'A5', .50), (5, 'E6', .56), (8, 'D6', .50), (12, 'G5', .46), (22, 'A5', .44), (24, 'B5', .42), (26, 'G5', .42), (29, 'E5', .46),
            (33, 'D5', .44), (45, 'B5', .48), (48, 'G6', .50), (51, 'F#6', .46), (55, 'D6', .44), (62, 'E6', .42), (64, 'D6', .40), (66, 'B5', .42),
            (70, 'A5', .44), (81, 'A5', .44), (84, 'E6', .48), (87, 'D6', .44), (91, 'G5', .42)]
    under = [(0, 'G4', .34), (8, 'B4', .30), (16, 'D5', .26), (20, 'C5', .32), (29, 'G4', .30), (36, 'A4', .26), (43, 'E4', .34), (51, 'D5', .28),
             (60, 'C5', .32), (70, 'D5', .28), (74, 'F#5', .24), (79, 'A4', .32), (87, 'B4', .28), (94, 'D5', .26), (98, 'G5', .24)]
    # the grid is in eighths but nothing sits on it exactly
    drift = np.random.default_rng(7)
    p.strings([(max(0, a + drift.uniform(-.12, .12)), a + 11, 0, midi(m), v) for a, m, v in sorted(tune + under)], 0, 0, -5, .012, 'Harp harmonics', HARP, 46)
    return p.finish()


def afternoon():
    """The hills after noon. The town's guitar with half its notes left out, humming a little of the tune to itself."""
    p = Piece('03-long-afternoon', 'Long Afternoon (afternoon)', 126, (6, 8), 48, -20, 1.6)
    sparse = ['b--2-3', 'b-3--1', 'b--3-2', 'b--1--']
    plan = rows(VIEW_CHORDS, sparse) + rows(ROOTS_CHORDS, ['b-3--2', 'b--p--']) + rows(VIEW_CHORDS, sparse)
    p.strings(picking(plan, lambda bar: .95), 0, -.12)
    hum = "A4:2 E5:4 | D5:3 G4:3 | r:6 | D4:6 | A4:2 E5:4 | D5:3 B4:3 | r:6 | A4:6 | B4:2 G5:4 | F#5:3 D5:3 | r:6 | A4:6 | A4:2 E5:4 | D5:3 G4:3 | r:6 | G4:6"
    low = "r:6 | E4:3 B4:3 | r:6 | E5:6 | r:6 | E4:3 G4:3 | r:6 | A4:6 | r:6 | C4:3 E4:3 | r:6 | A4:6 | r:6 | E4:3 B4:3 | r:6 | B4:6"
    p.tune(line(hum, 6) + line(low, 6, 16) + line(hum, 6, 32), -.5, .16, .52)
    return p.finish()


def sunset():
    """The flock going home. The whole tune at half speed on one whistle, with nothing else. Also played once, not looped, for the ending."""
    p = Piece('04-the-way-home-sunset', 'The Way Home (sunset, and the ending)', 63, (6, 8), 18, -19, 2.3)
    slow = ("A4:2 E5:4' | D5:3 G4:3, | A4:2 B4:1 G4:2 E4:1 | D4:6, | A4:2 E5:4 | D5:3 B4:3, | C5:2 B4:1 A4:2 G4:1 | A4:6, |"
            "B4:2 G5:4' | F#5:3 D5:3, | E5:2 D5:1 B4:3 | A4:6, | A4:2 E5:4 | D5:3 G4:3, | E4:2 G4:1 A4:2 F#4:1 | G4:6,")
    p.sing(line(slow, 6), 0, .04, -8, .74, slow=True)
    return p.finish()


def night():
    """The hills asleep. No tune, only low strings breathing and wind in the long grass."""
    p = Piece('05-one-lantern-night', 'One Lantern (night)', 60, (4, 4), 16, -21, 2.8, tail=11)
    chords = [('E2', 'B2', 'G3'), ('C2', 'G2', 'E3'), ('G2', 'D3', 'B3'), ('D2', 'A2', 'G3')]
    notes = [(i * 32 + 2 * v, 32 - 2 * v + 5, midi(m), (.40, .34, .30)[v]) for i, c in enumerate(chords) for v, m in enumerate(c)]
    notes = [x for x in notes if x[0] != 100] + [(100, 15, midi('G3'), .30), (114, 19, midi('F#3'), .30)]  # the last chord settles
    p.bow(notes, 0, -7, 3.4, 4.6, 4, 'Low strings', 48)
    return p.finish((grass(p.loop, np.random.default_rng(12)), -7))


def ram_one():
    """The Old Ram, first phase. In the minor the tune's wide first leap turns into the uneasiest step there is.
    Every fourth bar goes silent after its first beat, so the three taps of his hoof can be heard."""
    p = Piece('06-watch-his-feet-boss-1', 'Watch His Feet (the Old Ram, phase 1)', 108, (4, 4), 24, -17, 1.3)
    walk = {'o': 'E2:1 r:1 E2:1 E2:1 r:1 G2:1 F#2:1 r:1', 'p': 'E2:1 r:1 E2:1 E2:1 r:1 A2:1 G2:1 r:1', 'q': 'E2:1 r:1 E2:1 E2:1 r:1 B2:1 C3:1 r:1',
            '.': 'E2:1 r:7', 'x': 'r:8'}
    under = line('|'.join(walk[c] for c in 'oop.' 'opo.' 'opq.' 'xxxx' 'xxxx' 'pqq.'), 8)
    p.bow([(x['at'], x['len'], x['m'], .78 if x['at'] % 8 == 0 else .60) for x in under], -5, -13, .016, .07, 3, 'Cello, short bows', short=.62)
    theme = line("F#3:4 C4:4 | B3:6 G3:2 | A3:4 F#3:4 | E3:1 r:7 | F#3:4 C4:4 | B3:4 E4:4 | D4:4 B3:4 | C4:1 r:7 |"
                 "E2:8 | E2:8 | E2:8 | E2:1 r:7 | F#2:4 C3:4 | B2:6 E2:2 | G2:4 F#2:4 | E2:1 r:7 | E3:4 F#3:4 | G3:4 A3:4 | B3:6 C4:2 | B3:1 r:7", 8, 4)
    p.bow([(x['at'], x['len'], x['m'], .40 if x['m'] == 40 and x['len'] == 8 else .74) for x in theme], 0, -11, .055, .16, 2, 'Cello, tune')
    hits = []
    for bar in range(24):
        f = {3: .75}.get(bar // 4, 1)
        hits += [(bar * 8, 'low', .85 * f)] if bar % 4 == 3 else [(bar * 8 + a, k, v * f) for a, k, v in
                 [(0, 'low', .72), (2, 'tap', .24), (3, 'tap', .30), (4, 'low', .50), (6, 'tap', .24), (7, 'tap', .32)]]
    p.beat(hits, -4, .05, -12)
    return p.finish()


def ram_two():
    """The Old Ram, second phase. The low drum lands once for every step he takes, so running on the beat keeps you level with him.
    Over it, the whole of the town's tune in the minor."""
    p = Piece('07-run-with-him-boss-2', 'Run With Him (the Old Ram, phase 2)', 120, (4, 4), 32, -16, 1.8)
    tune = ("F#3:2 C4:6 | B3:4 E3:4 | F#3:2 G3:2 E3:2 C3:2 | B2:8 | F#3:2 C4:6 | B3:4 G3:4 | A3:3 G3:1 F#3:4 | F#3:8 |"
            "G3:2 E4:6 | D4:4 B3:4 | C4:3 B3:1 G3:4 | F#3:8 | F#3:2 C4:6 | B3:4 E3:4 | C3:2 E3:2 F#3:2 D#3:2 | E3:8")
    end = "G3:2 E4:6 | D4:4 B3:4 | C4:3 B3:1 G3:4 | F#3:8 | F#3:2 C4:6 | B3:4 E3:4 | F#3:4 D#3:4 | E3:8"
    p.bow([(x['at'], x['len'], x['m'], .82) for x in line(tune, 8, 4) + line(end, 8, 24)], 0, -11, .045, .14, 3, 'Cello, tune')
    bass = ['E2'] * 4 + ['A2', 'G2', 'C3', 'B2', 'C3', 'B2', 'A2', 'B2', 'E2', 'G2', 'C3', 'B2', 'A2', 'G2', 'C3', 'E2'] + ['x'] * 4 + ['E2', 'G2', 'C3', 'B2', 'A2', 'G2', 'B2', 'E2']
    run = [(b * 8 + i, 1, midi(m) + (7 if i in (2, 5) else 0), .74 if i in (0, 3, 6) else .56) for b, m in enumerate(bass) if m != 'x' for i in range(8)]
    p.bow(run, -4.5, -13, .014, .06, 3, 'Cello, short bows', short=.60)
    p.beat([(b * 8 + i * 2, 'deep', (.92, .66, .80, .66)[i]) for b in range(32) for i in range(4)], -2.5, 0, -12, 'Low drum, one hit per step')
    p.beat([(b * 8 + a, k, v * (1.15 if 20 <= b < 24 else 1)) for b in range(32) for a, k, v in
            [(3, 'tap', .22), (3.5, 'tap', .28), (4, 'low', .30), (7, 'tap', .24), (7.5, 'tap', .32)]], -7.5, .10)
    return p.finish()


PIECES = dict(town=town, morning=morning, afternoon=afternoon, sunset=sunset, night=night, boss1=ram_one, boss2=ram_two)

if __name__ == '__main__':
    for key in sys.argv[1:] or PIECES:
        PIECES[key]()
