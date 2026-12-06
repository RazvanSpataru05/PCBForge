const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
const GOLD = '#d4a64a';
const SILVER = '#c3c7cd';
const BLACK = '#1d1d20';
const DRILL = '#111111';
const MARK = '#cfcfcf';
const MAX_CANVAS_PX = 1536;
const MIN_PX_PER_MM = 16;
const MAX_PX_PER_MM = 96;

function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
}

function shade(hex, amount) {
    const target = amount < 0 ? 0 : 255;
    const p = Math.abs(amount);
    const [r, g, b] = rgb(hex).map((c) => Math.round(c + (target - c) * p));
    return `rgb(${r},${g},${b})`;
}

function alpha(hex, a) {
    const [r, g, b] = rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
}

function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rr);
}

function slab(ctx, x, y, w, h, r, color, edge = 0.35) {
    const g = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    g.addColorStop(0, shade(color, 0.14));
    g.addColorStop(1, shade(color, -0.14));
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.lineWidth = Math.min(w, h) * 0.03 + 0.02;
    ctx.strokeStyle = shade(color, -edge);
    ctx.stroke();
}

function metal(ctx, x, y, w, h, r, color = SILVER) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, shade(color, 0.35));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, -0.3));
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.lineWidth = Math.min(w, h) * 0.025 + 0.02;
    ctx.strokeStyle = shade(color, -0.45);
    ctx.stroke();
}

function disc(ctx, x, y, r, color, light = 0.3) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, shade(color, light));
    g.addColorStop(1, shade(color, -0.2));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
}

function label(ctx, text, x, y, size, { color = MARK, maxW = Infinity, weight = 600, rot = 0 } = {}) {
    if (!text) return;
    const k = ctx.pxPerMm;
    let px = size * k;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1 / k, 1 / k);
    ctx.font = `${weight} ${px}px ${MONO}`;
    const width = ctx.measureText(text).width;
    if (width > maxW * k) {
        px *= (maxW * k) / width;
        ctx.font = `${weight} ${px}px ${MONO}`;
    }
    if (px >= 5) {
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 0);
    }
    ctx.restore();
}

