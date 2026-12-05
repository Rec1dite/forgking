#!/usr/bin/env python3
"""Generate Forgking's chiptune music and sound effects."""

import math
import os
import random
import struct
import subprocess
import tempfile
import wave
from array import array

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "audio")
random.seed(7)

TAU = math.tau


def midi(note):
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def clamp(value, low=-1.0, high=1.0):
    return low if value < low else high if value > high else value


def add_tone(
    buf,
    start,
    duration,
    f0,
    f1=None,
    wave="sine",
    amp=0.2,
    attack=0.005,
    release=0.05,
    decay=0.0,
    vibrato=0.0,
    vibrato_rate=5.0,
    pan_random=False,
):
    start_i = int(start * SR)
    count = int(duration * SR)
    if start_i >= len(buf) or count <= 0:
        return

    count = min(count, len(buf) - start_i)
    phase = random.random() * TAU if pan_random else 0.0
    attack_i = max(1, int(attack * SR))
    release_i = max(1, int(release * SR))

    for i in range(count):
        t = i / SR
        env = min(1.0, i / attack_i) if i < attack_i else 1.0

        if decay:
            env *= math.exp(-decay * t)

        if i > count - release_i:
            env *= (count - i) / release_i

        f = f0 if f1 is None else f0 + (f1 - f0) * (i / count)
        if vibrato:
            f += vibrato * math.sin(TAU * vibrato_rate * t)

        phase += TAU * f / SR

        if wave == "square":
            v = 1.0 if math.sin(phase) >= 0 else -1.0
        elif wave == "triangle":
            v = 2.0 / math.pi * math.asin(math.sin(phase))
        elif wave == "saw":
            v = 2.0 * ((phase / TAU) % 1.0) - 1.0
        elif wave == "noise":
            v = random.uniform(-1.0, 1.0)
        else:
            v = math.sin(phase)

        buf[start_i + i] += v * env * amp


def add_note(buf, start, duration, note, **kwargs):
    add_tone(buf, start, duration, midi(note), **kwargs)


def make_buffer(duration):
    return [0.0] * int(duration * SR)


def normalize(buf, peak=0.8):
    max_value = max(abs(x) for x in buf) or 1.0
    scale = peak / max_value
    for i in range(len(buf)):
        buf[i] *= scale


def fade_edges(buf, seconds=0.005):
    count = max(1, int(seconds * SR))
    for i in range(min(count, len(buf))):
        buf[i] *= i / count
        buf[-1 - i] *= i / count


def write_wav(path, buf):
    data = array("h")
    for value in buf:
        data.append(int(clamp(value) * 32767))

    with wave.open(path, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SR)
        out.writeframes(data.tobytes())


def encode_mp3(wav_path, mp3_path, bitrate):
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", wav_path,
            "-codec:a", "libmp3lame",
            "-b:a", bitrate,
            "-ar", str(SR),
            "-ac", "1",
            mp3_path,
        ],
        check=True,
    )


def export(name, buf, bitrate="128k"):
    wav_path = os.path.join(tempfile.gettempdir(), f"forgking-{name}.wav")
    mp3_path = os.path.join(OUT, f"{name}.mp3")
    write_wav(wav_path, buf)
    encode_mp3(wav_path, mp3_path, bitrate)
    os.remove(wav_path)
    print(f"{name}.mp3")


def export_wav(name, buf):
    path = os.path.join(OUT, f"{name}.wav")
    write_wav(path, buf)
    print(f"{name}.wav")


# ---------------------------------------------------------------------------
# Music


