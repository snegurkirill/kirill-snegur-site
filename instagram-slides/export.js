/* A single constant-rate video track. Use length-prefixed AVC with no reordering. */
function makeMP4(samples, config, w, h, fps) {
  const b = (...x) => Uint8Array.of(...x),
    word = (x) => b(x >>> 8, x),
    num = (x) => b(x >>> 24, x >>> 16, x >>> 8, x);
  const bytes = (s) => new TextEncoder().encode(s),
    zero = (n) => new Uint8Array(n);
  const cat = (...parts) => {
    let a = new Uint8Array(parts.reduce((v, p) => v + p.length, 0)),
      off = 0;
    for (const p of parts) {
      a.set(p, off);
      off += p.length;
    }
    return a;
  };
  const atom = (type, ...parts) =>
    cat(num(8 + parts.reduce((s, p) => s + p.length, 0)), bytes(type), ...parts);
  const full = (type, flags, ...parts) => atom(type, num(flags), ...parts);
  const ftyp = atom("ftyp", bytes("isom"), num(512), bytes("isomiso2avc1mp41"));
  const matrix = cat(...[65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824].map(num));
  const n = samples.length,
    clock = cat(zero(8), num(fps), num(n));
  const mvhd = full("mvhd", 0, clock, num(65536), word(256), zero(10), matrix, zero(24), num(2));
  const tkhd = full(
    "tkhd",
    7,
    zero(8),
    num(1),
    num(0),
    num(n),
    zero(16),
    matrix,
    num(w * 65536),
    num(h * 65536),
  );
  const mdhd = full("mdhd", 0, clock, word(0x55c4), word(0));
  const hdlr = full("hdlr", 0, num(0), bytes("vide"), zero(12), bytes("VideoHandler\0"));
  const vmhd = full("vmhd", 1, zero(8));
  const dinf = atom("dinf", full("dref", 0, num(1), full("url ", 1)));
  const entry = atom(
    "avc1",
    zero(6),
    word(1),
    zero(16),
    word(w),
    word(h),
    num(72 << 16),
    num(72 << 16),
    num(0),
    word(1),
    zero(32),
    word(24),
    word(65535),
    atom("avcC", new Uint8Array(config)),
  );
  const keys = samples.flatMap((s, i) => (s.key ? [num(i + 1)] : []));
  function movie(offset) {
    const stbl = atom(
      "stbl",
      full("stsd", 0, num(1), entry),
      full("stts", 0, num(1), num(n), num(1)),
      full("stss", 0, num(keys.length), ...keys),
      full("stsc", 0, num(1), num(1), num(n), num(1)),
      full("stsz", 0, num(0), num(n), ...samples.map((s) => num(s.data.length))),
      full("stco", 0, num(1), num(offset)),
    );
    return atom("moov", mvhd, atom("trak", tkhd, atom("mdia", mdhd, hdlr, atom("minf", vmhd, dinf, stbl))));
  }
  const moov = movie(ftyp.length + movie(0).length + 8);
  return new Blob(
    [
      ftyp,
      moov,
      num(8 + samples.reduce((v, s) => v + s.data.length, 0)),
      bytes("mdat"),
      ...samples.map((s) => s.data),
    ],
    { type: "video/mp4" },
  );
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function encode(canvas, render, fps, count, update, signal) {
  const { width, height } = canvas;
  const bitrate = Math.round(width * height * fps * 0.18);
  const cfg = {
    codec: width > 1080 ? "avc1.420033" : "avc1.42002a",
    width,
    height,
    framerate: fps,
    bitrate,
    latencyMode: "realtime",
    avc: { format: "avc" },
  };
  const check = () => signal.throwIfAborted();
  if (window.VideoEncoder && window.VideoFrame) {
    const samples = [];
    let config, err, encoder;
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (!support.supported) throw Error("AVC unavailable");
      encoder = new VideoEncoder({
        output(chunk, meta) {
          if (meta?.decoderConfig?.description) config = meta.decoderConfig.description;
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          samples.push({ key: chunk.type === "key", data, time: chunk.timestamp });
        },
        error: (e) => {
          err = e;
        },
      });
      encoder.configure(cfg);
      update(0, "MP4");
      for (let f = 0; f < count; f++) {
        check();
        if (err) throw err;
        render(f);
        const stamp = (i) => Math.round((i * 1e6) / fps);
        const frame = new VideoFrame(canvas, { timestamp: stamp(f), duration: stamp(f + 1) - stamp(f) });
        try {
          encoder.encode(frame, { keyFrame: f % fps === 0 });
        } finally {
          frame.close();
        }
        if (f % 5 === 0) {
          update((f + 1) / count, "MP4");
          await sleep(1);
        }
        while (encoder.encodeQueueSize > 5) {
          check();
          if (err) throw err;
          await sleep(5);
        }
      }
      await encoder.flush();
      check();
      if (
        err ||
        !config ||
        samples.length !== count ||
        samples.some((s, i) => i && s.time <= samples[i - 1].time)
      )
        throw Error("Incomplete AVC track");
      return { blob: makeMP4(samples, config, width, height, fps), ext: "mp4" };
    } catch (error) {
      check();
      console.warn("Using real-time export", error.message);
    } finally {
      if (encoder && encoder.state !== "closed") encoder.close();
    }
  }
  // Real-time fallback for devices without a WebCodecs AVC encoder.
  if (!window.MediaRecorder || !canvas.captureStream)
    throw Error("Для экспорта откройте страницу в Chrome или Edge на компьютере.");
  const mimeType = ["video/mp4;codecs=avc1.42E033", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(
    (t) => MediaRecorder.isTypeSupported(t),
  );
  if (!mimeType)
    throw Error("Браузер не поддерживает запись видео. Попробуйте Chrome или Edge на компьютере.");
  const ext = mimeType.includes("mp4") ? "mp4" : "webm",
    parts = [];
  const stream = canvas.captureStream(fps);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    update(0, ext.toUpperCase() + " · Оставьте вкладку открытой");
    render(0);
    recorder.start();
    const start = performance.now();
    for (let i = 0; i < count; i++) {
      check();
      if (document.hidden) throw Error("Повторите экспорт, оставив вкладку открытой.");
      render(i);
      if (i % 3 === 0) update(i / count, ext.toUpperCase() + " · Оставьте вкладку открытой");
      await sleep(Math.max(0, start + ((i + 1) * 1000) / fps - performance.now()));
    }
    recorder.stop();
    await stopped;
    check();
    if (!parts.length) throw Error("Не удалось записать видео. Попробуйте Chrome на компьютере.");
    return { blob: new Blob(parts, { type: "video/" + ext }), ext };
  } finally {
    if (recorder?.state === "recording") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }
}