function padShapes(ctx, pads, { solder = false } = {}) {
    for (const p of pads) {
        if (p.shape === 'circle') {
            const plated = !p.drill || p.drill < p.w;
            if (plated) disc(ctx, p.x, p.y, p.w / 2, GOLD, 0.35);
            else {
                ctx.strokeStyle = 'rgba(200,200,200,0.35)';
                ctx.lineWidth = 0.12;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.w / 2, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (p.drill) {
                if (solder && plated) disc(ctx, p.x, p.y, p.drill * 0.62, SILVER, 0.5);
                else {
                    ctx.fillStyle = DRILL;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (plated ? p.drill : p.w) / 2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else {
            const g = ctx.createLinearGradient(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2);
            g.addColorStop(0, shade(GOLD, 0.25));
            g.addColorStop(1, shade(GOLD, -0.12));
            ctx.fillStyle = g;
            ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        }
    }
}

function leads(ctx, pads, body, color = SILVER) {
    const hw = body.w / 2;
    const hh = body.h / 2;
    for (const p of pads) {
        if (p.shape !== 'rect') continue;
        const overX = Math.abs(p.x) + p.w / 2 - hw;
        const overY = Math.abs(p.y) + p.h / 2 - hh;
        if (overX <= 0.05 && overY <= 0.05) continue;
        if (overX >= overY) {
            const s = Math.sign(p.x);
            const outer = Math.abs(p.x) + p.w * 0.3;
            const t = p.h * 0.55;
            metal(ctx, Math.min(s * hw, s * outer), p.y - t / 2, Math.abs(outer - hw), t, 0.05, color);
        } else {
            const s = Math.sign(p.y);
            const outer = Math.abs(p.y) + p.h * 0.3;
            const t = p.w * 0.55;
            metal(ctx, p.x - t / 2, Math.min(s * hh, s * outer), t, Math.abs(outer - hh), 0.05, color);
        }
    }
}

function pinOneDot(ctx, pads, body, size) {
    const p = pads[0];
    const m = size * 1.8;
    const x = Math.max(-body.w / 2 + m, Math.min(body.w / 2 - m, p.x));
    const y = Math.max(-body.h / 2 + m, Math.min(body.h / 2 - m, p.y));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = size * 0.25;
    ctx.stroke();
}

function model(component) {
    return (component.name ?? '').split(' ')[0];
}

function resistorCode(name) {
    const m = /^([\d.]+)\s*([kM]?)\s*Ohm/i.exec(name);
    if (!m) return '';
    const value = parseFloat(m[1]) * ({ k: 1e3, M: 1e6 }[m[2]] ?? 1);
    if (value === 0) return '000';
    if (value < 10) return `R${String(value).replace('0.', '').padEnd(2, '0')}`.slice(0, 4);
    const exp = Math.floor(Math.log10(value)) - 1;
    return `${Math.round(value / 10 ** exp)}${exp}`;
}

function inductorCode(name) {
    const m = /^([\d.]+)uH/i.exec(name);
    if (!m) return '';
    const value = parseFloat(m[1]);
    if (value < 10) return m[1].replace('.', 'R').padEnd(3, '0');
    const exp = Math.floor(Math.log10(value)) - 1;
    return `${Math.round(value / 10 ** exp)}${exp}`;
}

function ledColor(name) {
    if (/red/i.test(name)) return '#ff3b30';
    if (/green/i.test(name)) return '#36d66b';
    if (/blue/i.test(name)) return '#3d7bff';
    if (/yellow/i.test(name)) return '#ffd21f';
    return '#f4f6ff';
}

function chip(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    const end = Math.min(w * 0.2, 0.7);
    slab(ctx, -w / 2, -h / 2, w, h, h * 0.08, look.body);
    metal(ctx, -w / 2, -h / 2, end, h, h * 0.06);
    metal(ctx, w / 2 - end, -h / 2, end, h, h * 0.06);
    if (look.marking && h >= 0.75) label(ctx, look.marking, 0, 0, h * 0.5, { maxW: w - end * 2.4, color: '#e4e4e4' });
}

function chipLed(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, h * 0.1, '#ece9e0', 0.2);
    ctx.fillStyle = alpha(look.lens, 0.85);
    roundRect(ctx, -w * 0.28, -h * 0.34, w * 0.56, h * 0.68, h * 0.12);
    ctx.fill();
    ctx.fillStyle = '#2fae58';
    ctx.fillRect(-w / 2 + w * 0.04, -h / 2, w * 0.07, h);
}

function smallDiode(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    leads(ctx, fp.pads, fp.body);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, h * 0.08, look.body ?? BLACK);
    ctx.fillStyle = look.band ?? '#b9b9b9';
    ctx.fillRect(-w / 2 + w * 0.1, -h / 2, w * 0.13, h);
}

function ic(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    if (!look.noLeads) leads(ctx, fp.pads, fp.body);
    const { w, h } = fp.body;
    const body = look.body ?? BLACK;
    if (look.lid) {
        metal(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.06);
        ctx.fillStyle = DRILL;
        ctx.beginPath();
        ctx.arc(w * 0.22, -h * 0.22, Math.min(w, h) * 0.07, 0, Math.PI * 2);
        ctx.fill();
        return;
    }
    slab(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.04, body);
    const size = Math.min(w, h);
    if (fp.pads.length > 3) pinOneDot(ctx, fp.pads, fp.body, Math.max(0.12, size * 0.07));
    const text = look.text ?? model(component);
    const rot = h > w * 1.4 ? -Math.PI / 2 : 0;
    const span = rot ? h : w;
    const thick = rot ? w : h;
    label(ctx, text, 0, 0, Math.min(thick * 0.24, 1.6), { maxW: span * 0.82, color: look.ink ?? '#bdbdbd', rot });
}

function dip(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    for (const p of fp.pads) {
        const s = Math.sign(p.x);
        metal(ctx, Math.min(s * w / 2, p.x), p.y - 0.28, Math.abs(p.x - s * w / 2), 0.56, 0.05);
    }
    slab(ctx, -w / 2, -h / 2, w, h, 0.3, look.body ?? BLACK);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(0, -h / 2, Math.min(0.8, w * 0.13), 0, Math.PI);
    ctx.fill();
    pinOneDot(ctx, fp.pads, fp.body, 0.3);
    if (look.switches) {
        const rows = fp.pads.length / 2;
        for (let i = 0; i < rows; i++) {
            const y = fp.pads[i * 2].y;
            ctx.fillStyle = '#7a1414';
            ctx.fillRect(-w * 0.32, y - 0.8, w * 0.64, 1.6);
            ctx.fillStyle = '#f2f2f2';
            ctx.fillRect(-w * 0.3, y - 0.65, w * 0.28, 1.3);
        }
        return;
    }
    label(ctx, model(component), 0, 0, Math.min(w * 0.22, 1.6), { maxW: h * 0.8, rot: -Math.PI / 2, color: look.ink ?? '#bdbdbd' });
}

function radialCap(ctx, fp) {
    padShapes(ctx, fp.pads);
    const r = fp.body.w / 2;
    disc(ctx, 0, 0, r, '#1c2a4a', 0.25);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.32, Math.PI * 0.32);
    ctx.arc(0, 0, r * 0.78, Math.PI * 0.32, -Math.PI * 0.32, true);
    ctx.closePath();
    ctx.fillStyle = '#9ea7bb';
    ctx.fill();
    ctx.restore();
    disc(ctx, 0, 0, r * 0.74, '#b9bec6', 0.4);
    ctx.strokeStyle = 'rgba(60,60,60,0.7)';
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, 0);
    ctx.lineTo(r * 0.45, 0);
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(0, r * 0.45);
    ctx.stroke();
}

function elecSmd(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    const c = w * 0.16;
    ctx.fillStyle = '#18181a';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + c, -h / 2);
    ctx.lineTo(w / 2, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2 + c, h / 2);
    ctx.lineTo(-w / 2, h / 2 - c);
    ctx.lineTo(-w / 2, -h / 2 + c);
    ctx.closePath();
    ctx.fill();
    const r = Math.min(w, h) * 0.46;
    disc(ctx, 0, 0, r, '#c2c6cc', 0.4);
    ctx.fillStyle = '#1b1b1d';
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.arc(r * 0.55, 0, r * 0.25, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.closePath();
    ctx.fill();
}

function inductorSmd(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.12, '#3b3b3f');
    disc(ctx, 0, 0, Math.min(w, h) * 0.36, '#4a4a4f', 0.15);
    label(ctx, look.marking, 0, 0, Math.min(w, h) * 0.26, { maxW: w * 0.6, color: '#d8d8d8' });
}