def earth_track():
    bpm = 120
    beat = 60.0 / bpm
    bar = beat * 4
    bars = 16
    duration = bars * bar
    buf = make_buffer(duration)

    progression = [
        (36, [60, 64, 67]),  # C
        (43, [59, 62, 67]),  # G
        (45, [57, 60, 64]),  # Am
        (41, [57, 60, 65]),  # F
    ]

    melody_pattern = [0, 2, 4, 2, 5, 4, 2, 0]

    for bar_index in range(bars):
        root, chord = progression[bar_index % len(progression)]
        bar_start = bar_index * bar

        # Bass roots and fifths.
        add_note(buf, bar_start, beat * 0.9, root, wave="triangle", amp=0.28, decay=3.5, release=0.04)
        add_note(buf, bar_start + beat, beat * 0.9, root + 7, wave="triangle", amp=0.20, decay=4.5, release=0.04)
        add_note(buf, bar_start + beat * 2, beat * 0.9, root, wave="triangle", amp=0.28, decay=3.5, release=0.04)
        add_note(buf, bar_start + beat * 3, beat * 0.9, root + 7, wave="triangle", amp=0.20, decay=4.5, release=0.04)

        # Soft chord bed.
        for note in chord:
            add_note(
                buf, bar_start, bar * 0.95, note - 12,
                wave="sine", amp=0.045, attack=0.15, release=0.35, decay=0.4
            )

        # Bouncy lead.
        for step, degree in enumerate(melody_pattern):
            note = chord[degree % len(chord)] + 12
            if degree >= len(chord):
                note += 12
            add_note(
                buf, bar_start + step * beat / 2, beat * 0.42, note,
                wave="square", amp=0.10, decay=8.0, release=0.03
            )

        # Sparkle every other bar.
        if bar_index % 2 == 1:
            for step, note in enumerate([chord[0] + 24, chord[2] + 24]):
                add_note(
                    buf, bar_start + beat * (1.5 + step * 0.5), beat * 0.22, note,
                    wave="triangle", amp=0.05, decay=10, release=0.02
                )

        # Drums.
        for step in range(4):
            t = bar_start + step * beat
            if step in (0, 2):
                add_tone(buf, t, 0.12, 120, 45, wave="sine", amp=0.45, decay=14, release=0.02)
            else:
                add_tone(buf, t, 0.11, 0, wave="noise", amp=0.13, decay=20, release=0.02)
                add_tone(buf, t, 0.05, 190, 120, wave="triangle", amp=0.08, decay=15, release=0.01)

            add_tone(buf, t + beat * 0.5, 0.035, 0, wave="noise", amp=0.045, decay=40, release=0.01)

    normalize(buf, 0.75)
    fade_edges(buf, 0.006)
    return buf


def space_track():
    bpm = 90
    beat = 60.0 / bpm
    bar = beat * 4
    bars = 8
    duration = bars * bar
    buf = make_buffer(duration)

    progression = [
        (45, [57, 60, 64]),  # Am
        (41, [53, 57, 60]),  # F
        (36, [55, 59, 62]),  # G
        (48, [55, 60, 64]),  # C
    ]

    for bar_index in range(bars):
        root, chord = progression[bar_index % len(progression)]
        start = bar_index * bar

        # Long pads.
        for note in chord:
            add_note(
                buf, start, bar * 0.92, note,
                wave="sine", amp=0.075, attack=0.45, release=0.7, decay=0.25
            )
            add_note(
                buf, start, bar * 0.92, note + 12,
                wave="triangle", amp=0.025, attack=0.5, release=0.8, decay=0.2
            )

        # Low drone.
        add_note(
            buf, start, bar * 0.95, root - 12,
            wave="sine", amp=0.11, attack=0.3, release=0.6, decay=0.1
        )

        # Sparse arpeggio with echo.
        pattern = [0, 1, 2, 1, 2, 0, 1, 2]
        for step, degree in enumerate(pattern):
            note = chord[degree] + 12 + (12 if step % 4 == 3 else 0)
            note_start = start + step * beat / 2
            add_note(
                buf, note_start, beat * 0.45, note,
                wave="triangle", amp=0.055, decay=2.8, release=0.12
            )
            for echo, echo_amp in ((0.333, 0.018), (0.666, 0.009)):
                if note_start + echo < duration:
                    add_note(
                        buf, note_start + echo, beat * 0.35, note,
                        wave="sine", amp=echo_amp, decay=3.5, release=0.12
                    )

        # Occasional high shimmer.
        if bar_index % 2 == 0:
            shimmer = chord[bar_index % len(chord)] + 24
            add_note(
                buf, start + beat * 2.5, beat * 0.7, shimmer,
                wave="sine", amp=0.022, attack=0.2, release=0.3, decay=1.5
            )

    # Gentle noise wash.
    for i in range(0, len(buf), int(bar * SR)):
        add_tone(
            buf, i / SR, bar * 0.9, 0,
            wave="noise", amp=0.008, attack=0.6, release=0.6, decay=0.1
        )

    normalize(buf, 0.7)
    fade_edges(buf, 0.01)
    return buf


