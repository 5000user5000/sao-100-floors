#!/usr/bin/env python3
"""Compose the four original Floor 3 cues as MIDI (CC BY-SA 4.0 music, MIT code).

Re-render to OGG with any General MIDI SoundFont, e.g.:
  fluidsynth -ni -F out.wav -r 44100 default-GM.sf2 01-zumfut-heartbeat.mid
  ffmpeg -i out.wav -c:a libvorbis -q:a 4 01-zumfut-heartbeat.ogg
Requires: pip install mido
"""
from pathlib import Path

import mido

TPB = 480
OUT = Path(__file__).resolve().parent

# General MIDI programs (0-indexed)
FLUTE, OBOE, CLARINET, BASSOON = 73, 68, 71, 70
HARP, PIZZ, STRINGS, CONTRABASS, VIOLA = 46, 45, 48, 43, 41
HORN, TROMBONE, TIMPANI, GLOCK = 60, 57, 47, 9
DRUM_CH = 9
LOW_WOOD, KICK, LOW_TOM = 77, 36, 41


class Song:
    def __init__(self):
        self.tracks = {}  # name -> (channel, program, [events])
        self.tempos = []  # (beat, bpm)
        self.meters = []  # (beat, num, den)

    def track(self, name, ch, program):
        self.tracks.setdefault(name, (ch, program, []))
        return self.tracks[name][2]

    def note(self, name, beat, dur, pitch, vel):
        self.tracks[name][2].append(("note", beat, dur, pitch, vel))

    def cc(self, name, beat, ctrl, val):
        self.tracks[name][2].append(("cc", beat, ctrl, val))

    def save(self, path):
        mid = mido.MidiFile(type=1, ticks_per_beat=TPB)
        meta = mido.MidiTrack()
        evs = [(b, mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(t))) for b, t in self.tempos]
        evs += [(b, mido.MetaMessage("time_signature", numerator=n, denominator=d)) for b, n, d in self.meters]
        _flush(meta, evs)
        mid.tracks.append(meta)
        for name, (ch, prog, events) in self.tracks.items():
            tr = mido.MidiTrack()
            tr.append(mido.MetaMessage("track_name", name=name))
            msgs = []
            if ch != DRUM_CH:
                msgs.append((0, mido.Message("program_change", channel=ch, program=prog)))
            for ev in events:
                if ev[0] == "note":
                    _, b, d, p, v = ev
                    msgs.append((b, mido.Message("note_on", channel=ch, note=p, velocity=max(1, min(127, v)))))
                    msgs.append((b + d * 0.98, mido.Message("note_off", channel=ch, note=p, velocity=0)))
                else:
                    _, b, c, v = ev
                    msgs.append((b, mido.Message("control_change", channel=ch, control=c, value=v)))
            _flush(tr, msgs)
            mid.tracks.append(tr)
        mid.save(path)


def _flush(track, timed):
    # note_off before note_on at equal times
    timed.sort(key=lambda x: (x[0], 0 if getattr(x[1], "type", "") == "note_off" else 1))
    last = 0
    for beat, msg in timed:
        tick = int(round(beat * TPB))
        track.append(msg.copy(time=tick - last))
        last = tick


def triad(root, quality):
    third = 3 if quality == "m" else 4
    return [root, root + third, root + 7]


def play_line(song, name, start, line, vel, transpose=0):
    b = start
    for pitch, dur in line:
        if pitch is not None:
            song.note(name, b, dur, pitch + transpose, vel)
        b += dur
    return b


# ---------------------------------------------------------------- 01 town
def zumfut_heartbeat():
    s = Song()
    s.tempos = [(0, 76)]
    s.meters = [(0, 3, 4)]
    for n, ch, p in [("flute", 0, FLUTE), ("harp", 1, HARP), ("bass", 2, PIZZ)]:
        s.track(n, ch, p)
    s.track("wood", DRUM_CH, 0)
    F, C, Dm, Bb, Am, Gm = (53, ""), (48, ""), (50, "m"), (46, ""), (45, "m"), (43, "m")
    A = [(69, 2), (72, 1), (77, 2), (76, 1), (74, 3), (72, 2), (69, 1),
         (70, 2), (74, 1), (72, 2), (70, 1), (69, 1), (67, 1), (69, 1), (72, 3)]
    A2 = [(69, 2), (72, 1), (77, 2), (79, 1), (81, 2), (79, 1), (77, 3),
          (74, 2), (77, 1), (76, 2), (74, 1), (72, 1), (70, 1), (67, 1), (65, 3)]
    B = [(74, 2), (77, 1), (76, 1), (74, 1), (72, 1), (70, 3), (72, 2), (74, 1),
         (72, 3), (69, 2), (72, 1), (77, 2), (76, 1), (74, 1), (72, 1), (70, 1)]
    chords_A = [F, C, Dm, F, Bb, C, F, C]
    chords_A2 = [F, C, F, F, Bb, C, Gm, F]
    chords_B = [Dm, C, Bb, F, Am, Dm, Bb, C]
    intro = 2
    sections = [(None, [F, F])] + [(A, chords_A), (A2, chords_A2), (B, chords_B), (A2, chords_A2)]
    bar = 0
    for line, chords in sections:
        if line:
            play_line(s, "flute", bar * 3, line, 78)
        for i, (root, q) in enumerate(chords):
            b0 = (bar + i) * 3
            r, t, f = triad(root, q)
            for k, p in enumerate([r, f, r + 12, t + 12, r + 12, f]):
                s.note("harp", b0 + k * 0.5, 0.9, p + 12, 52 if k else 62)
            s.note("bass", b0, 1.5, r - 12 if r > 47 else r, 70)
            s.note("bass", b0 + 2, 1, f - 12 if f > 52 else f, 55)
            s.note("wood", b0, 0.25, LOW_WOOD, 58)  # lub
            s.note("wood", b0 + 0.5, 0.25, LOW_WOOD, 38)  # dub
        bar += len(chords)
    # final resolution
    s.note("flute", bar * 3, 3, 77, 70)
    for p in triad(53, ""):
        s.note("harp", bar * 3, 3, p + 12, 50)
    s.note("bass", bar * 3, 3, 41, 60)
    s.save(OUT / "01-zumfut-heartbeat.mid")