function axial(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const [a, b] = fp.pads;
    metal(ctx, a.x, -0.3, b.x - a.x, 0.6, 0.3);
    const { w, h } = fp.body;
    if (look.glass) {
        ctx.fillStyle = alpha(look.body, 0.82);
        roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
        ctx.fill();
        metal(ctx, -w * 0.25, -0.35, w * 0.5, 0.7, 0.3);
    } else {
        slab(ctx, -w / 2, -h / 2, w, h, h * 0.45, look.body);
    }
    for (const [x, color, width] of look.bands ?? []) {
        ctx.fillStyle = color;
        ctx.fillRect(-w / 2 + w * x, -h / 2 + 0.02, w * width, h - 0.04);
    }
}

function ledTht(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const r = fp.body.w / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-r * 1.1, -r * 1.1, r * 1.92, r * 2.2);
    ctx.clip();
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, shade(look.lens, 0.55));
    g.addColorStop(0.6, look.lens);
    g.addColorStop(1, shade(look.lens, -0.4));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = shade(look.lens, -0.5);
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
}

function crystal(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    if (look.can) {
        if (look.base) slab(ctx, -w / 2, -h / 2, w, h, 0.3, '#232326');
        const cw = look.base ? w * 0.86 : w;
        const ch = look.base ? h * 0.78 : h;
        metal(ctx, -cw / 2, -ch / 2, cw, ch, ch / 2);
        const freq = /([\d.]+)\s*([kM])Hz/.exec(component.name ?? '');
        if (freq) label(ctx, `${freq[1]}${freq[2]}`, 0, 0, ch * 0.32, { maxW: cw * 0.6, color: '#4a4d52' });
        return;
    }
    slab(ctx, -w / 2, -h / 2, w, h, 0.15, '#c9b089');
    metal(ctx, -w / 2 + 0.2, -h / 2 + 0.2, w - 0.4, h - 0.4, 0.3);
}

function to92(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    const r = fp.body.w / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-r, -r, r * 2, r * 1.5);
    ctx.clip();
    disc(ctx, 0, 0, r, BLACK, 0.18);
    ctx.restore();
    label(ctx, model(component), 0, -r * 0.15, r * 0.32, { maxW: r * 1.6 });
}

function to220(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    metal(ctx, -w / 2, -h / 2, w, h * 0.3, 0.1);
    ctx.fillStyle = DRILL;
    ctx.beginPath();
    ctx.arc(0, -h / 2 + h * 0.15, h * 0.1, 0, Math.PI * 2);
    ctx.fill();
    slab(ctx, -w / 2, -h / 2 + h * 0.3, w, h * 0.7, 0.1, BLACK);
    label(ctx, model(component), 0, h * 0.15, h * 0.22, { maxW: w * 0.85 });
}

function header(ctx, fp, look) {
    const cell = 2.54;
    for (const p of fp.pads) slab(ctx, p.x - cell / 2, p.y - cell / 2, cell, cell, 0.15, '#202022', 0.6);
    for (const p of fp.pads) {
        if (look.female) {
            ctx.fillStyle = '#060606';
            ctx.fillRect(p.x - 0.5, p.y - 0.5, 1.0, 1.0);
        } else {
            metal(ctx, p.x - 0.32, p.y - 0.32, 0.64, 0.64, 0.05, GOLD);
        }
    }
}

function jst(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.25, '#ede4cc', 0.25);
    ctx.fillStyle = '#d3c8aa';
    ctx.fillRect(-w / 2 + 0.4, -h / 2 + 0.3, w - 0.8, h * 0.16);
    const pitch = fp.pads.length > 1 ? Math.abs(fp.pads[1].x - fp.pads[0].x) : 2.5;
    for (const p of fp.pads) {
        ctx.fillStyle = '#9b927c';
        ctx.fillRect(p.x - pitch * 0.33, p.y - pitch * 0.33 + h * 0.08, pitch * 0.66, pitch * 0.66);
        metal(ctx, p.x - 0.32, p.y - 0.32 + h * 0.08, 0.64, 0.64, 0.05, GOLD);
    }
}

function screw(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.3, '#2c8a57');
    for (const p of fp.pads) {
        ctx.fillStyle = '#1d5c3a';
        ctx.fillRect(p.x - 1.6, h / 2 - 1.6, 3.2, 1.4);
        disc(ctx, p.x, p.y - 0.6, 1.75, SILVER, 0.45);
        ctx.strokeStyle = '#555a60';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.moveTo(p.x - 1.2, p.y - 0.6);
        ctx.lineTo(p.x + 1.2, p.y - 0.6);
        ctx.stroke();
    }
}

function boxWithMouth(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    if (look.metal) metal(ctx, -w / 2, -h / 2, w, h, look.radius ?? 0.3);
    else slab(ctx, -w / 2, -h / 2, w, h, look.radius ?? 0.3, look.body ?? BLACK);
    if (look.mouth) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        const mw = w * look.mouth;
        roundRect(ctx, -mw / 2, h / 2 - h * 0.14, mw, h * 0.1, h * 0.04);
        ctx.fill();
    }
    if (look.leds) {
        ctx.fillStyle = '#3ad16b';
        ctx.fillRect(-w / 2 + 0.6, h / 2 - 2.2, 1.8, 1.4);
        ctx.fillStyle = '#ffc928';
        ctx.fillRect(w / 2 - 2.4, h / 2 - 2.2, 1.8, 1.4);
    }
    if (look.ribs) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 0.15;
        for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(-w / 2 + 1, -h / 2 + (h * i) / 4);
            ctx.lineTo(w / 2 - 1, -h / 2 + (h * i) / 4);
            ctx.stroke();
        }
    }
    if (look.socket) {
        disc(ctx, w * 0.2, 0, Math.min(w, h) * 0.26, '#0e0e10', 0.1);
        disc(ctx, w * 0.2, 0, Math.min(w, h) * 0.07, SILVER, 0.4);
    }
    if (look.text) {
        look.text.forEach((t, i) => label(ctx, t, 0, -h * 0.12 + i * h * 0.22, h * 0.1, { maxW: w * 0.8, color: '#f2f2f2', weight: 500 }));
    }
}