def heaven_track():
    bpm = 76
    beat = 60.0 / bpm
    bar = beat * 4
    bars = 8
    duration = bars * bar
    buf = make_buffer(duration)

    progression = [
        (48, [60, 64, 67, 71]),  # Cmaj7
        (43, [59, 62, 67, 71]),  # G
        (45, [57, 60, 64, 67]),  # Am7
        (41, [53, 57, 60, 64]),  # Fmaj7
    ]

    # Slow drone bed. The tonic runs underneath the whole track and a second
    # layer changes only once at the halfway point, so it swells instead of
    # restarting on every bar.
    add_note(
        buf, 0, duration, 36,
        wave="sine", amp=0.070,
        attack=2.2, release=2.8, decay=0.0
    )
    add_tone(
        buf, 0, duration, midi(36) * 1.0015,
        wave="sine", amp=0.018,
        attack=3.0, release=3.0
    )
    add_note(
        buf, 0, bar * 4, 43,
        wave="sine", amp=0.026,
        attack=2.8, release=2.4, decay=0.0
    )
    add_note(
        buf, bar * 4, bar * 4, 40,
        wave="sine", amp=0.026,
        attack=2.8, release=2.4, decay=0.0
    )

    for bar_index in range(bars):
        root, chord = progression[bar_index % len(progression)]
        start = bar_index * bar

        # Warm, slow pads with a shimmering octave above.
        for note in chord:
            add_note(
                buf, start, bar * 0.95, note,
                wave="sine", amp=0.058,
                attack=0.55, release=0.85, decay=0.16
            )
            add_note(
                buf, start, bar * 0.92, note + 12,
                wave="triangle", amp=0.018,
                attack=0.65, release=0.9, decay=0.14
            )

        # Harp-like arpeggio, with a quiet echo.
        pattern = [0, 2, 1, 3, 2, 1, 3, 2]
        for step, degree in enumerate(pattern):
            note = chord[degree % len(chord)] + 12
            if step % 4 == 3:
                note += 12
            note_start = start + step * beat / 2
            add_note(
                buf, note_start, beat * 0.62, note,
                wave="sine", amp=0.050,
                attack=0.01, decay=2.2, release=0.2
            )
            echo_at = note_start + beat * 0.33
            if echo_at < duration:
                add_note(
                    buf, echo_at, beat * 0.5, note,
                    wave="sine", amp=0.014,
                    attack=0.02, decay=3.2, release=0.2
                )

        # A gentle bell melody drifting above the arpeggio.
        melody = [
            (0.0, chord[2] + 24),
            (1.5, chord[1] + 24),
            (2.5, chord[3] + 24),
        ]
        for offset, note in melody:
            add_note(
                buf, start + beat * offset, beat * 1.1, note,
                wave="sine", amp=0.034,
                attack=0.08, decay=1.4, release=0.5,
                vibrato=1.5, vibrato_rate=4.2
            )

        # A soft halo of high notes every other bar.
        if bar_index % 2 == 0:
            for i, note in enumerate([chord[0] + 36, chord[2] + 36]):
                add_note(
                    buf, start + beat * (2.0 + i*0.5), beat * 1.4, note,
                    wave="sine", amp=0.012,
                    attack=0.2, decay=1.0, release=0.6
                )

    # Barely-there airy wash.
    for i in range(0, len(buf), int(bar * SR)):
        add_tone(
            buf, i / SR, bar * 0.92, 0,
            wave="noise", amp=0.005,
            attack=0.7, release=0.7, decay=0.08
        )

    normalize(buf, 0.68)
    fade_edges(buf, 0.012)
    return buf


# ---------------------------------------------------------------------------
# Sound effects


def make_jump(name, high=False):
    buf = make_buffer(0.28 if not high else 0.24)
    base = 340 if not high else 500

    # Soft sine-led pitch bend with a little vibrato for a cartoon "boing".
    add_tone(
        buf, 0, 0.24 if not high else 0.20,
        base * 1.6, base * 0.85,
        wave="sine", amp=0.30,
        attack=0.008, decay=4.5, release=0.07,
        vibrato=base * 0.22, vibrato_rate=17
    )
    add_tone(
        buf, 0.01, 0.20 if not high else 0.17,
        base * 0.8, base * 0.5,
        wave="triangle", amp=0.08,
        attack=0.01, decay=6, release=0.06,
        vibrato=base * 0.08, vibrato_rate=19
    )
    normalize(buf, 0.72)
    return buf


def make_land():
    buf = make_buffer(0.16)
    add_tone(buf, 0, 0.10, 140, 65, "sine", 0.30, decay=18, release=0.03)
    add_tone(buf, 0, 0.06, 0, wave="noise", amp=0.08, decay=25, release=0.02)
    normalize(buf, 0.7)
    return buf


def make_hurt():
    buf = make_buffer(0.42)
    add_tone(buf, 0, 0.36, 520, 80, "saw", 0.32, decay=3.5, release=0.08, vibrato=25, vibrato_rate=18)
    add_tone(buf, 0, 0.18, 0, wave="noise", amp=0.12, decay=10, release=0.05)
    normalize(buf, 0.8)
    return buf


def make_enemy_death():
    buf = make_buffer(0.55)
    add_tone(buf, 0, 0.46, 700, 90, "square", 0.22, decay=4, release=0.1)
    add_tone(buf, 0, 0.42, 0, wave="noise", amp=0.16, decay=5, release=0.12)
    normalize(buf, 0.8)
    return buf


def make_game_over():
    buf = make_buffer(1.35)
    notes = [72, 67, 63, 60]
    for i, note in enumerate(notes):
        add_note(buf, i * 0.26, 0.24, note, wave="square", amp=0.18, decay=4, release=0.06)
        add_note(buf, i * 0.26, 0.24, note - 12, wave="triangle", amp=0.08, decay=4, release=0.06)
    add_note(buf, 1.05, 0.28, 48, wave="triangle", amp=0.12, decay=2, release=0.08)
    normalize(buf, 0.75)
    return buf


