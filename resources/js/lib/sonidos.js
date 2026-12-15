// Sonidos de la app, sintetizados con Web Audio (sin archivos ni paquetes).
// «Mensaje recibido» viene de Cue Sounds (sounds.cuedesign.space); acá queda sólo lo que ese sonido usa:
// la cadena de salida (`cadena`), el material «bubble» de `foley` y el material «soft» de `cue2`.

/** La salida: calidez, techo suave, saturación leve, dos reflejos cercanos y una sala corta. */
function cadena(c) {
    const warm = c.createBiquadFilter();
    warm.type = 'lowshelf';
    warm.frequency.value = 220;
    warm.gain.value = 3;
    const tame = c.createBiquadFilter();
    tame.type = 'highshelf';
    tame.frequency.value = 5500;
    tame.gain.value = -6;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 11000;
    lp.Q.value = 0.5;
    const sat = c.createWaveShaper(),
        N = 1024,
        cv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
        const x = (i / (N - 1)) * 2 - 1;
        cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
    }
    sat.curve = cv;
    sat.oversample = '2x';
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    const v = c.createGain();
    v.gain.value = 0.9;
    const dry = c.createGain(),
        mix = c.createGain();
    dry.connect(warm).connect(tame).connect(lp).connect(sat).connect(mix);
    [
        [0.011, 0.7, 0.2],
        [0.019, -0.7, 0.16],
    ].forEach(([d, p, g]) => {
        const dl = c.createDelay(0.05),
            gg = c.createGain(),
            pn = c.createStereoPanner(),
            f = c.createBiquadFilter();
        dl.delayTime.value = d;
        gg.gain.value = g;
        pn.pan.value = p;
        f.type = 'lowpass';
        f.frequency.value = 3500;
        sat.connect(dl).connect(f).connect(gg).connect(pn).connect(mix);
    });
    const verb = c.createConvolver(),
        sr = c.sampleRate,
        len = Math.floor(sr * 1.1),
        ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let s = 3 + ch * 7;
        for (let i = 0; i < len; i++) {
            s = (s * 16807) % 2147483647;
            d[i] = ((s / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 4) * (i < sr * 0.015 ? i / (sr * 0.015) : 1);
        }
    }
    verb.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.2;
    const dark = c.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 3200;
    sat.connect(dark).connect(verb).connect(wet).connect(mix);
    mix.connect(comp).connect(v).connect(c.destination);
    dry.wet = wet;
    dry.vol = v;
    return dry;
}

/*
 * foley(): the modal material models and the renderer are adapted from the jiggicons runtime (src/engine/library-sfx.mjs),
 * MIT License, Copyright (c) 2026 Adrian Abelarde.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice
 * and this permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
function foley(x, o, t, strikes, r = 1, seed = 1) {
    const TAU = 2 * Math.PI,
        rate = x.sampleRate;
    const glide = (u, a, b, k) => TAU * (b * u + (a - b) * k * (1 - Math.exp(-u / k)));
    const M = {
        bubble: [
            0.002,
            0.55,
            0.18,
            0.8,
            (u, n, p) => {
                const ph = glide(u, 530 * p, 560 * p, 0.02);
                return Math.exp(-u / 0.045) * (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) + 0.14 * n * Math.exp(-u / 0.002);
            },
        ],
    };
    const end = Math.max(...strikes.map(([m, at]) => at + M[m][2]));
    const buf = x.createBuffer(1, Math.ceil((end + 0.06) * rate), rate),
        d = buf.getChannelData(0);
    strikes.forEach(([m, at, v = 1, p = 1], k) => {
        const [attack, texture, tail, level, voice] = M[m];
        let st = (seed + 4821 * (k + 1)) >>> 0;
        const rand = () => {
            st = (st + 0x6d2b79f5) >>> 0;
            let z = st;
            z = Math.imul(z ^ (z >>> 15), z | 1);
            z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
            return (((z ^ (z >>> 14)) >>> 0) / 4294967296) * 2 - 1;
        };
        const pitch = Math.min(1.26, Math.max(0.8, Math.pow(p, 0.55))) * r,
            a = Math.round(at * rate),
            b = Math.min(d.length, a + Math.ceil(tail * rate));
        let c = 0;
        for (let i = a; i < b; i++) {
            const u = (i - a) / rate;
            c += texture * (rand() - c);
            d[i] += v * level * (1 - Math.exp(-u / attack)) * voice(u, c, pitch) * Math.min(1, (b - i) / (0.015 * rate));
        }
    });
    const sm = Math.exp((-TAU * 6000) / rate);
    for (let pass = 0; pass < 2; pass++) {
        let q = 0;
        for (let i = 0; i < d.length; i++) q = d[i] = d[i] * (1 - sm) + q * sm;
    }
    const dry = d.slice(),
        dk = Math.exp((-TAU * 2500) / rate);
    for (const [ms, g] of [
        [9, 0.16],
        [15, 0.11],
        [23, 0.07],
        [31, 0.04],
    ]) {
        const off = Math.round((ms / 1000) * rate);
        let q = 0;
        for (let i = off; i < d.length; i++) {
            q = dry[i - off] * (1 - dk) + q * dk;
            d[i] += g * q;
        }
    }
    d[d.length - 1] = 0;
    const s = x.createBufferSource();
    s.buffer = buf;
    s.connect(o);
    s.start(t);
}

/**
 * Pasos con material «soft» (el `cue2` de Cue Sounds, sólo ese material):
 * - `['n', en, nota, hacia, dura, fuerza]`: un seno con su octava, que se desliza a `hacia` si viene, y un tick suave al inicio.
 * - `['s', en, desde, hasta, dura, fuerza]`: un barrido de aire filtrado que sube de `desde` a `hasta` Hz, con granitos.
 */