function roundBody(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const r = fp.body.w / 2;
    disc(ctx, 0, 0, r, look.body ?? BLACK, 0.15);
    if (look.hole) {
        ctx.fillStyle = '#050505';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        label(ctx, '+', fp.pads[0].x, -r * 0.45, r * 0.3, { color: '#e6e6e6' });
    }
    if (look.coin) {
        disc(ctx, 0, 0, r * 0.86, SILVER, 0.45);
        label(ctx, 'CR2032', 0, -r * 0.1, r * 0.18, { color: '#55595f' });
        label(ctx, '+ 3V', 0, r * 0.2, r * 0.14, { color: '#55595f' });
    }
}

function trimmer(ctx, fp, look) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.3, '#2456a8');
    if (look.knob) {
        const r = Math.min(w, h) * 0.36;
        disc(ctx, 0, -h * 0.08, r, '#26262a', 0.2);
        ctx.strokeStyle = '#8a8e94';
        ctx.lineWidth = r * 0.14;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -h * 0.08);
        ctx.lineTo(r * 0.6, -h * 0.08);
        ctx.stroke();
        return;
    }
    const r = h * 0.3;
    disc(ctx, w / 2 - r - 0.5, 0, r, '#c9a24a', 0.35);
    ctx.strokeStyle = '#6b5420';
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - r * 1.8 - 0.5, 0);
    ctx.lineTo(w / 2 - 0.7, 0);
    ctx.stroke();
}

function tact(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.2, '#27272a');
    metal(ctx, -w * 0.42, -h * 0.42, w * 0.84, h * 0.84, 0.3);
    disc(ctx, 0, 0, w * 0.27, '#1c1c1f', 0.25);
}

function slide(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    metal(ctx, -w / 2, -h / 2, w, h, 0.2);
    slab(ctx, -w * 0.32, -h * 0.3, w * 0.24, h * 0.6, 0.1, '#202023');
}

function cellHolder(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 1, '#1e1e21');
    const bw = w - 6;
    const bh = h - 3;
    slab(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2, '#2f6db5', 0.25);
    metal(ctx, bw / 2 - 2.5, -bh / 2 + 1.5, 2.5, bh - 3, 0.6);
    label(ctx, '18650 3.7V', -2, 0, bh * 0.25, { maxW: bw * 0.6, color: '#e9eef8' });
}

function heatsink(ctx, fp) {
    const { w, h } = fp.body;
    metal(ctx, -w / 2, -h / 2, w, h, 0.3, '#aeb3ba');
    ctx.strokeStyle = 'rgba(60,64,70,0.55)';
    ctx.lineWidth = 0.35;
    for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 1.6) {
        ctx.beginPath();
        ctx.moveTo(x, -h / 2 + 0.5);
        ctx.lineTo(x, h / 2 - 0.5);
        ctx.stroke();
    }
    padShapes(ctx, fp.pads);
}

function fuseHolder(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    metal(ctx, -w / 2, -h / 2, 3.2, h, 0.3);
    metal(ctx, w / 2 - 3.2, -h / 2, 3.2, h, 0.3);
    ctx.fillStyle = 'rgba(190,220,235,0.55)';
    roundRect(ctx, -w / 2 + 2.6, -h * 0.32, w - 5.2, h * 0.64, h * 0.3);
    ctx.fill();
    ctx.strokeStyle = '#9aa0a8';
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, 0);
    ctx.lineTo(w / 2 - 3, 0);
    ctx.stroke();
}

function transformer(ctx, fp, look, component) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.4, '#e3d6b3', 0.25);
    slab(ctx, -w * 0.38, -h * 0.26, w * 0.76, h * 0.52, 0.2, '#29292c');
    ctx.fillStyle = '#e9c341';
    ctx.fillRect(-w * 0.38, -h * 0.06, w * 0.76, h * 0.12);
    label(ctx, model(component), 0, h * 0.38, h * 0.08, { maxW: w * 0.7, color: '#555' });
}

function led5050(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.2, '#eeebe2', 0.2);
    ctx.fillStyle = '#c9c5ba';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(-w / 2 + 0.9, -h / 2);
    ctx.lineTo(-w / 2, -h / 2 + 0.9);
    ctx.fill();
    disc(ctx, 0, 0, w * 0.36, '#f7f1d8', 0.3);
    [['#ff3b30', -0.5], ['#36d66b', 0], ['#3d7bff', 0.5]].forEach(([c, x]) => {
        ctx.fillStyle = c;
        ctx.fillRect(x - 0.18, -0.18, 0.36, 0.36);
    });
}

function plainPads(ctx, fp) {
    padShapes(ctx, fp.pads);
}

function ufl(ctx, fp) {
    padShapes(ctx, fp.pads);
    disc(ctx, 0, 0, 1.25, SILVER, 0.4);
    disc(ctx, 0, 0, 0.55, GOLD, 0.4);
}