def make_life():
    buf = make_buffer(0.55)
    for i, note in enumerate([76, 81, 84]):
        add_note(buf, i * 0.12, 0.30, note, wave="sine", amp=0.18, decay=4, release=0.1)
        add_note(buf, i * 0.12, 0.20, note + 12, wave="triangle", amp=0.05, decay=6, release=0.08)
    normalize(buf, 0.75)
    return buf


def make_barrier():
    buf = make_buffer(0.48)
    add_tone(buf, 0, 0.42, 1250, 850, "sine", 0.22, decay=6, release=0.12, vibrato=40, vibrato_rate=22)
    add_tone(buf, 0, 0.20, 0, wave="noise", amp=0.06, decay=12, release=0.05)
    normalize(buf, 0.75)
    return buf


def make_invincible():
    buf = make_buffer(0.72)
    for i, note in enumerate([72, 76, 79, 84, 88]):
        add_note(buf, i * 0.09, 0.32, note, wave="square", amp=0.13, decay=3.5, release=0.1)
        add_note(buf, i * 0.09, 0.26, note + 12, wave="sine", amp=0.05, decay=5, release=0.08)
    normalize(buf, 0.75)
    return buf


def make_jump_powerup():
    buf = make_buffer(0.52)
    for i, note in enumerate([67, 71, 74, 79]):
        add_note(buf, i * 0.10, 0.28, note, wave="triangle", amp=0.16, decay=4, release=0.08)
        add_note(buf, i * 0.10, 0.22, note + 12, wave="square", amp=0.06, decay=5, release=0.06)
    normalize(buf, 0.75)
    return buf


def make_jetpack():
    buf = make_buffer(0.65)
    add_tone(buf, 0, 0.55, 0, wave="noise", amp=0.20, attack=0.02, decay=3, release=0.1)
    add_tone(buf, 0, 0.50, 90, 55, "saw", amp=0.14, decay=3, release=0.12)
    add_note(buf, 0.05, 0.25, 72, wave="square", amp=0.06, decay=5, release=0.06)
    normalize(buf, 0.8)
    return buf


def make_trajectory():
    buf = make_buffer(0.62)
    add_tone(buf, 0, 0.55, 420, 1320, "triangle", 0.18, decay=2.5, release=0.12, vibrato=30, vibrato_rate=16)
    add_tone(buf, 0.06, 0.42, 620, 1620, "sine", 0.08, decay=3, release=0.1)
    normalize(buf, 0.75)
    return buf


def make_jetpack_loop():
    loop_samples = int(1.0 * SR)
    fade_samples = int(0.15 * SR)
    total_samples = loop_samples + fade_samples
    total_seconds = total_samples / SR
    buf = [0.0] * total_samples

    # Continuous exhaust noise and low rumble.
    add_tone(buf, 0, total_seconds, 0, wave="noise", amp=0.20, attack=0.01, release=0.0)
    add_tone(buf, 0, total_seconds, 76, 68, "saw", amp=0.10, attack=0.01, release=0.0)
    add_tone(buf, 0, total_seconds, 42, 38, "sine", amp=0.06, attack=0.01, release=0.0)

    # Blend the generated tail into the loop head. This makes the buffer
    # genuinely periodic instead of fading out at the end.
    out = buf[:loop_samples]

    for i in range(fade_samples):
        blend = i / fade_samples
        out[i] = buf[i] * blend + buf[loop_samples + i] * (1 - blend)

    normalize(out, 0.8)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)

    export("earth", earth_track(), "112k")
    export("space", space_track(), "112k")

    # Heaven is generated with the same deterministic noise state, then the
    # state is restored so the existing sound effects stay byte-stable.
    noise_state = random.getstate()
    export("heaven", heaven_track(), "112k")
    random.setstate(noise_state)

    export("jump", make_jump("jump"), "128k")
    export("double-jump", make_jump("double", high=True), "128k")
    export("land", make_land(), "128k")
    export("hurt", make_hurt(), "128k")
    export("enemy-death", make_enemy_death(), "128k")
    export("game-over", make_game_over(), "128k")
    export("life", make_life(), "128k")
    export("barrier", make_barrier(), "128k")
    export("invincible", make_invincible(), "128k")
    export("jump-powerup", make_jump_powerup(), "128k")
    export("jetpack", make_jetpack(), "128k")
    export("trajectory", make_trajectory(), "128k")
    export_wav("jetpack-loop", make_jetpack_loop())

    old_loop = os.path.join(OUT, "jetpack-loop.mp3")
    if os.path.exists(old_loop):
        os.remove(old_loop)


if __name__ == "__main__":
    main()
