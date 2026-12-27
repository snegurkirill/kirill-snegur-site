const $ = (id) => document.getElementById(id);
const paths = {
  pen: "M4 20l5-1L20 8l-4-4L5 15zM13 7l4 4",
  undo: "M3 5v6h6M3.3 11a9 9 0 1 1 2.2 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  upload: "M12 15V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  expand: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",
  shrink: "M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5",

  play: "M7 5.2Q7 4 8.3 4.7l11 6.6q1.2.7 0 1.4l-11 6.6Q7 20 7 18.8Z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  next: "M5 6l10 6-10 6ZM18 5v14",
  back: "M19 6 9 12l10 6ZM6 5v14",
  loop: "M17 2l4 4-4 4M3 11V9q0-3 3-3h15M7 22l-4-4 4-4m14-1v2q0 3-3 3H3",

  left: "M20 12H4m6-6-6 6 6 6",
  right: "M4 12h16m-6-6 6 6-6 6",

  replace: "M4 10V5h5m-5 5a8.3 8.3 0 0 1 15-3m1 7v5h-5m5-5a8.3 8.3 0 0 1-15 3",
};
function icon(k) {
  return (
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="' +
    (["play", "pause", "next", "back"].includes(k) ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
document.querySelectorAll("i[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const state = { mode: "focus", curve: "preset", dir: 1, bg: "#fdf1d5", duration: 1 };
const defaults = { ...state };
let images = [],
  original = [],
  pos = 0,
  playing = false,
  loop = true,
  then = 0,
  raf,
  notice,
  dragIndex,
  replaceAt,
  job,
  url;
function draw(ctx, turn) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  ctx.fillStyle = state.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const a of positions(turn, state.mode, state.curve, state.dir)) {
    const img = images[a.id];
    const iw = img.width,
      ih = img.height,
      ratio = 646 / 968;
    const sw = Math.min(iw, ih * ratio),
      sh = sw / ratio;
    const left = Math.round(w * (a.x - a.w / 2)),
      right = Math.round(w * (a.x + a.w / 2));
    const top = Math.round((h - (w * a.w) / ratio) / 2);
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, left, top, right - left, h - 2 * top);
  }
}
const view = $("view").getContext("2d", { alpha: false });
function range(el) {
  el.style.setProperty("--progress", ((el.value - el.min) / (el.max - el.min)) * 100 + "%");
}
function format(sec) {
  return "0:" + sec.toFixed(1).padStart(4, "0");
}
function paint() {
  if (images.length === 3) draw(view, pos);
  $("elapsed").textContent = format(pos * state.duration);
  $("total").textContent = format(3 * state.duration);
  $("timeline").value = pos * 1000;
  range($("timeline"));
}
function tick(t) {
  if (!playing) return;
  pos += Math.max(0, t - then) / (state.duration * 1000);
  then = t;
  if (pos >= 3) {
    if (loop) pos %= 3;
    else {
      pos = 3;
      pause();
    }
  }
  paint();
  if (playing) raf = requestAnimationFrame(tick);
}
function pause() {
  cancelAnimationFrame(raf);
  playing = false;
  $("play").innerHTML = icon("play");
  $("play").title = "Воспроизвести (пробел)";
}
function toggle() {
  if (playing) return pause();
  if (images.length !== 3) return;
  if (pos >= 3) pos = 0;
  then = performance.now();
  playing = true;
  $("play").innerHTML = icon("pause");
  $("play").title = "Пауза (пробел)";
  raf = requestAnimationFrame(tick);
}
$("view").onclick = $("play").onclick = toggle;
$("timeline").oninput = (e) => {
  pause();
  pos = +e.target.value / 1000;
  paint();
};
$("back").onclick = () => {
  pause();
  pos = (Math.ceil(pos - 0.0001) + 2) % 3;
  paint();
};
$("next").onclick = () => {
  pause();
  pos = (Math.floor(pos + 0.0001) + 1) % 3;
  paint();
};
$("loop").onclick = () => {
  $("loop").setAttribute("aria-pressed", (loop = !loop));
};
$("full").onclick = () => {
  const on = $("workspace").classList.toggle("expanded");
  $("full").innerHTML = icon(on ? "shrink" : "expand");
  $("full").title = on ? "Свернуть" : "Развернуть";
};
document.addEventListener("keydown", (e) => {
  if ($("modal").open) return;
  if (e.key === "Escape" && $("workspace").classList.contains("expanded")) $("full").click();
  if (e.target.matches("input,select,a") || e.defaultPrevented) return;
  if (e.target.matches("button") && e.code === "Space") return;
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  }
  if (e.key === "ArrowRight") $("next").click();
  if (e.key === "ArrowLeft") $("back").click();
});
function notify(msg) {
  $("toast").hidden = false;
  $("toast").textContent = msg;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").hidden = true), 4200);
}
async function load(src) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}
function choose(i) {
  replaceAt = i;
  $("file").multiple = i === null;
  $("file").value = "";
  $("file").click();
}
async function replace(list, i) {
  const files = Array.from(list);
  if (!original.length || modal.open) return;
  if (!files.length) return;
  if (files.length !== (i === null ? 3 : 1))
    return notify(i === null ? "Выберите три фотографии." : "Перетащите одно фото или сразу три.");
  $("replaceAll").disabled = $("reset").disabled = $("export").disabled = true;
  $("photos").inert = true;
  const results = await Promise.allSettled(files.map((file) => createImageBitmap(file)));
  $("replaceAll").disabled = $("reset").disabled = $("export").disabled = false;
  $("photos").inert = false;
  const added = results.filter((item) => item.status === "fulfilled").map((item) => item.value);
  if (added.length !== files.length) {
    added.forEach((img) => img.close());
    return notify("Не удалось открыть фото. Попробуйте JPEG, PNG или WebP.");
  }

  const old = i === null ? images : [images[i]];
  old.forEach((img) => {
    img.close?.();
  });
  if (i === null) images = added;
  else images[i] = added[0];
  pause();
  pos = i ?? 0;
  thumbs();
  paint();
}
$("file").onchange = (e) => replace(e.target.files, replaceAt);
$("replaceAll").onclick = () => choose(null);
function swap(i, j) {
  if (i === j) return;
  [images[i], images[j]] = [images[j], images[i]];
  thumbs();
  paint();
}
function thumbs() {
  $("photos").replaceChildren();
  images.forEach((img, i) => {
    const b = document.createElement("button");
    b.className = "slide-photo";
    b.draggable = true;
    b.title = "Заменить фото " + (i + 1) + " · Стрелки меняют порядок";
    b.innerHTML =
      '<canvas width="300" height="450" aria-hidden="true"></canvas><span>' +
      (i + 1) +
      "</span><i>" +
      icon("replace") +
      "</i>";
    b.setAttribute("aria-label", b.title);
    const scale = Math.max(300 / img.width, 450 / img.height);
    const w = img.width * scale,
      h = img.height * scale;
    b.firstChild.getContext("2d").drawImage(img, (300 - w) / 2, (450 - h) / 2, w, h);
    b.onclick = () => choose(i);
    b.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const j = (i + (e.key === "ArrowLeft" ? 2 : 1)) % 3;
      swap(i, j);
      $("photos").children[j].focus();
    };
    b.ondragstart = (e) => {
      dragIndex = i;
      e.dataTransfer.setData("text/plain", String(i));
      e.dataTransfer.effectAllowed = "move";
    };
    b.ondragend = () => (dragIndex = undefined);
    b.ondragover = (e) => {
      e.preventDefault();
      b.classList.add("over");
    };
    b.ondragleave = () => b.classList.remove("over");
    b.ondrop = (e) => {
      e.preventDefault();
      b.classList.remove("over");
      if (e.dataTransfer.files.length)
        replace(e.dataTransfer.files, e.dataTransfer.files.length === 3 ? null : i);
      else if (Number.isInteger(dragIndex)) swap(dragIndex, i);
      dragIndex = undefined;
    };
    let start;
    b.ontouchstart = (e) => (start = e.touches[0].clientX);
    b.ontouchend = (e) => {
      const dx = e.changedTouches[0].clientX - start;
      if (Math.abs(dx) > 40) {
        e.preventDefault();
        swap(i, (i + (dx > 0 ? 1 : 2)) % 3);
      }
    };
    $("photos").append(b);
  });
}
function speed(v) {
  state.duration = Math.min(5, Math.max(0.2, Math.round(v * 10) / 10 || 1));
  $("duration").value = state.duration.toFixed(1);
  $("speed").value = state.duration;
  range($("speed"));
  paint();
}
$("speed").oninput = (e) => speed(+e.target.value);
$("duration").onchange = (e) => speed(+e.target.value);
$("duration").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
function setColor(c) {
  if (!/^#?[\da-fA-F]{6}$/.test(c)) c = state.bg;
  state.bg = "#" + c.replace("#", "").toLowerCase();
  $("bg").value = state.bg;
  $("hex").value = state.bg.toUpperCase();
  paint();
}
$("bg").oninput = (e) => setColor(e.target.value);
$("hex").onchange = (e) => setColor(e.target.value.trim());
$("hex").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
function direction(dir) {
  state.dir = dir;
  document
    .querySelectorAll("#direction button")
    .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.val === dir));
  paint();
}
document.querySelectorAll("#direction button").forEach((b) => (b.onclick = () => direction(+b.dataset.val)));
$("layout").onchange = (e) => {
  state.mode = e.target.value;
  paint();
};
$("curve").onchange = () => {
  state.curve = $("curve").value;
  $("plot").setAttribute(
    "d",
    {
      linear: "M1 16L19 2",
      sine: "M1 16C9 16 11 2 19 2",
      expo: "M1 16C19 16 1 2 19 2",
      preset: "M1 16C17 16 3 2 19 2",
    }[state.curve],
  );
  paint();
};
$("name").onblur = () => {
  if (!$("name").value.trim()) $("name").value = "Слайдер";
  $("name").oninput();
};
$("name").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
const modal = $("modal"),
  content = $("modalContent");