function smaEdge(ctx, fp) {
    padShapes(ctx, fp.pads);
    metal(ctx, -2.6, -3, 5.2, 6, 0.3, '#d6b05a');
    disc(ctx, 0, 0, 1.6, '#efe9da', 0.2);
    disc(ctx, 0, 0, 0.45, GOLD, 0.4);
}

function antennaChip(ctx, fp) {
    padShapes(ctx, fp.pads);
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.1, '#e8ecef', 0.2);
    ctx.fillStyle = '#7c8691';
    ctx.beginPath();
    ctx.arc(-w * 0.3, 0, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
}

function meander(ctx, x, y, w, h) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.min(w, h) * 0.07;
    ctx.beginPath();
    const turns = 6;
    const step = w / turns;
    ctx.moveTo(x - w / 2, y + h / 2);
    for (let i = 0; i < turns; i++) {
        const sx = x - w / 2 + i * step;
        const up = i % 2 === 0;
        ctx.lineTo(sx, up ? y - h / 2 : y + h / 2);
        ctx.lineTo(sx + step, up ? y - h / 2 : y + h / 2);
    }
    ctx.stroke();
}

function wroom(ctx, fp, look) {
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, 0.3, '#18191c');
    padShapes(ctx, fp.pads);
    meander(ctx, 0, -h / 2 + 3.1, w * 0.72, 3.2);
    const top = -h / 2 + 6.3;
    metal(ctx, -w / 2 + 0.9, top, w - 1.8, h / 2 - top - 0.9, 0.4);
    label(ctx, look.title, 0, top + (h / 2 - top) * 0.35, 1.2, { maxW: w - 4, color: '#55595f', weight: 700 });
    label(ctx, 'Wi-Fi  BT', 0, top + (h / 2 - top) * 0.55, 0.9, { maxW: w - 4, color: '#6b7076' });
}

function drawBoardPart(ctx, part) {
    const { x = 0, y = 0, w = 1, h = 1 } = part;
    ctx.save();
    ctx.translate(x, y);
    if (part.rot) ctx.rotate(part.rot);
    switch (part.t) {
        case 'chip':
            slab(ctx, -w / 2, -h / 2, w, h, 0.15, BLACK);
            ctx.strokeStyle = SILVER;
            ctx.lineWidth = 0.25;
            ctx.setLineDash([0.18, 0.32]);
            ctx.strokeRect(-w / 2 - 0.3, -h / 2 - 0.3, w + 0.6, h + 0.6);
            ctx.setLineDash([]);
            label(ctx, part.label, 0, 0, Math.min(w, h) * 0.16, { maxW: w * 0.85, color: '#bdbdbd' });
            break;
        case 'can':
            metal(ctx, -w / 2, -h / 2, w, h, 0.4);
            label(ctx, part.label, 0, 0, Math.min(w, h) * 0.12, { maxW: w * 0.8, color: '#55595f', weight: 700 });
            break;
        case 'module': {
            slab(ctx, -w / 2, -h / 2, w, h, 0.3, '#18191c');
            meander(ctx, 0, -h / 2 + 2.8, w * 0.7, 2.8);
            const top = -h / 2 + 5.6;
            metal(ctx, -w / 2 + 0.7, top, w - 1.4, h / 2 - top - 0.7, 0.4);
            label(ctx, part.label, 0, top + (h / 2 - top) * 0.4, 1.1, { maxW: w - 3, color: '#55595f', weight: 700 });
            break;
        }
        case 'usb':
            metal(ctx, -w / 2, -h / 2, w, h, part.round ? h * 0.4 : 0.3);
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            roundRect(ctx, -w * 0.38, -h / 2 + 0.25, w * 0.76, h * 0.16, h * 0.06);
            ctx.fill();
            break;
        case 'button':
            slab(ctx, -w / 2, -h / 2, w, h, 0.2, '#c9ccd0', 0.4);
            disc(ctx, 0, 0, Math.min(w, h) * 0.3, part.color ?? '#1f1f22', 0.3);
            break;
        case 'jack':
            slab(ctx, -w / 2, -h / 2, w, h, 0.4, '#1a1a1c');
            disc(ctx, w * 0.15, 0, h * 0.3, '#060606', 0.05);
            break;
        case 'crystal':
            metal(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) / 2);
            break;
        case 'jumper':
            slab(ctx, -w / 2, -h / 2, w, h, 0.2, '#f2c418', 0.3);
            break;
        case 'led':
            ctx.fillStyle = part.color ?? '#36d66b';
            ctx.fillRect(-w / 2, -h / 2, w, h);
            break;
        case 'antenna':
            meander(ctx, 0, 0, w, h);
            break;
        case 'sub':
            slab(ctx, -w / 2, -h / 2, w, h, 0.4, part.color);
            break;
        case 'text':
            label(ctx, part.label, 0, 0, part.size ?? 1.4, { maxW: w, color: part.color ?? '#f2f2f2', weight: 700 });
            break;
        default:
            break;
    }
    ctx.restore();
}

function board(ctx, fp, look) {
    const { w, h } = fp.body;
    slab(ctx, -w / 2, -h / 2, w, h, look.radius ?? 1.2, look.color, 0.4);
    ctx.strokeStyle = 'rgba(242,242,242,0.35)';
    ctx.lineWidth = 0.15;
    roundRect(ctx, -w / 2 + 0.8, -h / 2 + 0.8, w - 1.6, h - 1.6, 0.8);
    ctx.stroke();
    padShapes(ctx, fp.pads, { solder: true });
    for (const part of look.parts ?? []) drawBoardPart(ctx, part);
}

