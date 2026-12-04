export async function resolve(s, c, next) { if (s === 'three') return { url: new URL('./three-min.mjs', import.meta.url).href, shortCircuit: true }; return next(s, c); }
