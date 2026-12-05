/**
 * AudioWorklet de captura (corre en el hilo de audio del navegador).
 * Junta los cuadros de 128 muestras en bloques de 1024 y los envía al hilo
 * principal, donde se detectan los golpes. No procesa ni modifica el sonido.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.blockSize = 1024;
    this.buffer = new Float32Array(this.blockSize);
    this.filled = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (input && input[0]) {
      const channel = input[0];
      for (let i = 0; i < channel.length; i++) {
        this.buffer[this.filled++] = channel[i];
        if (this.filled === this.blockSize) {
          const out = this.buffer;
          this.port.postMessage(out, [out.buffer]);
          this.buffer = new Float32Array(this.blockSize);
          this.filled = 0;
        }
      }
    }
    return true; // seguir vivo aunque no haya entrada momentánea
  }
}

registerProcessor("capture-processor", CaptureProcessor);