function shield(ctx, fp, look) {
    const { w, h } = fp.body;
    ctx.fillStyle = alpha('#00878f', 0.42);
    roundRect(ctx, -w / 2, -h / 2, w, h, 1.5);
    ctx.fill();
    ctx.strokeStyle = alpha('#7fe0e4', 0.7);
    ctx.lineWidth = 0.25;
    ctx.setLineDash([1.2, 0.8]);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const part of look.parts ?? []) drawBoardPart(ctx, { ...part });
    const pins = fp.pads.filter((p) => p.drill && p.drill < p.w);
    const holes = fp.pads.filter((p) => !p.drill || p.drill >= p.w);
    padShapes(ctx, holes);
    for (const p of pins) slab(ctx, p.x - 1.27, p.y - 1.27, 2.54, 2.54, 0.15, '#202022', 0.6);
    for (const p of pins) {
        ctx.fillStyle = '#060606';
        ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1);
    }
}

const IN = 25.4;

function unoParts(widthIn, heightIn, title) {
    const at = (x, y) => ({ x: (x - widthIn / 2) * IN, y: (heightIn / 2 - y) * IN });
    return [
        { t: 'usb', ...at(0.22, 1.5), w: 16, h: 12 },
        { t: 'jack', ...at(0.22, 0.33), w: 14, h: 9 },
        { t: 'chip', ...at(1.95, 0.72), w: 35, h: 7.5, label: 'ATMEGA328P-PU' },
        { t: 'text', ...at(widthIn / 2 + 0.2, 1.2), w: 40, size: 5, label: title, color: 'rgba(255,255,255,0.85)' },
    ];
}

const BOARDS = {
    'ARDUINO-NANO': {
        color: '#1d5fa8',
        parts: [
            { t: 'usb', x: 0, y: -20.5, w: 7.5, h: 4.5 },
            { t: 'chip', x: 0, y: 2, w: 7, h: 7, rot: Math.PI / 4, label: 'ATMEGA328P' },
            { t: 'button', x: 0, y: -10, w: 3, h: 3 },
            { t: 'led', x: -3, y: 12, w: 0.8, h: 0.5, color: '#ffb02e' },
            { t: 'text', x: 0, y: 16, w: 10, label: 'NANO', size: 1.8 },
        ],
    },
    'ARDUINO-PRO-MINI': {
        color: '#1d5fa8',
        parts: [
            { t: 'chip', x: 0, y: 1, w: 7, h: 7, rot: Math.PI / 4, label: 'ATMEGA328P' },
            { t: 'button', x: 0, y: -10.5, w: 3, h: 3 },
            { t: 'text', x: 0, y: 12, w: 10, label: 'PRO MINI', size: 1.5 },
        ],
    },
    'ESP32-DEVKITC-38': {
        color: '#1f2023',
        parts: [
            { t: 'module', x: 0, y: -14.45, w: 18, h: 25.5, label: 'ESP32-WROOM-32' },
            { t: 'usb', x: 0, y: 25.2, w: 8, h: 5 },
            { t: 'button', x: -8, y: 21.5, w: 3.5, h: 3 },
            { t: 'button', x: 8, y: 21.5, w: 3.5, h: 3 },
            { t: 'chip', x: 0, y: 12, w: 5, h: 5, label: 'CP2102' },
        ],
    },
    'NODEMCU-ESP8266': {
        color: '#202329',
        parts: [
            { t: 'module', x: 0, y: -11.5, w: 16, h: 24, label: 'ESP8266MOD' },
            { t: 'usb', x: 0, y: 22.3, w: 8, h: 5 },
            { t: 'chip', x: 0, y: 12.5, w: 5, h: 5, label: 'CP2102' },
            { t: 'button', x: -6, y: 19, w: 3.5, h: 3 },
            { t: 'button', x: 6, y: 19, w: 3.5, h: 3 },
        ],
    },
    'WEMOS-D1-MINI': {
        color: '#2a62b8',
        parts: [
            { t: 'module', x: 0, y: -4.3, w: 16, h: 24, label: 'ESP-12F' },
            { t: 'usb', x: 0, y: 15.3, w: 8, h: 4.5 },
        ],
    },
    'RPI-PICO': {
        color: '#1e7b45',
        parts: [
            { t: 'usb', x: 0, y: -24.3, w: 8, h: 5 },
            { t: 'chip', x: 0, y: 1, w: 7, h: 7, label: 'RP2040' },
            { t: 'chip', x: 0, y: -10, w: 5, h: 4, label: 'W25Q16' },
            { t: 'button', x: -4, y: -17, w: 3.5, h: 3.5, color: '#f2f2f2' },
            { t: 'led', x: 4, y: -18, w: 1, h: 0.6, color: '#36d66b' },
            { t: 'text', x: 0, y: 15, w: 14, label: 'Raspberry Pi Pico', size: 1.1 },
        ],
    },
    'XIAO': {
        color: '#1f2b3a',
        radius: 2,
        parts: [
            { t: 'usb', x: 0, y: -9.2, w: 9, h: 7, round: true },
            { t: 'can', x: 0, y: 3, w: 10, h: 8.5, label: 'XIAO' },
        ],
    },
    'STM32-BLUEPILL': {
        color: '#1e5aa8',
        parts: [
            { t: 'usb', x: 0, y: -24.8, w: 8, h: 5 },
            { t: 'chip', x: 0, y: 1, w: 7, h: 7, rot: Math.PI / 4, label: 'STM32F103' },
            { t: 'crystal', x: 0, y: 12, w: 3, h: 8 },
            { t: 'jumper', x: -3, y: 19, w: 2.5, h: 5 },
            { t: 'jumper', x: 3, y: 19, w: 2.5, h: 5 },
            { t: 'button', x: 0, y: -15, w: 4, h: 3 },
        ],
    },
    'HC-05': {
        color: '#2257b5',
        parts: [
            { t: 'sub', x: 0, y: 4.5, w: 13, h: 27, color: '#1c7a43' },
            { t: 'chip', x: 0, y: 2, w: 6, h: 6, label: 'BC417' },
            { t: 'antenna', x: 0, y: 14.5, w: 10, h: 4 },
            { t: 'led', x: 5, y: -11, w: 1, h: 0.6, color: '#ff3b30' },
        ],
    },
    'NRF24L01': {
        color: '#1b6e3c',
        parts: [
            { t: 'chip', x: 1, y: -2, w: 4, h: 4, label: 'NRF24' },
            { t: 'crystal', x: -4, y: -1, w: 2.5, h: 5 },
            { t: 'antenna', x: 0, y: 8.5, w: 11, h: 7 },
        ],
    },
    'MICROSD-MODULE': {
        color: '#1f5cb0',
        parts: [
            { t: 'usb', x: 0, y: 10, w: 15, h: 16 },
            { t: 'chip', x: 6, y: -8, w: 4, h: 5, label: 'LVC125' },
            { t: 'chip', x: -5, y: -8, w: 3.5, h: 6.5, label: '1117' },
        ],
    },
};

