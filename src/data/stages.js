export const STAGES = [
  {
    id: 'upso',
    name: 'UPSO — SEDE BAHÍA BLANCA',
    subtitle: 'CIUDAD DE CALI 320',
    image: './assets/stage-upso.png',
    floorY: 618,
    stringLights: false,
    wetReflection: true,
    dustSparkles: true,
    ambientTint: 'rgba(163, 0, 19, 0.06)',
    floorGlowColor: 'rgba(255, 196, 92, 0.22)',
  },
  {
    id: 'oficina',
    name: 'OFICINA DE SISTEMAS',
    subtitle: 'LABORATORIO UPSO',
    image: './assets/stage-oficina.png',
    floorY: 618,
    stringLights: false,
    wetReflection: true,
    dustSparkles: false,
    ambientTint: 'rgba(56, 232, 255, 0.05)',
    floorGlowColor: 'rgba(56, 232, 255, 0.16)',
  },
];

export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.id, s]));