function suave(x, o, t, steps) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const hz = (n) => {
        const m = /^([A-G])(#?)(\d)$/.exec(n);
        return 440 * Math.pow(2, ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12);
    };
    const filt = (type, f, q = 0.7) => {
        const b = x.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        b.Q.value = q;
        return b;
    };
    // El bus: paso alto, paso bajo del material y un recorte suave (sin compresor: se comería el ataque).
    const lim = x.createGain();
    lim.gain.value = 1.4;
    const clip = x.createWaveShaper(),
        cv = new Float32Array(1025);
    for (let i = 0; i < cv.length; i++) {
        const v = i / 512 - 1,
            a = Math.abs(v);
        cv[i] = Math.sign(v) * (a < 0.65 ? a : 0.65 + 0.3 * Math.tanh((a - 0.65) / 0.3));
    }
    clip.curve = cv;
    clip.oversample = '2x';
    lim.connect(clip).connect(o);
    const hi = x.createGain();
    hi.connect(filt('highpass', 120, 0.6))
        .connect(filt('lowpass', 6500, 0.5))
        .connect(lim);
    // Una sala breve y brillante, sólo sobre 450 Hz.
    const sr = x.sampleRate,
        len = Math.floor(sr * 0.16),
        ir = x.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.03));
        [
            [0.006, 0.6],
            [0.011, -0.45],
            [0.019, 0.3],
            [0.029, -0.2],
        ].forEach(([s, g]) => {
            d[Math.floor(s * sr) + ch * 41] += g;
        });
    }
    const sala = x.createConvolver();
    sala.buffer = ir;
    const envio = x.createGain();
    envio.gain.value = 0.06;
    hi.connect(filt('highpass', 450, 0.7))
        .connect(sala)
        .connect(envio)
        .connect(lim);

    const nb = x.createBuffer(1, x.sampleRate, x.sampleRate),
        nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const env = (dest, at, a, d, g) => {
        const e = x.createGain();
        e.gain.setValueAtTime(0, at);
        e.gain.linearRampToValueAtTime(g, at + a);
        e.gain.exponentialRampToValueAtTime(1e-4, at + a + d);
        e.gain.setValueAtTime(0, at + a + d + 0.002);
        e.connect(dest);
        return e;
    };
    const osc = (dest, at, { f, to, glide = 0.08, a = 0.0012, d = 0.1, g = 0.3, drop = 0 }) => {
        if (f > 15000 || g <= 0) return;
        const v = x.createOscillator();
        v.type = 'sine';
        if (drop) {
            v.frequency.setValueAtTime(f * (1 + drop), at);
            v.frequency.exponentialRampToValueAtTime(f, at + 0.012);
        } else v.frequency.setValueAtTime(f, at);
        if (to) v.frequency.exponentialRampToValueAtTime(to, at + Math.max(0.014, glide));
        v.connect(env(dest, at, a, d, g));
        v.start(at);
        v.stop(at + a + d + 0.01);
    };
    const burst = (dest, at, { f, q = 2, d = 0.004, g = 0.3, type = 'bandpass' }) => {
        const s = x.createBufferSource();
        s.buffer = nb;
        s.connect(filt(type, clamp(f, 60, 16000), q)).connect(env(dest, at, 0.0004, d, g));
        s.start(at, Math.random() * 0.9);
        s.stop(at + d + 0.01);
    };
    const tick = (dest, at, f, g) => burst(dest, at, { f: clamp(f, 1200, 4000), q: 1.4, type: 'lowpass', d: 0.003, g: g * 0.6 });

    for (const [k, at0, ...resto] of steps) {
        const at = t + at0;
        if (k === 'n') {
            const [n, hacia, d = 0.15, g = 0.5] = resto;
            let f = hz(n),
                f2 = hacia ? hz(hacia) : 0;
            while (f < 170) {
                f *= 2;
                if (f2) f2 *= 2;
            }
            const largo = clamp(d * 0.45, 0.035, 0.18),
                gl = Math.min(d * 0.85, 0.12);
            osc(hi, at, { f, to: f2, glide: gl, d: largo, g: g * 0.7, drop: 0.012 });
            osc(hi, at, { f: f * 2, to: f2 && f2 * 2, glide: gl, d: largo * 0.35, g: g * 0.14 });
            tick(hi, at, clamp(f * 4, 2400, 6000), g * 0.45);
        } else if (k === 's') {
            const [desde, hasta, d = 0.2, g = 0.3] = resto,
                a = desde,
                b = hasta || desde,
                largo = Math.min(d, 0.42);
            const cama = x.createBufferSource();
            cama.buffer = nb;
            cama.loop = true;
            const bf = filt('bandpass', clamp(a, 60, 16000), 1.2);
            bf.frequency.exponentialRampToValueAtTime(clamp(b, 60, 16000), at + largo);
            const be = x.createGain();
            be.gain.setValueAtTime(0, at);
            be.gain.linearRampToValueAtTime(g * 0.25, at + largo * 0.3);
            be.gain.exponentialRampToValueAtTime(1e-4, at + largo);
            cama.connect(bf).connect(be).connect(hi);
            cama.start(at, Math.random() * 0.5);
            cama.stop(at + largo + 0.01);
            const granos = Math.max(3, Math.round(largo / 0.03));
            for (let i = 0; i < granos; i++) {
                const u = i / (granos - 1),
                    f = clamp(a * Math.pow(b / a, u), 700, 7000),
                    w = Math.pow(Math.sin(Math.PI * clamp(u * 0.85 + 0.12, 0, 1)), 0.8);
                burst(hi, at + u * largo * 0.9, { f, q: 4, d: 0.0028, g: g * 0.4 * w });
            }
        }
    }
}

