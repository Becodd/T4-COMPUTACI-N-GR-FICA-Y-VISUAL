// Prueba de humo del bucle principal: ejecuta js/main.js en Node con Three.js y el DOM SIMULADOS (stubs).
// Comprueba estados, movimiento, recogida de cupcakes, precision del monstruo, pausa, derrota, reinicio y victoria.
// NO valida el aspecto visual (eso se prueba en el navegador). Uso: node --import ./tools/prueba_humo/register.mjs tools/prueba_humo/run.mjs

const any = new Proxy(function(){}, { get:(t,k)=> k===Symbol.toPrimitive ? ()=>0 : k==='then' ? undefined : any, set:()=>true, apply:()=>any, construct:()=>any });
globalThis.window = globalThis; globalThis.innerWidth = 1280; globalThis.innerHeight = 720; globalThis.devicePixelRatio = 1;
const handlers = {}, els = {}, texts = {};
globalThis.addEventListener = (t, f) => (handlers[t] ||= []).push(f);
const el = (id) => els[id] ||= { id, style: {}, classList: { add(){}, remove(){}, toggle(){} }, set textContent(v){ texts[id] = v; }, get textContent(){ return texts[id] ?? ''; }, set innerHTML(v){ texts[id+'#html'] = v; }, set className(v){ texts[id+'#cls'] = v; }, addEventListener(t, f){ (handlers[id+':'+t] ||= []).push(f); }, appendChild(){}, getContext(){ return any; }, width:0, height:0 };
globalThis.document = { getElementById: el, createElement: () => el('x'+Math.random()), body: el('body') };
let raf = null; globalThis.requestAnimationFrame = (f) => { raf = f; };
const errors = []; process.on('uncaughtException', (e) => { errors.push(e); console.log('EXCEPCION:', e.stack.split('\n').slice(0,3).join(' | ')); });
await import('../../js/main.js');
await new Promise((r) => setTimeout(r, 50));
const G = globalThis.__juego, ok = (c, m) => console.log((c ? 'OK   ' : 'FALLA') + ' ' + m);
ok(!!G && G.debug().state === 'menu', 'carga inicial termina en estado menu');
let t = 0; const tick = (n = 1, dt = 16) => { for (let i = 0; i < n; i++) { t += dt; const f = raf; f(t); } };
tick(3);
els.ovBtn && handlers['ovBtn:click'][0](); ok(G.debug().state === 'playing', 'clic en el boton inicia la partida');
const key = (type, code) => (handlers[type] || []).forEach((f) => f({ code, preventDefault(){} }));
key('keydown', 'KeyW'); tick(60); const d1 = G.debug(); ok(Math.hypot(d1.player.x, d1.player.z) > 3, `W mueve al capibara (pos ${d1.player.x.toFixed(1)}, ${d1.player.z.toFixed(1)})`);
key('keyup', 'KeyW'); key('keydown', 'ShiftLeft'); key('keydown', 'KeyD'); tick(30); ok(G.debug().stamina < 100, 'Shift consume energia'); key('keyup', 'ShiftLeft'); key('keyup', 'KeyD');
const cl = G.actors.cupcakes.list; const acc0 = G.debug().monster.accuracy;
for (let i = 0; i < 3; i++) { cl[i].x = G.debug().player.x; cl[i].z = G.debug().player.z; tick(2); }
ok(G.debug().round.collected === 3 && G.debug().monster.accuracy > acc0, `3 cupcakes recogidos y la precision del monstruo sube (${acc0} -> ${G.debug().monster.accuracy})`);
ok(texts.cupCount === '3 / 7', `HUD muestra ${texts.cupCount}`);
key('keydown', 'Escape'); ok(G.debug().state === 'paused', 'Esc pausa'); key('keyup', 'Escape'); key('keydown', 'Escape'); ok(G.debug().state === 'playing', 'Esc reanuda'); key('keyup', 'Escape');
const m = G.debug().monster; m.x = G.debug().player.x + 0.5; m.z = G.debug().player.z; tick(2);
ok(G.debug().state === 'caught', 'contacto con el monstruo => empieza la escena de terror');
key('keydown', 'KeyR'); ok(G.debug().state === 'caught', 'R no interrumpe la escena de terror'); key('keyup', 'KeyR');
tick(90, 100); ok(G.debug().state === 'lose' && texts.ovTitle === '¡TE ATRAPÓ!', 'al terminar la escena aparece la derrota');
key('keydown', 'KeyR'); ok(G.debug().state === 'playing' && G.debug().round.collected === 0 && G.debug().monster.accuracy === 0.1, 'R reinicia: 0 cupcakes y precision inicial');
const posA = cl.map((c) => c.x.toFixed(1)).join(); key('keydown', 'KeyR'); const posB = cl.map((c) => c.x.toFixed(1)).join(); ok(posA !== posB, 'cada reinicio reparte los cupcakes en otras posiciones');
for (let i = 0; i < 7; i++) { cl[i].x = G.debug().player.x; cl[i].z = G.debug().player.z; tick(2); G.debug().monster.x = 55; G.debug().monster.z = 55; }
ok(G.debug().state === 'win' && texts.ovTitle === '¡LO LOGRASTE!', `7 cupcakes => victoria (${texts.ovTitle})`);
console.log(errors.length ? `${errors.length} EXCEPCION(ES)` : 'sin excepciones en el bucle principal');
process.exit(errors.length ? 1 : 0);