# ---------------------------------------------------------------- 02 mist
def mist_listens():
    s = Song()
    s.tempos = [(0, 52)]
    s.meters = [(0, 4, 4)]
    s.track("pad", 0, STRINGS)
    s.track("bassclar", 1, CLARINET)
    s.track("glock", 2, GLOCK)
    # D phrygian harmony, 2 bars each
    prog = [(50, "m"), (51, ""), (50, "m"), (48, "m"), (46, ""), (51, ""), (43, "m"), (50, "m"), (50, "m")]
    clar = [(50, 6), (51, 2), (53, 4), (50, 4), (None, 2), (48, 3), (46, 3), (51, 4), (50, 4),
            (43, 4), (46, 2), (50, 10)]
    clear_bars = range(8, 11)  # "battle" stirs the fog: brighter, wider
    for i, (root, q) in enumerate(prog):
        b0 = i * 8
        r, t, f = triad(root, q)
        voices = [r + 12, t + 12, f + 12]
        if any(b0 // 4 == cb for cb in clear_bars) or any((b0 + 4) // 4 == cb for cb in clear_bars):
            voices += [r + 24, t + 24]
        for p in voices:
            s.note("pad", b0, 8, p, 50)
        # expression swell: fog breathes in, swallows the top
        for k in range(17):
            frac = k / 16
            depth = 1 - abs(frac - 0.4) * 1.4
            s.cc("pad", b0 + frac * 8, 11, int(45 + 60 * max(0.0, depth)))
    end = play_line(s, "bassclar", 4, clar, 62)
    glock_hits = [(9, 86), (21, 81), (33, 87), (34, 86), (35, 84), (36, 86), (41, 81), (55, 86), (66, 74)]
    for beat, p in glock_hits:
        s.note("glock", beat, 2, p, 40 if 32 <= beat <= 44 else 26)
    s.save(OUT / "02-mist-listens.mid")
    return end


# ---------------------------------------------------------------- 03 elf war
def black_and_white():
    s = Song()
    s.tempos = [(0, 88)]
    s.meters = [(0, 4, 4)]
    s.track("viola", 0, VIOLA)
    s.track("lowflute", 1, FLUTE)
    s.track("oboe", 2, OBOE)
    s.track("harp", 3, HARP)
    s.track("cbass", 4, CONTRABASS)
    s.track("timp", 5, TIMPANI)
    dark = [(60, 1), (63, 1), (67, 2), (68, 1.5), (67, 0.5), (65, 1), (63, 1),
            (62, 2), (63, 1), (60, 1), (55, 3), (None, 1),
            (60, 1), (63, 1), (67, 2), (72, 2), (70, 1), (68, 1),
            (67, 2), (65, 1), (62, 1), (60, 4)]
    light = [(76, 1), (79, 1), (84, 2), (83, 1), (81, 1), (79, 2),
             (77, 1), (79, 1), (81, 1), (83, 1), (84, 3), (None, 1),
             (76, 1), (79, 1), (84, 2), (86, 2), (84, 1), (83, 1),
             (81, 2), (79, 1), (77, 1), (76, 4)]
    # A: dark motif alone (C minor)
    play_line(s, "viola", 0, dark, 80)
    play_line(s, "lowflute", 0, dark, 46, transpose=12)
    for bar, root in enumerate([48, 44, 43, 48, 48, 44, 43, 48]):
        s.note("cbass", bar * 4, 4, root - 12 + 12, 62)
        s.note("timp", bar * 4, 0.5, 43 if bar % 2 else 48, 50)
    # B: light motif alone (C major)
    play_line(s, "oboe", 32, light, 82)
    for bar, (root, q) in enumerate([(48, ""), (53, ""), (55, ""), (48, ""), (48, ""), (53, ""), (55, ""), (48, "")]):
        r, t, f = triad(root, q)
        for k, p in enumerate([r, t, f, r + 12, f, t, r + 12, t + 12]):
            s.note("harp", 32 + bar * 4 + k * 0.5, 1, p + 12, 50)
        s.note("cbass", 32 + bar * 4, 4, root - 12, 55)
    # C: both at once, the choice; ends on an open fifth (no third)
    play_line(s, "viola", 64, dark, 74)
    play_line(s, "oboe", 64, light, 74)
    for bar in range(8):
        s.note("cbass", 64 + bar * 4, 4, 36, 60)
        s.note("timp", 64 + bar * 4, 0.5, 36 + 7 * (bar % 2), 48 + bar * 3)
    for p in (48, 55, 60, 67, 72):
        s.note("harp", 96, 4, p, 55)
    s.note("viola", 96, 4, 55, 60)
    s.note("oboe", 96, 4, 72, 60)
    s.note("cbass", 96, 4, 36, 60)
    s.save(OUT / "03-black-and-white.mid")


# ---------------------------------------------------------------- 04 boss
def withered_root_hall():
    s = Song()
    s.meters = [(0, 4, 4)]
    s.track("strings", 0, STRINGS)
    s.track("cbass", 1, CONTRABASS)
    s.track("ww_clar", 2, CLARINET)
    s.track("ww_oboe", 3, OBOE)
    s.track("ww_bsn", 4, BASSOON)
    s.track("horn", 5, HORN)
    s.track("trombone", 6, TROMBONE)
    s.track("timp", 7, TIMPANI)
    s.track("flute", 8, FLUTE)
    s.track("drums", DRUM_CH, 0)
    s.track("drip", 10, GLOCK)
    ost = [55, 55, 58, 55, 62, 55, 58, 57]  # G minor ostinato, eighths
    b = 0
    # Phase 1: 128 BPM, the beta-familiar treant
    s.tempos.append((0, 128))
    for bar in range(12):
        for k, p in enumerate(ost):
            s.note("strings", b + k * 0.5, 0.35, p, 84 if k % 4 == 0 else 66)
        s.note("cbass", b, 2, 43, 72)
        s.note("cbass", b + 2, 2, 43 if bar % 4 < 2 else 46, 66)
        s.note("drums", b, 0.5, KICK, 92)
        s.note("drums", b + 2, 0.5, KICK, 80)
        if bar % 2:
            s.note("timp", b + 3, 0.5, 43, 70)
        b += 4
    # The inhale: 1.5 s where everything drains away (telegraph of the poison mist)
    for k, p in enumerate(ost):
        s.note("strings", b + k * 0.5, 0.35, p, 60 - k * 7)
    s.note("drums", b, 0.5, LOW_TOM, 50)
    b += 4
    b += 3.2  # ~1.5 s of near silence at 128 BPM
    # Phase 2: the poison the beta never had, detuned woodwinds and clusters
    for bar in range(8):
        for name, notes in (("ww_clar", [55, 56]), ("ww_oboe", [61, 62]), ("ww_bsn", [43, 49])):
            for p in notes:
                s.note(name, b, 2, p + (1 if bar % 2 and name == "ww_oboe" else 0), 70)
                s.note(name, b + 2, 2, p - (1 if bar % 2 else 0), 62)
        for k in range(8):
            for p in (55, 56, 61):
                s.note("strings", b + k * 0.5, 0.25, p + 12 * (k % 2), 58)
        s.note("drums", b, 0.5, KICK, 96)
        s.note("timp", b + 2, 1, 44, 80)
        b += 4
    # Phase 3: 140 BPM, the town motif returns in minor on brass
    s.tempos.append((b, 140))
    motif = [(70, 1), (74, 1), (79, 2), (78, 1), (75, 1), (74, 2),
             (72, 1), (75, 1), (74, 1), (72, 1), (70, 2), (67, 2),
             (70, 1), (74, 1), (79, 2), (81, 2), (79, 1), (78, 1),
             (79, 4), (None, 4)]
    play_line(s, "horn", b, motif, 92, transpose=-12)
    play_line(s, "trombone", b, motif, 70, transpose=-24)
    for bar in range(10):
        for k, p in enumerate(ost):
            s.note("strings", b + k * 0.5, 0.3, p + 12, 80 if k % 4 == 0 else 64)
        s.note("cbass", b, 4, 43, 74)
        for kb in (0, 1.5, 2, 3):
            s.note("drums", b + kb, 0.5, KICK, 100 if kb == 0 else 78)
        s.note("timp", b, 0.5, 43, 84)
        b += 4
    # Victory: everything stops, one long flute note and dripping water
    s.tempos.append((b, 76))
    b += 1
    play_line(s, "flute", b, [(69, 1), (72, 1), (77, 6)], 64)
    for off, p in ((1.5, 96), (4.0, 91), (6.5, 98)):
        s.note("drip", b + off, 0.5, p - 12, 30)
    s.save(OUT / "04-withered-root-hall.mid")


if __name__ == "__main__":
    zumfut_heartbeat()
    mist_listens()
    black_and_white()
    withered_root_hall()
    print("wrote", sorted(p.name for p in OUT.glob("*.mid")))