function show(html) {
  content.innerHTML = html;
  if (!modal.open) modal.showModal();
  $("dismiss").onclick = () => modal.close();
}
modal.onclose = () => {
  job?.abort();
  job = null;
  if (url) {
    const old = url;
    setTimeout(() => URL.revokeObjectURL(old), 30000);
    url = null;
  }
};
$("reset").onclick = () => {
  pause();
  show(
    '<h2>Сбросить слайдер?</h2><p>Вернутся исходные фотографии и настройки.</p><div class="actions"><button class="quiet" id="dismiss">Отмена</button><button class="primary" id="restore">Сбросить</button></div>',
  );
  $("restore").onclick = () => {
    modal.close();
    pos = 0;
    images.forEach((img) => {
      img.close?.();
    });
    images = original.slice();
    thumbs();
    Object.assign(state, defaults);
    $("name").value = "Слайдер";
    $("layout").value = state.mode;
    $("curve").value = state.curve;
    $("curve").onchange();
    $("size").value = 1080;
    $("fps").value = 60;
    if (!loop) $("loop").click();
    direction(1);
    setColor(state.bg);
    speed(1);
  };
};
$("export").onclick = async () => {
  pause();
  const canvas = document.createElement("canvas"),
    w = +$("size").value,
    h = w * 1.25,
    fps = +$("fps").value;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  const count = Math.round(state.duration * 3 * fps);
  const meta = w + " × " + h + " · " + fps + " кадр/с · " + (count / fps).toFixed(1) + " с";
  job = new AbortController();
  const signal = job.signal;
  show(
    "<h2>Экспорт видео</h2><p>" +
      meta +
      '</p><progress id="progress" max="1" value="0"></progress><p id="status">Подготовка кадров…</p><div class="actions"><button id="dismiss" class="quiet">Отмена</button></div>',
  );
  try {
    const { blob, ext } = await encode(
      canvas,
      (f) => draw(ctx, (3 * f) / count),
      fps,
      count,
      (v, label) => {
        if (signal.aborted) return;
        $("progress").value = v;
        $("status").textContent = label + " · " + Math.round(v * 100) + "%";
      },
      signal,
    );
    if (signal.aborted) return;
    url = URL.createObjectURL(blob);
    show(
      "<h2>Видео готово</h2><p>" +
        meta +
        "<br>" +
        ext.toUpperCase() +
        " · " +
        (blob.size / 1e6).toFixed(2) +
        ' МБ</p><div class="actions"><button class="quiet" id="dismiss">Закрыть</button><a id="save" class="primary">' +
        icon("download") +
        "Скачать " +
        ext.toUpperCase() +
        "</a></div>",
    );
    $("save").href = url;
    $("save").download = ($("name").value.trim() || "Slider").replace(/[^\p{L}\p{N}_. -]/gu, "_") + "." + ext;
  } catch (e) {
    if (signal.aborted) return;
    show(
      '<h2>Экспорт недоступен</h2><p id="reason"></p><div class="actions"><button class="quiet" id="dismiss">Закрыть</button></div>',
    );
    $("reason").textContent = e.message;
  }
};
speed(1);
Promise.all([1, 2, 3].map((i) => load(i + ".png")))
  .then((list) => {
    original = list;
    images = list.slice();
    thumbs();
    paint();
    $("replaceAll").disabled = $("reset").disabled = $("export").disabled = $("play").disabled = false;
  })
  .catch(() => notify("Не удалось открыть фотографии. Обновите страницу."));