let ctx = null;
let salida = null;

/**
 * Toca un sonido por la cadena de salida. El navegador sólo deja sonar después de que la persona
 * tocó algo en la página; antes, no suena y no falla.
 */
function tocar(ganancia, dibujar, { volumen = 0.9, sala = 0.2 } = {}) {
    try {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            salida = cadena(ctx);
        }
        if (ctx.state === 'suspended') ctx.resume();
        salida.wet.gain.value = sala;
        salida.vol.gain.value = volumen;
        const g = ctx.createGain();
        g.gain.value = ganancia;
        g.connect(salida);
        dibujar(ctx, g, ctx.currentTime + 0.005);
    } catch {
        // Sin Web Audio (o bloqueado): sin sonido.
    }
}

/**
 * «Mensaje recibido»: una burbuja y dos notas que bajan (Fa#5 → Si4).
 * @param {{ volumen?: number, sala?: number }} [opciones]
 */
export function mensajeRecibido(opciones) {
    tocar(
        0.868,
        (x, o, t) => {
            foley(x, o, t, [['bubble', 0, 0.26, 0.8]], 1, 801);
            suave(x, o, t, [
                ['n', 0.03, 'F#5', 0, 0.1, 0.3],
                ['n', 0.11, 'B4', 0, 0.32, 0.32],
            ]);
        },
        opciones,
    );
}

/**
 * «Mensaje enviado»: un soplo de aire que sube y dos notas que suben (Si4 → Re5, Fa#5), como algo que se va.
 * @param {{ volumen?: number, sala?: number }} [opciones]
 */
export function mensajeEnviado(opciones) {
    tocar(
        1.022,
        (x, o, t) =>
            suave(x, o, t, [
                ['s', 0, 900, 2200, 0.1, 0.08],
                ['n', 0.05, 'B4', 'D5', 0.06, 0.3],
                ['n', 0.1, 'F#5', 0, 0.2, 0.28],
            ]),
        opciones,
    );
}
