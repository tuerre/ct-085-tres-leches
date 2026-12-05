/** FFT radix-2 iterativa (Cooley–Tukey). Propia para no depender de librerías y poder probarla. */

export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** Transforma en el lugar. re/im deben tener longitud potencia de 2. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  // Reordenamiento por bits invertidos.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k];
        const ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br;
        im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br;
        im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/**
 * Espectro de potencia con ventana de Hann y relleno de ceros.
 * Devuelve la potencia por bin (0..N/2) y la resolución en Hz por bin.
 */
export function powerSpectrum(samples: ArrayLike<number>, sampleRate: number, window: "hann" | "golpe" = "hann") {
  const n = nextPow2(samples.length);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const L = samples.length;
  for (let i = 0; i < L; i++) {
    // "golpe": entrada muy corta y salida suave. Con Hann el ataque, que está al
    // principio del recorte, quedaría casi anulado.
    const w =
      window === "hann"
        ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (L - 1))
        : Math.min(1, (i + 1) / (sampleRate * 0.002)) * (i < L / 2 ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (i - L / 2)) / (L / 2)));
    re[i] = samples[i] * w;
  }
  fft(re, im);
  const half = n / 2 + 1;
  const power = new Float64Array(half);
  for (let k = 0; k < half; k++) power[k] = (re[k] * re[k] + im[k] * im[k]) / n;
  return { power, binHz: sampleRate / n };
}