export function lookOf(component) {
    const fp = component.footprint ?? '';
    const type = component.type ?? '';
    const name = component.name ?? '';

    if (BOARDS[fp]) return { kind: 'board', ...BOARDS[fp], parts: [...BOARDS[fp].parts, ...(/Pico W/.test(name) ? [{ t: 'can', x: 0, y: 14, w: 9, h: 9, label: 'CYW43439' }] : [])] };
    if (fp === 'ARDUINO-UNO-SHIELD') return { kind: 'shield', parts: unoParts(2.7, 2.1, 'UNO') };
    if (fp === 'ARDUINO-MEGA-SHIELD') return { kind: 'shield', parts: unoParts(4.0, 2.1, 'MEGA 2560') };
    if (fp === 'ESP32-WROOM-32') return { kind: 'wroom', title: 'ESP32-WROOM-32' };
    if (fp === 'ESP32-S3-WROOM-1') return { kind: 'wroom', title: 'ESP32-S3-WROOM-1' };

    if (['0402', '0603', '0805', '1206', '1210', '1812', '3225-2P'].includes(fp)) {
        if (type === 'LED') return { kind: 'chipLed', lens: ledColor(name) };
        if (type === 'Resistor') return { kind: 'chip', body: '#1b1b1d', marking: resistorCode(name) };
        if (type === 'Capacitor') return { kind: 'chip', body: '#c19f6c' };
        if (type === 'Fuse') return { kind: 'chip', body: '#dcd5bf' };
        if (type === 'Inductor') return { kind: 'chip', body: '#3b3b3f', marking: inductorCode(name) };
        return { kind: 'chip', body: '#38383c' };
    }
    if (['SOD-123', 'SOD-323', 'SMA', 'SMB'].includes(fp)) return { kind: 'smallDiode' };
    if (fp === 'CASE-B-3528') return { kind: 'smallDiode', body: '#e0ab2b', band: '#7a4a12' };
    if (fp === 'ELEC-SMD-6.3') return { kind: 'elecSmd' };
    if (fp === 'IND-SMD-5x5') return { kind: 'inductorSmd', marking: inductorCode(name) };
    if (fp.startsWith('RADIAL')) return { kind: 'radialCap' };
    if (fp === 'AXIAL-10.16') return { kind: 'axial', body: '#4f8f5d', bands: [[0.18, '#7a4a1d', 0.1], [0.36, '#111', 0.1], [0.54, '#7a4a1d', 0.1], [0.78, '#c9a24a', 0.08]] };
    if (fp === 'DO-41') return { kind: 'axial', body: '#1f1f22', bands: [[0.08, '#bdbdbd', 0.14]] };
    if (fp === 'DO-35') return { kind: 'axial', body: '#e0702a', glass: true, bands: [[0.08, '#111', 0.14]] };
    if (fp.startsWith('LED-') && fp.endsWith('MM')) return { kind: 'ledTht', lens: ledColor(name) };
    if (fp === 'LED-5050') return { kind: 'led5050' };
    if (fp === 'HC49') return { kind: 'crystal', can: true };
    if (fp === 'HC49-SMD') return { kind: 'crystal', can: true, base: true };
    if (['3225', '3215', '5032'].includes(fp)) return { kind: 'crystal' };
    if (fp === 'TO-92') return { kind: 'to92' };
    if (fp === 'TO-220') return { kind: 'to220' };
    if (type === 'Heatsink' && fp === 'SOT-223') return { kind: 'plainPads' };
    if (fp.startsWith('SOT') || fp === 'DPAK') return { kind: 'ic' };
    if (fp === 'WSON-6' || fp.startsWith('QFN')) return { kind: 'ic', noLeads: true };
    if (fp === 'LGA-8-2.5') return { kind: 'ic', noLeads: true, lid: true };
    if (fp.startsWith('SOIC') || fp.startsWith('TSSOP') || fp.startsWith('LQFP') || fp.startsWith('TQFP') || fp === 'SOP-4') return { kind: 'ic' };
    if (fp.startsWith('DIP')) {
        if (type === 'Switch') return { kind: 'dip', body: '#c62828', switches: true };
        if (type === 'Optocoupler') return { kind: 'dip', body: '#ebe8e0', ink: '#444' };
        return { kind: 'dip' };
    }
    if (fp.startsWith('HEADER')) return { kind: 'header', female: /female|microsd/i.test(name) };
    if (fp.startsWith('JST')) return { kind: 'jst' };
    if (fp.startsWith('SCREW')) return { kind: 'screw' };
    if (fp === 'BARREL-JACK') return { kind: 'boxWithMouth', socket: true };
    if (fp === 'RJ45') return { kind: 'boxWithMouth', metal: true, mouth: 0.7, leds: true };
    if (fp === 'USB-C-16P') return { kind: 'boxWithMouth', metal: true, mouth: 0.75, radius: 1.2 };
    if (fp === 'USB-MICRO-B') return { kind: 'boxWithMouth', metal: true, mouth: 0.7, radius: 0.4 };
    if (fp === 'USB-A') return { kind: 'boxWithMouth', metal: true, ribs: true };
    if (fp === 'MICROSD-PUSH') return { kind: 'boxWithMouth', metal: true, mouth: 0.8, ribs: true };
    if (fp === 'RELAY-SRD') return { kind: 'boxWithMouth', body: '#1f53b8', text: [/12V/.test(name) ? 'SRD-12VDC-SL-C' : 'SRD-05VDC-SL-C', '10A 250VAC'] };
    if (fp.startsWith('BUZZER')) return { kind: 'roundBody', hole: true };
    if (fp === 'HOLDER-CR2032') return { kind: 'roundBody', body: '#1e1e21', coin: true };
    if (fp === 'HOLDER-18650') return { kind: 'cellHolder' };
    if (fp === 'TRIMMER-3296') return { kind: 'trimmer' };
    if (fp === 'POT-9MM') return { kind: 'trimmer', knob: true };
    if (fp === 'TACT-6x6') return { kind: 'tact' };
    if (fp === 'SLIDE-SPDT') return { kind: 'slide' };
    if (fp === 'HEATSINK-TO220') return { kind: 'heatsink' };
    if (fp === 'FUSE-5x20') return { kind: 'fuseHolder' };
    if (fp === 'EE16') return { kind: 'transformer' };
    if (fp === 'U.FL') return { kind: 'ufl' };
    if (fp === 'SMA-EDGE') return { kind: 'smaEdge' };
    if (fp === 'ANT-CHIP-2450') return { kind: 'antennaChip' };
    if (fp.startsWith('TP-') || fp.startsWith('MH-')) return { kind: 'plainPads' };
    return { kind: 'ic' };
}

