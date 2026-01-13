export default class Patient {
  constructor(id, start, minutes) {
    this.id = id;
    this.start = start;
    this.minutes = minutes;
    this.seconds = minutes * 60;
  }

  /**
   * Convierte una hora en formato HH:mm:ss a segundos
   */
  timeToSeconds(time) {
    const [hh, mm, ss] = time.split(':').map(Number);
    return (hh * 3600) + (mm * 60) + ss;
  }

  getURL(t0, dt) {
    return `https://physionet.org/lightwave/server?action=fetch&db=sddb%2F1.0.0&record=${this.id}&signal=ECG%3A0*&signal=ECG%3A1*&t0=${t0}&dt=${dt}`;
  }

  secondsToTime(seconds) {
    const hh = Math.floor(seconds / 3600);
    const mm = Math.floor((seconds % 3600) / 60);

    const rawSeconds = seconds % 60;
    const ss = rawSeconds.toFixed(4); // mantiene los 4 decimales

    // Asegura 2 dígitos antes del punto
    const [intPart, decimalPart] = ss.split('.');
    const formattedSeconds = `${intPart.padStart(2, '0')}.${decimalPart}`;

    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${formattedSeconds}`;
  }

  transformData(data) {
    const initialTime = this.timeToSeconds(this.start);

    const ecg_0 = data.fetch.signal[0];
    const ecg_1 = data.fetch.signal[1];

    // calcula el intervalo entre muestras en segundos usando dt (this.seconds) y número de muestras
    const sampleInterval = this.seconds / ecg_0.samp.length;

    // acumular digital para ecg_0
    let digital0 = 0;
    const ecg0Mv = ecg_0.samp.map((s, i) => {
      digital0 = (i === 0) ? s : digital0 + s;
      return Number(((digital0 - ecg_0.base) / ecg_0.gain).toFixed(3));
    });

    // acumular digital para ecg_1
    let digital1 = 0;
    const ecg1Mv = ecg_1.samp.map((s, i) => {
      digital1 = (i === 0) ? s : digital1 + s;
      return Number(((digital1 - ecg_1.base) / ecg_1.gain).toFixed(3));
    });

    // opcional: reconstruir las marcas de tiempo si las necesitas
    const timeArray = ecg_0.samp.map((_, i) =>
      this.secondsToTime(initialTime + i * sampleInterval)
    );

    return {
      time: timeArray, // coméntalo si no lo necesitas
      ecg_0: ecg0Mv,
      ecg_1: ecg1Mv,
    };
  }

  /**
   * Convierte { time, ecg_0, ecg_1 } a CSV
   * @param {Object} data
   * @param {string[]} data.time
   * @param {number[]} data.ecg_0
   * @param {number[]} data.ecg_1
   * @returns {string} CSV
   */
  ecgObjectToCSV({ time, ecg_0, ecg_1 }) {
    if (!time || !ecg_0 || !ecg_1) {
      throw new Error('Objeto inválido: faltan propiedades');
    }

    if (time.length !== ecg_0.length || time.length !== ecg_1.length) {
      throw new Error('Los arrays deben tener la misma longitud');
    }

    const header = 'time,ecg_0,ecg_1';

    const rows = time.map((t, i) =>
      `${t},${ecg_0[i]},${ecg_1[i]}`
    );

    return [header, ...rows].join('\n');
  }

  async fetchData() {
    const response = await fetch(this.getURL(this.timeToSeconds(this.start), this.seconds));
    const json = await response.json();
    const cleanData = this.transformData(json);
    return this.ecgObjectToCSV(cleanData);
  }
}
