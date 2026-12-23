(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const state = {
    image: null, outputImage: null, outputUrl: null, metadata: null, textResult: null,
    textDecryptTrim: 0, imageName: "", outputMode: null
  };
  const presets = {
    2: [[3, 3], [2, 5]],
    3: [[6, 24, 1], [13, 16, 10], [20, 17, 15]]
  };

  const inputType = $("inputType");
  const algorithm = $("algorithm");
  const mode = $("mode");
  const matrixSize = $("matrixSize");
  const textInput = $("textInput");
  const textOutput = $("textOutput");
  const matrixGrid = $("matrixGrid");
  const inputCanvas = $("inputCanvas");
  const outputCanvas = $("outputCanvas");
  const ctxInput = inputCanvas.getContext("2d", { willReadFrequently: true });
  const ctxOutput = outputCanvas.getContext("2d", { willReadFrequently: true });

  function getMatrix() {
    const n = Number(matrixSize.value);
    return Array.from({ length: n }, (_, row) =>
      Array.from({ length: n }, (_, col) => {
        const value = Number(matrixGrid.querySelector(`[data-row="${row}"][data-col="${col}"]`)?.value);
        return Number.isFinite(value) ? Math.trunc(value) : 0;
      })
    );
  }

  function writeMatrix(matrix) {
    matrix.forEach((row, r) => row.forEach((value, c) => {
      const field = matrixGrid.querySelector(`[data-row="${r}"][data-col="${c}"]`);
      if (field) field.value = value;
    }));
    validateControls();
  }

  function buildMatrixInputs() {
    const n = Number(matrixSize.value);
    matrixGrid.style.gridTemplateColumns = `repeat(${n}, 54px)`;
    matrixGrid.innerHTML = "";
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const field = document.createElement("input");
        field.type = "number";
        field.step = "1";
        field.value = presets[n][row][col];
        field.className = "matrix-cell";
        field.setAttribute("aria-label", `Elemen matriks baris ${row + 1} kolom ${col + 1}`);
        field.dataset.row = String(row);
        field.dataset.col = String(col);
        field.addEventListener("input", () => { clearOutput(); validateControls(); });
        matrixGrid.appendChild(field);
      }
    }
    validateControls();
  }

  function config() {
    return {
      type: inputType.value,
      algorithm: algorithm.value,
      mode: mode.value,
      size: Number(matrixSize.value),
      key: $("vigenereKey").value,
      matrix: getMatrix(),
      modulus: inputType.value === "text" ? 26 : 256
    };
  }

  function validateControls() {
    const cfg = config();
    const hill = cfg.algorithm === "hill";
    const info = hill ? CryptoLab.matrixInfo(cfg.matrix, cfg.modulus) : null;
    const valid = !hill || info.valid;
    $("processButton").disabled = !valid;
    $("keyStatus").classList.toggle("invalid", !valid);
    if (hill) {
      const determinant = info.determinant;
      const invMatrix = info.inverse
        ? `<div class="valid">K<sup>−1</sup> mod ${cfg.modulus} = <strong>${info.inverse.map(row => `[${row.join(", ")}]`).join(" ")}</strong></div>`
        : `<div class="invalid">Matriks tidak memiliki invers; proses diblokir.</div>`;
      $("matrixStatus").innerHTML =
        `<div class="${valid ? "valid" : "invalid"}">det(K) mod ${cfg.modulus} = <strong>${info.determinantMod}</strong> · gcd(${info.determinant}, ${cfg.modulus}) = <strong>${CryptoLab.gcd(determinant, cfg.modulus)}</strong></div>` +
        `<div>det(K)<sup>−1</sup> mod ${cfg.modulus} = <strong>${info.inverseDet === null ? "tidak ada" : info.inverseDet}</strong></div>${invMatrix}`;
      $("keyStatus").innerHTML = `<span class="status-dot"></span>${valid ? `Matriks valid · mod ${cfg.modulus}` : "Matriks tidak invertible"}`;
    } else {
      const keyValid = cfg.type === "text" ? CryptoLab.cleanTextKey(cfg.key).length > 0 : cfg.key.length > 0;
      $("processButton").disabled = !keyValid;
      $("keyStatus").classList.toggle("invalid", !keyValid);
      $("keyStatus").innerHTML = `<span class="status-dot"></span>${keyValid ? "Kunci siap diproses" : "Kunci tidak boleh kosong"}`;
    }
    const hasImage = Boolean(state.image);
    if (cfg.type === "image" && !hasImage) $("processButton").disabled = true;
    $("algorithmBadge").textContent = cfg.algorithm === "hill" ? "Hill Cipher" : "Vigenère";
    $("modulusBadge").textContent = `mod ${cfg.modulus}`;
    $("matrixSizeField").classList.toggle("hidden", !hill);
    $("hillKeyPanel").classList.toggle("hidden", !hill);
    $("vigenereKeyPanel").classList.toggle("hidden", hill);
    $("keyHint").textContent = cfg.type === "text" ? "Huruf A–Z · diulang sepanjang pesan" : "Byte UTF-8 · diulang pada kanal RGB";
    $("keyHint").classList.toggle("hidden", cfg.type !== "text" && cfg.algorithm === "hill");
    $("operationHint").textContent = cfg.type === "text"
      ? "Huruf alfabet diproses dengan aritmetika modulo 26."
      : "Kanal R, G, B diproses modulo 256; kanal alpha dipertahankan.";
    $("processButton").innerHTML = `${cfg.mode === "encrypt" ? "Enkripsi" : "Dekripsi"} ${cfg.type === "image" ? "citra" : "pesan"} <span>↗</span>`;
    $("inputTypeTag").textContent = cfg.type === "text" ? "TEXT / A–Z" : "IMAGE / RGB";
    $("textInput").classList.toggle("hidden", cfg.type !== "text");
    $("imageInputArea").classList.toggle("hidden", cfg.type !== "image");
    $("textOutput").classList.toggle("hidden", cfg.type !== "text");
    $("imageOutputArea").classList.toggle("hidden", cfg.type !== "image");
    $("textAnalytics").classList.toggle("hidden", cfg.type !== "text");
    $("imageAnalytics").classList.toggle("hidden", cfg.type !== "image");
    $("analyticsMode").textContent = cfg.type === "text" ? "MODE TEKS" : "MODE FOTO";
    $("downloadButton").textContent = cfg.type === "text" ? "Unduh .txt" : "Unduh PNG lossless";
    if (cfg.type === "text") {
      const normalizedLength = CryptoLab.normalizeText(textInput.value).length;
      $("inputCount").textContent = `${normalizedLength} karakter · dinormalisasi A–Z`;
    } else {
      $("inputCount").textContent = state.image ? `${state.image.width} × ${state.image.height} px · RGB + alpha` : "Pilih atau unggah citra";
    }
  }

  function showMessage(message, isError = false) {
    $("processMessage").textContent = message;
    $("processMessage").classList.toggle("error", isError);
  }

  function charFrequency(text) {
    const counts = Array(26).fill(0);
    for (const char of CryptoLab.normalizeText(text)) counts[char.charCodeAt(0) - 65]++;
    return counts;
  }

  function displaySteps(result, cfg) {
    const head = $("stepsHead");
    const body = $("stepsBody");
    if (cfg.algorithm === "vigenere") {
      head.innerHTML = "<tr><th>#</th><th>PLAIN / CIPHER</th><th>NILAI</th><th>KEYSTREAM</th><th>OPERASI</th><th>HASIL</th></tr>";
      body.innerHTML = result.steps.map(step => `<tr><td>${step.index}</td><td>${step.input} <span class="muted-cell">(${step.inputValue})</span></td><td>${step.inputValue}</td><td>${step.key} <span class="muted-cell">(${step.keyValue})</span></td><td>${cfg.mode === "encrypt" ? `${step.inputValue} + ${step.keyValue} mod 26` : `${step.inputValue} − ${step.keyValue} mod 26`}</td><td>${step.output} <span class="muted-cell">(${step.outputValue})</span></td></tr>`).join("");
    } else {
      head.innerHTML = "<tr><th>BLOK</th><th>VEKTOR INPUT</th><th>OPERASI MOD 26</th><th>VEKTOR HASIL</th><th>HASIL HURUF</th></tr>";
      body.innerHTML = result.steps.map(step => `<tr><td>${step.index}</td><td>[${step.inputVector.join(", ")}]<br>${step.input}</td><td>K · P = [${step.matrix.map(row => `[${row.join(",")}]`).join(" ")}] · [${step.inputVector.join(", ")}]</td><td>[${step.outputVector.join(", ")}]</td><td>${step.output}</td></tr>`).join("");
    }
    $("stepsEmpty").classList.add("hidden");
    $("stepsTableWrap").classList.remove("hidden");
  }

  function drawTextCharts() {
    const canvas = $("frequencyCanvas");
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(230 * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const width = rect.width;
    const height = 230;
    ctx.clearRect(0, 0, width, height);
    const countsIn = charFrequency(textInput.value);
    const countsOut = charFrequency(textOutput.value);
    const max = Math.max(1, ...countsIn, ...countsOut);
    const left = 20, right = 8, top = 14, bottom = 25;
    const plotH = height - top - bottom;
    ctx.strokeStyle = getCss("--line");
    ctx.fillStyle = getCss("--muted");
    ctx.font = "8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    for (let i = 0; i < 26; i++) {
      const groupW = (width - left - right) / 26;
      const center = left + groupW * i + groupW / 2;
      const barW = Math.max(2, groupW * .31);
      const h1 = countsIn[i] / max * plotH;
      const h2 = countsOut[i] / max * plotH;
      ctx.fillStyle = "#bc4f32";
      ctx.fillRect(center - barW - 1, top + plotH - h1, barW, h1);
      ctx.fillStyle = "#587e9a";
      ctx.fillRect(center + 1, top + plotH - h2, barW, h2);
      ctx.fillStyle = getCss("--muted");
      ctx.fillText(String.fromCharCode(65 + i), center, height - 8);
    }
    ctx.beginPath(); ctx.moveTo(left, top + plotH); ctx.lineTo(width - right, top + plotH);
    ctx.strokeStyle = getCss("--line-strong"); ctx.stroke();
  }

  function getCss(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function drawImagePreview(canvas, ctx, imageData) {
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    ctx.putImageData(imageData, 0, 0);
    canvas.style.display = "block";
    const frame = canvas.parentElement;
    frame.style.aspectRatio = `${imageData.width} / ${imageData.height}`;
    frame.style.minHeight = "0";
    const placeholder = canvas === inputCanvas ? $("inputCanvasPlaceholder") : $("outputCanvasPlaceholder");
    placeholder.classList.add("hidden");
  }

  function imageDataFromCanvas(canvas, ctx) {
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  function loadImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showMessage("File yang dipilih bukan citra yang didukung.", true);
      return;
    }
    const image = new Image();
    image.onload = () => {
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      inputCanvas.width = width;
      inputCanvas.height = height;
      ctxInput.clearRect(0, 0, width, height);
      ctxInput.drawImage(image, 0, 0, width, height);
      state.image = imageDataFromCanvas(inputCanvas, ctxInput);
      state.imageName = file.name.replace(/\.[^.]+$/, "") || "citra";
      state.metadata = null;
      clearOutput();
      drawImagePreview(inputCanvas, ctxInput, state.image);
      $("inputImageInfo").textContent = `${width} × ${height} px · ${file.name}`;
      validateControls();
      URL.revokeObjectURL(image.src);
      showMessage("Citra berhasil dimuat ke browser.");
    };
    image.onerror = () => showMessage("Citra tidak dapat dibaca.", true);
    image.src = URL.createObjectURL(file);
  }

  function renderSample(name) {
    const width = name === "geometry" ? 301 : 300;
    const height = name === "geometry" ? 181 : 180;
    inputCanvas.width = width; inputCanvas.height = height;
    const ctx = ctxInput;
    const image = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (name === "gradient") {
          image.data[i] = Math.round(x / (width - 1) * 255);
          image.data[i + 1] = Math.round(y / (height - 1) * 255);
          image.data[i + 2] = Math.round((1 - x / (width - 1)) * (1 - y / (height - 1)) * 255);
        } else if (name === "geometry") {
          const block = (Math.floor(x / 30) + Math.floor(y / 30)) % 2;
          const circle = Math.hypot(x - 150, y - 90) < 52;
          const stripe = ((x + y) % 38) < 5;
          const color = circle ? [224, 112, 73] : stripe ? [42, 75, 68] : block ? [224, 218, 198] : [244, 241, 230];
          image.data[i] = color[0]; image.data[i + 1] = color[1]; image.data[i + 2] = color[2];
        } else {
          const card = x > 24 && x < 276 && y > 22 && y < 158;
          const top = card && y < 78;
          let color = card ? (top ? [31, 83, 66] : [248, 247, 239]) : [230, 233, 225];
          const mark = card && x > 43 && x < 68 && y > 38 && y < 63;
          if (mark) color = [226, 173, 68];
          const line1 = card && y > 94 && y < 98 && x > 45 && x < 170;
          const line2 = card && y > 108 && y < 112 && x > 45 && x < 225;
          if (line1 || line2) color = [64, 86, 73];
          image.data[i] = color[0]; image.data[i + 1] = color[1]; image.data[i + 2] = color[2];
        }
        image.data[i + 3] = 255;
      }
    }
    if (name === "udinus") {
      ctx.putImageData(image, 0, 0);
      ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.fillText("UDINUS", 78, 55);
      ctx.fillStyle = "#3e5849"; ctx.font = "bold 12px Arial"; ctx.fillText("KARTU IDENTITAS", 48, 132);
      ctx.fillStyle = "#777"; ctx.font = "8px Arial"; ctx.fillText("UNIVERSITAS DIAN NUSWANTORO", 48, 145);
    } else ctx.putImageData(image, 0, 0);
    state.image = imageDataFromCanvas(inputCanvas, ctxInput);
    state.imageName = name === "udinus" ? "kartu-udinus" : name === "geometry" ? "pola-geometris" : "gradien-rgb";
    state.metadata = null;
    clearOutput();
    drawImagePreview(inputCanvas, ctxInput, state.image);
    $("inputImageInfo").textContent = `${width} × ${height} px · gambar uji bawaan`;
    validateControls();
    showMessage("Gambar uji siap diproses.");
  }

  function clearOutput() {
    state.outputImage = null;
    state.outputUrl = null;
    state.textResult = null;
    textOutput.value = "";
    outputCanvas.style.display = "none";
    outputCanvas.parentElement.style.aspectRatio = "";
    outputCanvas.parentElement.style.minHeight = "";
    $("outputCanvasPlaceholder").classList.remove("hidden");
    $("outputImageInfo").textContent = "Belum diproses";
    $("outputCount").textContent = "Output menunggu proses";
    $("paddingMeta").textContent = "";
    $("outputTypeTag").textContent = "MENUNGGU PROSES";
    $("downloadButton").disabled = true;
    $("downloadMetadata").classList.add("hidden");
    $("useOutput").disabled = true;
    $("stepsEmpty").classList.remove("hidden");
    $("stepsTableWrap").classList.add("hidden");
    $("metricsEmpty").classList.remove("hidden");
    $("metricsGrid").classList.add("hidden");
    $("pixelsEmpty").classList.remove("hidden");
    $("pixelSamples").classList.add("hidden");
    drawTextCharts();
  }

  function processText(cfg) {
    state.outputMode = cfg.mode;
    const result = CryptoLab.runText({ text: textInput.value, algorithm: cfg.algorithm, mode: cfg.mode, key: cfg.key, matrix: cfg.matrix, size: cfg.size });
    let output = result.result;
    let trimmed = 0;
    if (cfg.mode === "decrypt" && state.textDecryptTrim > 0 && state.textDecryptTrim <= output.length) {
      trimmed = state.textDecryptTrim;
      output = output.slice(0, -trimmed);
    }
    textOutput.value = output;
    state.textResult = { ...result, result: output };
    displaySteps(result, cfg);
    $("outputTypeTag").textContent = cfg.mode === "encrypt" ? "CIPHERTEXT" : "PLAINTEXT";
    $("outputCount").textContent = `${output.length} karakter${result.padding ? ` · padding ${result.padding}×X` : trimmed ? ` · ${trimmed} padding X dihapus` : ""}`;
    $("downloadButton").disabled = false;
    $("useOutput").disabled = false;
    drawTextCharts();
    const keyStream = cfg.algorithm === "vigenere" ? ` · keystream ${result.steps.slice(0, 18).map(s => s.key).join("")}${result.steps.length > 18 ? "…" : ""}` : "";
    const paddingMessage = result.padding ? ` Padding ${result.padding} karakter X ditambahkan.` : trimmed ? ` Padding ${trimmed} karakter dipangkas berdasarkan sesi.` : "";
    showMessage(`${cfg.mode === "encrypt" ? "Enkripsi" : "Dekripsi"} teks selesai.${paddingMessage}${keyStream}`);
    return output;
  }

  function processImage(cfg) {
    if (!state.image) throw new Error("Pilih atau unggah citra terlebih dahulu.");
    state.outputMode = cfg.mode;
    let metadata = cfg.mode === "decrypt" ? state.metadata : null;
    if (metadata) {
      if (metadata.width !== state.image.width || metadata.height !== state.image.height ||
          metadata.algorithm !== "hill" || cfg.algorithm !== "hill" ||
          metadata.size !== cfg.size || JSON.stringify(metadata.matrix) !== JSON.stringify(cfg.matrix) ||
          !Number.isInteger(metadata.padding) || metadata.padding < 0 || metadata.padding >= cfg.size ||
          !Array.isArray(metadata.tails) || metadata.tails.length !== 3 ||
          metadata.tails.some(tail => !Array.isArray(tail) || tail.length !== metadata.padding ||
            tail.some(value => !Number.isInteger(value) || value < 0 || value > 255)) ||
          (metadata.width * metadata.height + metadata.padding) % cfg.size !== 0) {
        throw new Error("Metadata tidak cocok dengan dimensi, algoritma, atau matriks aktif.");
      }
    }
    const result = CryptoLab.transformImage(state.image, {
      algorithm: cfg.algorithm, mode: cfg.mode, key: cfg.key,
      matrix: cfg.matrix, size: cfg.size, metadata
    });
    state.outputImage = result.imageData;
    drawImagePreview(outputCanvas, ctxOutput, result.imageData);
    state.outputUrl = outputCanvas.toDataURL("image/png");
    $("outputImageInfo").textContent = `${result.width} × ${result.height} px · PNG lossless`;
    const paddingLabel = result.padding ? `padding ${result.padding} nilai/kanal` : "tanpa padding";
    $("paddingMeta").textContent = cfg.algorithm === "hill" ? paddingLabel : "";
    $("outputCount").textContent = `${result.width * result.height} piksel · kanal alpha utuh`;
    $("outputTypeTag").textContent = cfg.mode === "encrypt" ? "CITRA TERENKRIPSI" : "CITRA TERDEKRIPSI";
    $("downloadButton").disabled = false;
    $("useOutput").disabled = false;
    if (cfg.algorithm === "hill" && cfg.mode === "encrypt") {
      state.metadata = {
        format: "CryptoLab-Hill-Image-v1", width: result.width, height: result.height,
        algorithm: "hill", size: cfg.size, padding: result.padding,
        tails: result.tails, matrix: cfg.matrix
      };
      $("downloadMetadata").classList.remove("hidden");
    } else {
      state.metadata = cfg.mode === "decrypt" ? null : null;
      $("downloadMetadata").classList.add("hidden");
    }
    updateImageAnalytics(state.image, result.imageData);
    showMessage(`${cfg.mode === "encrypt" ? "Enkripsi" : "Dekripsi"} citra selesai · kanal RGB modulo 256 · ${paddingLabel}.`);
    return result;
  }

  function process() {
    const cfg = config();
    try {
      if (cfg.algorithm === "hill" && !CryptoLab.matrixInfo(cfg.matrix, cfg.modulus).valid) throw new Error(`Matriks Hill harus invertible pada mod ${cfg.modulus}.`);
      if (cfg.algorithm === "vigenere" && (cfg.type === "text" ? !CryptoLab.cleanTextKey(cfg.key) : !cfg.key.length)) throw new Error("Kunci tidak boleh kosong.");
      if (cfg.type === "text") processText(cfg);
      else processImage(cfg);
    } catch (error) {
      showMessage(error.message || "Operasi gagal.", true);
    }
  }

  function histogram(imageData) {
    const bins = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
    for (let i = 0; i < imageData.data.length; i += 4) {
      bins[0][imageData.data[i]]++;
      bins[1][imageData.data[i + 1]]++;
      bins[2][imageData.data[i + 2]]++;
    }
    return bins;
  }

  function drawHistogram(before, after) {
    const canvas = $("histogramCanvas");
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(250 * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const width = rect.width, height = 250, left = 29, right = 8, top = 11, bottom = 26;
    ctx.clearRect(0, 0, width, height);
    const histA = histogram(before), histB = histogram(after);
    const max = Math.max(1, ...histA.flatMap(channel => Array.from(channel)), ...histB.flatMap(channel => Array.from(channel)));
    const plotW = width - left - right, plotH = height - top - bottom;
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillStyle = getCss("--muted");
    for (let tick = 0; tick <= 4; tick++) {
      const y = top + plotH - (plotH * tick / 4);
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - right, y);
      ctx.strokeStyle = getCss("--line"); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(String(Math.round(max * tick / 4)), left - 5, y + 3);
    }
    const colors = [["rgba(188,79,50,.72)", "rgba(188,79,50,.28)"], ["rgba(66,137,104,.72)", "rgba(66,137,104,.28)"], ["rgba(69,117,161,.72)", "rgba(69,117,161,.28)"]];
    for (let channel = 0; channel < 3; channel++) {
      for (let bin = 0; bin < 256; bin++) {
        const x = left + bin / 256 * plotW;
        const hA = histA[channel][bin] / max * plotH;
        const hB = histB[channel][bin] / max * plotH;
        ctx.fillStyle = colors[channel][0]; ctx.fillRect(x, top + plotH - hA, Math.max(1, plotW / 256), hA);
        ctx.fillStyle = colors[channel][1]; ctx.fillRect(x, top + plotH - hB, Math.max(1, plotW / 256), hB);
      }
    }
    ctx.fillStyle = getCss("--muted"); ctx.textAlign = "center";
    ctx.fillText("0", left, height - 8); ctx.fillText("128", left + plotW / 2, height - 8); ctx.fillText("255", width - right, height - 8);
  }

  function correlationForDirection(data, width, height, dx, dy) {
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let y = 0; y < height - dy; y++) {
      for (let x = 0; x < width - dx; x++) {
        const first = (y * width + x) * 4;
        const second = ((y + dy) * width + x + dx) * 4;
        for (let channel = 0; channel < 3; channel++) {
          const xValue = data[first + channel], yValue = data[second + channel];
          n++; sx += xValue; sy += yValue;
          sxx += xValue * xValue; syy += yValue * yValue; sxy += xValue * yValue;
        }
      }
    }
    const denominator = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    return denominator === 0 ? 0 : (n * sxy - sx * sy) / denominator;
  }

  function shannonEntropy(bins) {
    const total = bins.reduce((sum, value) => sum + value, 0);
    if (!total) return 0;
    return bins.reduce((entropy, value) => {
      if (!value) return entropy;
      const probability = value / total;
      return entropy - probability * Math.log2(probability);
    }, 0);
  }

  function calculateMetrics(before, after) {
    const a = before.data, b = after.data;
    let sumSquare = 0, sumAbsolute = 0, changedSamples = 0, sampleCount = 0;
    const channelBins = Array.from({ length: 3 }, () => new Uint32Array(256));
    const combinedBins = new Uint32Array(256);
    for (let i = 0; i < a.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) {
        const source = a[i + channel], output = b[i + channel];
        const difference = source - output;
        sumSquare += difference * difference;
        sumAbsolute += Math.abs(difference);
        if (source !== output) changedSamples++;
        sampleCount++;
        channelBins[channel][output]++;
        combinedBins[output]++;
      }
    }
    const mse = sampleCount ? sumSquare / sampleCount : 0;
    const psnr = mse === 0 ? Infinity : 10 * Math.log10(255 * 255 / mse);
    const channelEntropy = channelBins.map(shannonEntropy);
    return {
      entropy: shannonEntropy(combinedBins),
      channelEntropy,
      mse,
      psnr,
      npcr: sampleCount ? changedSamples / sampleCount * 100 : 0,
      uaci: sampleCount ? sumAbsolute / (sampleCount * 255) * 100 : 0,
      correlationHorizontal: correlationForDirection(b, before.width, before.height, 1, 0),
      correlationVertical: correlationForDirection(b, before.width, before.height, 0, 1),
      correlationDiagonal: correlationForDirection(b, before.width, before.height, 1, 1)
    };
  }

  function updateImageAnalytics(before, after) {
    drawHistogram(before, after);
    const metrics = calculateMetrics(before, after);
    const values = [
      ["SHANNON ENTROPY RGB", metrics.entropy.toFixed(4), "bits · distribusi RGB gabungan"],
      ["ENTROPY R", metrics.channelEntropy[0].toFixed(4), "bits · kanal merah"],
      ["ENTROPY G", metrics.channelEntropy[1].toFixed(4), "bits · kanal hijau"],
      ["ENTROPY B", metrics.channelEntropy[2].toFixed(4), "bits · kanal biru"],
      ["MSE", metrics.mse.toFixed(4), "rata-rata selisih kuadrat kanal RGB"],
      ["PSNR", Number.isFinite(metrics.psnr) ? `${metrics.psnr.toFixed(2)} dB` : "∞ dB", "dibanding citra input"],
      ["KORELASI HORIZONTAL", metrics.correlationHorizontal.toFixed(5), "kanal RGB · tetangga kiri/kanan"],
      ["KORELASI VERTIKAL", metrics.correlationVertical.toFixed(5), "kanal RGB · tetangga atas/bawah"],
      ["KORELASI DIAGONAL", metrics.correlationDiagonal.toFixed(5), "kanal RGB · tetangga diagonal"],
      ["NPCR", `${metrics.npcr.toFixed(2)}%`, "persentase nilai kanal RGB yang berubah"],
      ["UACI", `${metrics.uaci.toFixed(2)}%`, "rata-rata perubahan kanal · skala 0–255"]
    ];
    $("metricsGrid").innerHTML = values.map(([label, value, note]) => `<article class="metric-card"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></article>`).join("");
    $("metricsEmpty").classList.add("hidden"); $("metricsGrid").classList.remove("hidden");
    const makeGrid = image => {
      const values = [];
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        values.push(y < image.height && x < image.width ? image.data[(y * image.width + x) * 4] : "—");
      }
      return values.map(value => `<span class="pixel-value" style="${typeof value === "number" ? `background:rgb(255,${Math.round(180 - value * .35)},0);color:#111;` : ""}">${value}</span>`).join("");
    };
    $("pixelSamples").innerHTML = `<div class="pixel-sample"><h4>INPUT · Kanal R</h4><div class="pixel-grid">${makeGrid(before)}</div></div><div class="pixel-sample"><h4>OUTPUT · Kanal R</h4><div class="pixel-grid">${makeGrid(after)}</div></div>`;
    $("pixelsEmpty").classList.add("hidden"); $("pixelSamples").classList.remove("hidden");
  }

  function useOutputAsInput() {
    const cfg = config();
    if (cfg.type === "text" && state.textResult) {
      textInput.value = textOutput.value;
      state.textDecryptTrim = mode.value === "decrypt" ? 0 : state.textResult.padding || 0;
      if (mode.value !== "decrypt") mode.value = "decrypt";
      validateControls();
      showMessage("Output teks dipindahkan ke input dan mode dekripsi diaktifkan.");
    } else if (cfg.type === "image" && state.outputImage) {
      state.image = new ImageData(new Uint8ClampedArray(state.outputImage.data), state.outputImage.width, state.outputImage.height);
      state.outputImage = null;
      outputCanvas.style.display = "none";
      $("outputCanvasPlaceholder").classList.remove("hidden");
      $("inputImageInfo").textContent = `${state.image.width} × ${state.image.height} px · output sesi`;
      drawImagePreview(inputCanvas, ctxInput, state.image);
      if (mode.value !== "decrypt") mode.value = "decrypt";
      validateControls();
      showMessage("Output citra menjadi input; metadata padding sesi tetap tersedia.");
    }
    clearOutput();
  }

  function downloadText() {
    const blob = new Blob([textOutput.value], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${state.imageName || "cryptolab"}-${state.outputMode === "encrypt" ? "ciphertext" : "plaintext"}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function downloadImage() {
    if (!state.outputUrl) return;
    const link = document.createElement("a");
    link.href = state.outputUrl;
    link.download = `${state.imageName || "cryptolab"}-${state.outputMode === "encrypt" ? "encrypted" : "decrypted"}.png`;
    link.click();
  }

  function downloadMetadataFile() {
    if (!state.metadata) return;
    const blob = new Blob([JSON.stringify(state.metadata, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${state.imageName || "cryptolab"}-hill-metadata.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  $("processButton").addEventListener("click", process);
  $("algorithm").addEventListener("change", () => { clearOutput(); validateControls(); });
  $("inputType").addEventListener("change", () => {
    state.textDecryptTrim = 0;
    clearOutput();
    if (inputType.value === "text" && algorithm.value === "vigenere") $("vigenereKey").value = CryptoLab.cleanTextKey($("vigenereKey").value);
    validateControls();
  });
  $("mode").addEventListener("change", () => { state.textDecryptTrim = 0; clearOutput(); validateControls(); });
  $("matrixSize").addEventListener("change", () => { clearOutput(); buildMatrixInputs(); });
  $("vigenereKey").addEventListener("input", () => {
    if (inputType.value === "text" && algorithm.value === "vigenere") {
      const filtered = CryptoLab.cleanTextKey($("vigenereKey").value);
      if ($("vigenereKey").value !== filtered) $("vigenereKey").value = filtered;
    }
    clearOutput();
    validateControls();
  });
  textInput.addEventListener("input", () => {
    state.textDecryptTrim = 0;
    clearOutput();
    validateControls();
  });
  $("presetKey").addEventListener("click", () => writeMatrix(presets[Number(matrixSize.value)]));
  $("randomKey").addEventListener("click", () => {
    const n = Number(matrixSize.value), modulus = inputType.value === "text" ? 26 : 256;
    let candidate;
    do {
      candidate = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(Math.random() * modulus)));
    } while (!CryptoLab.matrixInfo(candidate, modulus).valid);
    writeMatrix(candidate);
  });
  $("resetButton").addEventListener("click", () => {
    textInput.value = "";
    $("vigenereKey").value = "CRYPTO";
    state.image = null; state.metadata = null; state.imageName = "";
    inputCanvas.style.display = "none";
    inputCanvas.parentElement.style.aspectRatio = "";
    inputCanvas.parentElement.style.minHeight = "";
    $("inputCanvasPlaceholder").classList.remove("hidden");
    $("inputImageInfo").textContent = "Belum ada citra";
    state.textDecryptTrim = 0;
    writeMatrix(presets[Number(matrixSize.value)]);
    clearOutput();
    validateControls();
    showMessage("Workspace direset.");
  });
  $("useOutput").addEventListener("click", useOutputAsInput);
  $("downloadButton").addEventListener("click", () => inputType.value === "text" ? downloadText() : downloadImage());
  $("downloadMetadata").addEventListener("click", downloadMetadataFile);
  document.querySelectorAll(".sample-button").forEach(button => button.addEventListener("click", () => renderSample(button.dataset.sample)));
  $("imageFile").addEventListener("change", event => {
    loadImageFile(event.target.files[0]);
    event.target.value = "";
  });
  const dropZone = $("dropZone");
  ["dragenter", "dragover"].forEach(eventName => dropZone.addEventListener(eventName, event => {
    event.preventDefault(); dropZone.classList.add("dragover");
  }));
  ["dragleave", "drop"].forEach(eventName => dropZone.addEventListener(eventName, event => {
    event.preventDefault(); dropZone.classList.remove("dragover");
  }));
  dropZone.addEventListener("drop", event => loadImageFile(event.dataTransfer.files[0]));
  $("metadataFile").addEventListener("change", event => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (data.format !== "CryptoLab-Hill-Image-v1" || !Array.isArray(data.tails) || data.tails.length !== 3) throw new Error("Format metadata tidak dikenali.");
        state.metadata = data;
        showMessage("Metadata padding dimuat. Pilih citra terenkripsi yang sesuai untuk dekripsi.");
      } catch (error) { showMessage(error.message || "Metadata JSON tidak valid.", true); }
      event.target.value = "";
    };
    reader.onerror = () => showMessage("File metadata tidak dapat dibaca.", true);
    reader.readAsText(file);
  });
  $("themeToggle").addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("themeIcon").textContent = dark ? "☀" : "☾";
    $("themeLabel").textContent = dark ? "Light mode" : "Dark mode";
    $("themeToggle").setAttribute("aria-label", dark ? "Ganti ke tema terang" : "Ganti ke tema gelap");
    drawTextCharts();
    if (state.image && state.outputImage) drawHistogram(state.image, state.outputImage);
  });
  window.addEventListener("resize", () => { drawTextCharts(); if (state.image && state.outputImage) drawHistogram(state.image, state.outputImage); });

  buildMatrixInputs();
  validateControls();
  drawTextCharts();
})();