const PAINTERS = {
    chip, chipLed, smallDiode, ic, dip, radialCap, elecSmd, inductorSmd, axial, ledTht, crystal, to92, to220,
    header, jst, screw, boxWithMouth, roundBody, trimmer, tact, slide, cellHolder, heatsink, fuseHolder,
    transformer, led5050, plainPads, ufl, smaEdge, antennaChip, wroom, board, shield,
};

export function artBounds(footprint, look) {
    let minX = -footprint.body.w / 2;
    let maxX = footprint.body.w / 2;
    let minY = -footprint.body.h / 2;
    let maxY = footprint.body.h / 2;
    const grow = (x0, y0, x1, y1) => {
        minX = Math.min(minX, x0);
        minY = Math.min(minY, y0);
        maxX = Math.max(maxX, x1);
        maxY = Math.max(maxY, y1);
    };
    for (const p of footprint.pads) grow(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2);
    for (const part of look.parts ?? []) {
        if (part.t === 'text') continue;
        const r = Math.hypot(part.w ?? 0, part.h ?? 0) / 2;
        grow(part.x - r, part.y - r, part.x + r, part.y + r);
    }
    const m = 0.3;
    return { minX: minX - m, minY: minY - m, w: maxX - minX + 2 * m, h: maxY - minY + 2 * m };
}

function makeCanvas(bounds) {
    const pxPerMm = Math.max(MIN_PX_PER_MM, Math.min(MAX_PX_PER_MM, MAX_CANVAS_PX / Math.max(bounds.w, bounds.h)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.ceil(bounds.w * pxPerMm));
    canvas.height = Math.max(2, Math.ceil(bounds.h * pxPerMm));
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / bounds.w, canvas.height / bounds.h);
    ctx.translate(-bounds.minX, -bounds.minY);
    ctx.pxPerMm = pxPerMm;
    return { canvas, ctx };
}

export function paintPart(component, footprint) {
    const look = lookOf(component);
    const bounds = artBounds(footprint, look);
    const art = makeCanvas(bounds);
    (PAINTERS[look.kind] ?? ic)(art.ctx, footprint, look, component);
    const pads = makeCanvas(bounds);
    padShapes(pads.ctx, footprint.pads, { solder: look.kind === 'board' });
    return { art: art.canvas, pads: pads.canvas, bounds };
}
