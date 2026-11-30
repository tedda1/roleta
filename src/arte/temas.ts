/**
 * Designs (temas) da roleta redonda. O sorteio, as fatias e o giro são os mesmos; muda só a
 * aparência: face (canvas, usada no 2D e no 3D), aro, pinos e ponteiro.
 */

export const TEMAS = ["constelacao", "neon", "ouro", "show", "galaxia"] as const;
export type TemaRoleta = (typeof TEMAS)[number];

export const NOMES_TEMA: Record<TemaRoleta, string> = {
  constelacao: "Constelação (original)",
  neon: "Neon",
  ouro: "Gala dourada",
  show: "Show de cores",
  galaxia: "Galáxia",
};

export const lerTema = (v: unknown): TemaRoleta | null => (TEMAS.includes(v as TemaRoleta) ? (v as TemaRoleta) : null);

/** Cores da logo para fatias cheias (as escuras clareadas para ler bem). */
export const CORES_LOGO_FATIA = ["#0a8fd6", "#e98300", "#a873a8", "#009a8e", "#3fa9ab", "#76b72a", "#2d58b5", "#e7c321", "#cf2e38"] as const;

/** Peças do 2D (CSS) e do 3D (matcaps: base, luz, sombra) de cada tema. */
export interface EstiloTema {
  /** fundo do aro 2D (o anel é recortado por máscara) */
  aro2d: string;
  /** cristal do ponteiro 2D */
  ponteiro2d: string;
  /** brilho em volta da roleta 2D */
  halo2d: string;
  metal3d: [string, string, string];
  pino3d: [string, string, string];
  lateral3d: [string, string, string];
}

export const ESTILOS: Record<TemaRoleta, EstiloTema> = {
  constelacao: {
    aro2d: "conic-gradient(from 210deg, #f4f7ff, #8fa3d0 12%, #4c5262 22%, #c9d6ff 33%, #6982b0 45%, #f4f7ff 55%, #374254 68%, #a9bbea 80%, #616d85 90%, #f4f7ff)",
    ponteiro2d: "linear-gradient(180deg, #ffffff 0%, #c8ecff 30%, #6982b0 75%, #374254 100%)",
    halo2d: "radial-gradient(closest-side, rgba(105, 150, 255, 0.32), rgba(56, 198, 255, 0.1) 60%, transparent 100%)",
    metal3d: ["#8fa3d0", "#ffffff", "#1c2134"],
    pino3d: ["#ffcf6b", "#fffbe8", "#7a4a12"],
    lateral3d: ["#22345f", "#6982b0", "#050a1a"],
  },
  neon: {
    aro2d: "conic-gradient(from 0deg, #18a4f0, #c48ad0 20%, #f0505a 35%, #f29a1f 50%, #8fd13a 65%, #14b8a8 80%, #18a4f0)",
    ponteiro2d: "linear-gradient(180deg, #ffffff 0%, #9ff0ff 35%, #18a4f0 80%, #06223a 100%)",
    halo2d: "radial-gradient(closest-side, rgba(24, 164, 240, 0.4), rgba(196, 138, 208, 0.18) 60%, transparent 100%)",
    metal3d: ["#2a2f45", "#9fd8ff", "#05070f"],
    pino3d: ["#18a4f0", "#e8f7ff", "#06223a"],
    lateral3d: ["#0b0e1c", "#2a3150", "#000000"],
  },
  ouro: {
    aro2d: "conic-gradient(from 210deg, #fff3c4, #e9c46a 12%, #8a6420 24%, #f3d27a 36%, #b8862b 50%, #fff3c4 60%, #8a6420 75%, #e9c46a 88%, #fff3c4)",
    ponteiro2d: "linear-gradient(180deg, #fffbe8 0%, #f3d27a 35%, #b8862b 75%, #6b4a12 100%)",
    halo2d: "radial-gradient(closest-side, rgba(255, 210, 120, 0.38), rgba(233, 196, 106, 0.12) 60%, transparent 100%)",
    metal3d: ["#e9c46a", "#fffbe8", "#6b4a12"],
    pino3d: ["#f4f6fb", "#ffffff", "#8c96aa"],
    lateral3d: ["#0a2248", "#e9c46a", "#050a1a"],
  },
  show: {
    aro2d: "conic-gradient(from 200deg, #ffffff, #d9dee8 15%, #9aa3b5 30%, #ffffff 45%, #b8c0d0 60%, #ffffff 75%, #8c96aa 90%, #ffffff)",
    ponteiro2d: "linear-gradient(180deg, #ffffff 0%, #ffe9b0 35%, #f0505a 75%, #8a1a22 100%)",
    halo2d: "radial-gradient(closest-side, rgba(255, 255, 255, 0.28), rgba(242, 154, 31, 0.14) 60%, transparent 100%)",
    metal3d: ["#d9dee8", "#ffffff", "#5a6275"],
    pino3d: ["#ffffff", "#ffffff", "#9aa3b5"],
    lateral3d: ["#c9d2e6", "#ffffff", "#4c5262"],
  },
  galaxia: {
    aro2d: "conic-gradient(from 0deg, #6a3df0, #18a4f0 25%, #c48ad0 50%, #14b8a8 75%, #6a3df0)",
    ponteiro2d: "linear-gradient(180deg, #ffffff 0%, #e2d4ff 35%, #6a3df0 80%, #1a0c40 100%)",
    halo2d: "radial-gradient(closest-side, rgba(150, 100, 255, 0.36), rgba(20, 184, 168, 0.14) 60%, transparent 100%)",
    metal3d: ["#5a3db0", "#d6c9ff", "#120a2e"],
    pino3d: ["#c48ad0", "#fff0ff", "#3a1440"],
    lateral3d: ["#1a0f3d", "#5a3db0", "#05020f"],
  },
};
