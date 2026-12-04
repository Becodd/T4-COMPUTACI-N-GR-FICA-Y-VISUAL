// Parametros configurables del juego (dificultad, mundo y reglas)
export const CFG = {
  cupcakes: 7,                                  // cantidad a encontrar
  world: { radius: 56, clearing: 9 },           // radio jugable del bosque y claro inicial
  player: { speed: 6.2, sprint: 9.0, radius: 0.6, stamina: 100, drain: 38, regen: 18, minToSprint: 12 },
  pickupRadius: 1.4,
  scentRange: 38,                               // flecha de "olfato" hacia el cupcake mas cercano
  beamRange: 30,                                // distancia a la que empieza a verse el rayo rosa de un cupcake
  monster: {
    radius: 0.7, catchDistance: 1.35,
    baseSpeed: 3.0, speedPerCupcake: 0.42,      // 3.0 .. 5.5 m/s (siempre menor que el capibara)
    // Precision de busqueda segun cupcakes encontrados (0..7). 0 = busca casi a ciegas, 1 = sabe donde esta.
    accuracy: [0.10, 0.25, 0.40, 0.55, 0.70, 0.82, 0.92, 1.0],
    maxError: 30,                               // error maximo (m) de su estimacion cuando precision = 0
    retarget: 0.9,                              // cada cuantos segundos actualiza su estimacion
    spawnDistance: 44,
  },
  cupcakePlacement: { minFromStart: 22, minBetween: 16, clearance: 1.8, edge: 6 },
  trees: { interior: 260, minGap: 2.7 },        // arboles del interior del bosque
  boundary: { ringTrees: [150, 160], scatter: 70, mountains: 40 },   // muro de arboles (2 anillos), arboles de fondo y montanas
  fog: { color: 0x8a9aa3, near: 4, far: 60 },   // niebla: suspenso
};
