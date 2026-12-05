/**
 * Todos los umbrales del análisis de audio en un solo lugar.
 * Cambiar aquí cambia el comportamiento de captura, extracción y clasificación.
 * Cada valor está comentado para que el equipo pueda explicarlo y ajustarlo
 * después de validar con losetas reales (/validar).
 */
export const AUDIO_CONFIG = {
  // ---------- Micrófono ----------
  /** Se desactiva todo procesamiento del navegador: queremos el sonido crudo. */
  micConstraints: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: 1,
  },

  // ---------- Ruido ambiental ----------
  /** Duración de la medición de ruido de fondo (ms). */
  noiseMeasureMs: 2000,
  /** Ruido por encima de este nivel (dBFS, RMS) se considera alto: pedir repetir. */
  noiseHighDb: -42,

  // ---------- Detección de golpes ----------
  /** Tamaño del bloque de análisis (muestras). ~2.7 ms a 48 kHz. */
  hopSize: 128,
  /** El golpe empieza cuando la energía del bloque supera el ruido por este factor (RMS). ~12 dB. Bajo a propósito: es mejor oír un golpe flojo y avisar. */
  onsetFactor: 4,
  /** Umbral absoluto mínimo de RMS para considerar un golpe (evita disparos en silencio total). */
  onsetMinRms: 0.008,
  /** Longitud del recorte desde el inicio del golpe (ms). */
  windowMs: 250,
  /** Muestras previas al inicio que se incluyen para no perder el ataque (ms). */
  preRollMs: 5,
  /** Tras un golpe se ignoran nuevos inicios durante este tiempo (rebotes de la varilla) (ms). */
  refractoryMs: 120,
  /** Pico a partir del cual el golpe se considera saturado (escala 0–1). */
  clipLevel: 0.98,
  /** Cuántas muestras sobre clipLevel bastan para rechazar el golpe. */
  clipMaxSamples: 3,
  /** Relación pico/ruido mínima (dB). Por debajo, el golpe es demasiado débil. */
  minSnrDb: 24,
  /**
   * Margen mínimo (dB) entre el pico de la envolvente y el ruido para poder
   * medir una caída de 20 dB. Con menos, la loseta parecería resonar para
   * siempre: se pide repetir en vez de acusarla.
   */
  minHeadroomDb: 20,
  /**
   * Planitud espectral máxima de los primeros 30 ms (0 = tonos, ~0,55 = ruido
   * puro). Una loseta resuena en pocas frecuencias; una palmada es ruido.
   * Valor ajustado con señales sintéticas: revisar con losetas reales.
   */
  maxFlatness: 0.35,
  /** Piso del espectro (dB bajo el máximo): lo más débil se trata como ruido. */
  spectralFloorDb: 35,
  /** Tramo desde el inicio del golpe que se analiza en frecuencia (ms): más largo solo suma ruido. */
  analysisMs: 80,
  /** Cuánto del espectro de ruido (medido en la cola del recorte) se resta. */
  noiseSubtraction: 1.5,
  /** Velocidad de adaptación del ruido de fondo entre golpes (0–1, por bloque). */
  noiseAdaptRate: 0.002,
  /**
   * Filtro "¿esto es un golpe?". Un golpe sube de golpe y se apaga; la voz,
   * una tos o una puerta suben despacio o se sostienen.
   */
  /** Tiempo máximo desde el 10 % del pico hasta el pico (ms). */
  maxAttackMs: 8,
  /** Ventana final del recorte donde el sonido ya debe haberse apagado (ms). */
  tailWindowMs: 60,
  /** Nivel máximo de esa ventana final respecto al pico de la envolvente (dB). */
  maxTailDb: -10,

  // ---------- Calibración ----------
  /** Golpes mínimos en la loseta firme de referencia. */
  minReferenceHits: 5,
  /** Golpes por loseta durante el escaneo. */
  hitsPerTile: 3,
  /**
   * Un golpe de referencia es atípico si, comparado con los demás golpes de
   * referencia, se aleja más que esta distancia (en desviaciones).
   */
  referenceOutlier: 3.5,
  /** Referencia asistida: distancia máxima entre dos losetas para decir que suenan parecido. */
  assistedMaxDistance: 2.8,

  // ---------- Características ----------
  /** Bandas de energía (Hz). Se reporta la fracción de energía en cada una. */
  bands: [
    [80, 300],
    [300, 600],
    [600, 1200],
    [1200, 2500],
    [2500, 5000],
    [5000, 10000],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Rango de búsqueda de la frecuencia dominante (Hz). */
  dominantRange: [80, 10000] as readonly [number, number],
  /** El decaimiento se mide como el tiempo hasta caer esta cantidad de dB bajo el pico. */
  decayDropDb: 20,
  /** Tamaño de la ventana de la envolvente para el decaimiento (ms). */
  envelopeFrameMs: 2,
  /** Filtros mel y coeficientes MFCC. */
  melFilters: 26,
  mfccCount: 13,

  // ---------- Clasificación ----------
  /**
   * Piso de la desviación estándar de referencia, por característica.
   * Con solo 5 golpes la desviación puede salir casi cero y cualquier diferencia
   * parecería enorme; el piso evita esa falsa sensibilidad.
   */
  stdFloor: {
    logDominant: 0.08, // ~8 % en frecuencia
    logCentroid: 0.06,
    lowBandRatio: 0.04,
    logDecay: 0.12,
    mfcc: 1.0,
  },
  /** Peso de cada grupo de características en la distancia. */
  weights: {
    logDominant: 1,
    logCentroid: 1,
    lowBandRatio: 1,
    logDecay: 1.2,
    mfcc: 0.8,
  },
  /** Solo referencia firme: distancia (en desviaciones) para "similar" y para "distinto". */
  firmOnly: { similarMax: 2.0, differentMin: 3.5 },
  /**
   * Con ambas referencias: r = dFirme / (dFirme + dHueca).
   * r <= similarMax → similar a firme; r >= differentMin → parecido a hueca; entre medio → dudoso.
   */
  twoRef: { similarMax: 0.4, differentMin: 0.6, outlierDistance: 5 },
} as const;

export type AudioConfig = typeof AUDIO_CONFIG;
