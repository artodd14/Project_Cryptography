(() => {
  "use strict";

  const mod = (value, modulus) => ((value % modulus) + modulus) % modulus;

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b !== 0) [a, b] = [b, a % b];
    return a;
  }

  function extendedGcd(a, b) {
    if (b === 0) return { gcd: a, x: 1, y: 0 };
    const next = extendedGcd(b, a % b);
    return { gcd: next.gcd, x: next.y, y: next.x - Math.floor(a / b) * next.y };
  }

  function modularInverse(value, modulus) {
    const result = extendedGcd(mod(value, modulus), modulus);
    return result.gcd === 1 ? mod(result.x, modulus) : null;
  }

  function determinant(matrix) {
    const n = matrix.length;
    if (n === 1) return matrix[0][0];
    if (n === 2) return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
    let det = 0;
    for (let col = 0; col < n; col++) {
      const minor = matrix.slice(1).map(row => row.filter((_, index) => index !== col));
      det += (col % 2 === 0 ? 1 : -1) * matrix[0][col] * determinant(minor);
    }
    return det;
  }

  function inverseMatrix(matrix, modulus) {
    const n = matrix.length;
    const detInverse = modularInverse(determinant(matrix), modulus);
    if (detInverse === null) return null;
    if (n === 1) return [[detInverse]];
    const cofactors = Array.from({ length: n }, (_, row) =>
      Array.from({ length: n }, (_, col) => {
        const minor = matrix.filter((_, r) => r !== row).map(line => line.filter((_, c) => c !== col));
        return mod((row + col) % 2 ? -determinant(minor) : determinant(minor), modulus);
      })
    );
    return Array.from({ length: n }, (_, row) =>
      Array.from({ length: n }, (_, col) => mod(cofactors[col][row] * detInverse, modulus))
    );
  }

  function matrixInfo(matrix, modulus) {
    const det = determinant(matrix);
    const inverseDet = modularInverse(det, modulus);
    return { determinant: det, determinantMod: mod(det, modulus), inverseDet, inverse: inverseDet === null ? null : inverseMatrix(matrix, modulus), valid: inverseDet !== null };
  }

  function normalizeText(text) {
    return text.toUpperCase().replace(/[^A-Z]/g, "");
  }

  function cleanTextKey(key) {
    return key.toUpperCase().replace(/[^A-Z]/g, "");
  }

  function matrixMultiplyVector(matrix, vector, modulus) {
    return matrix.map(row => mod(row.reduce((sum, item, index) => sum + item * vector[index], 0), modulus));
  }

  function runText({ text, algorithm, mode, key, matrix, size }) {
    const source = normalizeText(text);
    if (algorithm === "vigenere") {
      const cleanKey = cleanTextKey(key);
      if (!cleanKey) throw new Error("Kunci Vigenère harus memuat setidaknya satu huruf A–Z.");
      const values = Array.from(cleanKey, char => char.charCodeAt(0) - 65);
      const result = Array.from(source, (char, index) => {
        const input = char.charCodeAt(0) - 65;
        const k = values[index % values.length];
        return String.fromCharCode(mod(mode === "encrypt" ? input + k : input - k, 26) + 65);
      }).join("");
      return { result, source, steps: Array.from(source, (char, index) => ({
        index: index + 1, input: char, inputValue: char.charCodeAt(0) - 65,
        key: cleanKey[index % cleanKey.length], keyValue: values[index % values.length],
        output: result[index], outputValue: result.charCodeAt(index) - 65
      })), padding: 0, key: cleanKey };
    }

    const n = Number(size);
    const info = matrixInfo(matrix, 26);
    if (!info.valid && mode === "decrypt") throw new Error("Matriks kunci tidak memiliki invers modulo 26.");
    const effectiveMatrix = mode === "encrypt" ? matrix : info.inverse;
    const remainder = source.length % n;
    const padding = remainder ? n - remainder : 0;
    const padded = source + "X".repeat(padding);
    let result = "";
    const steps = [];
    for (let offset = 0; offset < padded.length; offset += n) {
      const chars = padded.slice(offset, offset + n);
      const vector = Array.from(chars, char => char.charCodeAt(0) - 65);
      const output = matrixMultiplyVector(effectiveMatrix, vector, 26);
      const outChars = output.map(value => String.fromCharCode(value + 65)).join("");
      result += outChars;
      steps.push({ index: offset / n + 1, input: chars, inputVector: vector, output: outChars, outputVector: output, matrix: effectiveMatrix });
    }
    return { result, source, steps, padding, matrix: effectiveMatrix, inverse: info.inverse, determinant: info.determinant, determinantMod: info.determinantMod };
  }

  function keyBytes(key) {
    const bytes = Array.from(new TextEncoder().encode(key));
    if (!bytes.length) throw new Error("Masukkan kunci yang tidak kosong.");
    return bytes;
  }

  function imageChannelTransform(values, { algorithm, mode, key, matrix, size, metadata }) {
    if (algorithm === "vigenere") {
      const bytes = keyBytes(key);
      return { values: values.map((value, index) => mod(mode === "encrypt" ? value + bytes[index % bytes.length] : value - bytes[index % bytes.length], 256)), padding: 0, tail: [] };
    }

    const n = Number(size);
    const info = matrixInfo(matrix, 256);
    if (!info.valid && mode === "decrypt") throw new Error("Matriks kunci tidak memiliki invers modulo 256.");
    const effectiveMatrix = mode === "encrypt" ? matrix : info.inverse;
    let input = values.slice();
    let pad = 0;
    if (mode === "encrypt") {
      pad = (n - input.length % n) % n;
      input.push(...Array(pad).fill(0));
    } else {
      const metaPad = metadata && metadata.padding;
      if (!metadata || !Array.isArray(metadata.tails) || metadata.size !== n || !Number.isInteger(metaPad) || metaPad < 0 || metaPad >= n) {
        if (input.length % n !== 0) throw new Error("Dekripsi Hill citra memerlukan metadata JSON pendamping untuk blok padding.");
        pad = 0;
      } else {
        pad = metaPad;
        const tail = metadata.tails[metadata.channelIndex] || [];
        input.push(...tail);
        if (input.length % n !== 0 || input.length - pad !== values.length) throw new Error("Metadata padding tidak cocok dengan citra ini.");
      }
    }
    const transformed = [];
    for (let offset = 0; offset < input.length; offset += n) {
      transformed.push(...matrixMultiplyVector(effectiveMatrix, input.slice(offset, offset + n), 256));
    }
    if (mode === "encrypt") return { values: transformed.slice(0, values.length), padding: pad, tail: transformed.slice(values.length) };
    return { values: transformed.slice(0, values.length), padding: pad, tail: [] };
  }

  function transformImage(imageData, options) {
    const { width, height, data } = imageData;
    const pixelCount = width * height;
    const output = new Uint8ClampedArray(data);
    const channelResults = [];
    for (let channel = 0; channel < 3; channel++) {
      const values = new Array(pixelCount);
      for (let pixel = 0; pixel < pixelCount; pixel++) values[pixel] = data[pixel * 4 + channel];
      const metadata = options.metadata ? { ...options.metadata, channelIndex: channel } : null;
      const transformed = imageChannelTransform(values, { ...options, metadata });
      for (let pixel = 0; pixel < pixelCount; pixel++) output[pixel * 4 + channel] = transformed.values[pixel];
      channelResults.push(transformed);
    }
    return {
      imageData: new ImageData(output, width, height),
      padding: channelResults[0].padding,
      tails: channelResults.map(result => result.tail),
      width, height, algorithm: options.algorithm, size: Number(options.size),
      mode: options.mode, matrix: options.matrix, key: options.key
    };
  }

  window.CryptoLab = { mod, gcd, extendedGcd, modularInverse, determinant, inverseMatrix, matrixInfo, normalizeText, cleanTextKey, runText, transformImage };
})();
