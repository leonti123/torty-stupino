'use strict';
const c = document.querySelector('canvas'), ctx = c.getContext('2d');
const [photo, titleText, detail, zoom, posX, posY, download, notice] =
  ['photo', 'titleText', 'detail', 'zoom', 'posX', 'posY', 'download', 'status'].map(id => document.getElementById(id));
let img = null;
const ready = Promise.all(['42px C', '42px G'].map(f => document.fonts.load(f, 'Торт ABC 12 ₽')))
  .catch(() => { notice.textContent = 'Не все шрифты загрузились. Проверьте подключение и обновите страницу.'; });

function roundRect(x, y, w, h, r) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function draw() {
  function text(value, y, size, font, color) {
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.font = size + 'px ' + font;
    ctx.fillText(value, 600, y, 1040);
  }

  const grad = ctx.createLinearGradient(0, 0, 1200, 1200);
  grad.addColorStop(0, '#ffdde4');
  grad.addColorStop(.4, '#fff5ee');
  grad.addColorStop(1, '#ffd3de');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 1200);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#b84865';
  ctx.beginPath();
  roundRect(24, 24, 1152, 1152, 53);
  ctx.stroke();

  // Keep the photo centered when zoomed out. Pan within the crop when zoomed in.
  const scale = img ? Math.max(920 / img.naturalWidth, 845 / img.naturalHeight) * zoom.value : 1;
  const w = img ? img.naturalWidth * scale : 920;
  const h = img ? img.naturalHeight * scale : 845;
  const fw = Math.min(920, w), fh = Math.min(845, h);
  const left = 600 - fw / 2, top = 479 - fh / 2;
  ctx.save();
  ctx.beginPath();
  roundRect(left, top, fw, fh, [75, 75, 12, 12]);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, left + (fw - w) * posX.value, top + (fh - h) * posY.value, w, h);
  } else {
    ctx.fillStyle = '#f9dbe1';
    ctx.fillRect(0, 0, 1200, 920);
    text('Место для фото', 500, 68, 'G', '#aa4566');
  }
  ctx.restore();

  for (const x of [83, 1117]) {
    ctx.save();
    ctx.translate(x, 479);
    ctx.rotate((x === 83 ? -1 : 1) * Math.PI / 2);
    ctx.fillStyle = '#9d2440';
    ctx.font = '32px G';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '8px';
    ctx.fillText(x === 83 ? 'НАТАЛЬЯ БОРИСОВА' : 'TORTYSTUPINO.RU', 0, 10);
    for (const t of [-308, 308]) {
      ctx.fill(new Path2D('M' + t + ' -27q1 23 19 27q-18 4 -19 27q-1 -23 -19 -27q18 -4 19 -27'));
    }
    ctx.restore();
  }

  ctx.strokeStyle = '#641529';
  ctx.lineWidth = 2.2;
  text(titleText.value, 1011, 104, 'C', '#641529');
  ctx.strokeText(titleText.value, 600, 1011, 1040);
  text(detail.value, 1110, 60, 'G', '#99203f');
}

ready.then(draw);
document.addEventListener('input', draw);
photo.addEventListener('change', async () => {
  const file = photo.files[0];
  if (!file) return;
  img = null;
  download.disabled = true;
  notice.textContent = 'Подготавливаю фотографию…';
  draw();
  const next = new Image();
  const url = URL.createObjectURL(file);
  try {
    next.src = url;
    await Promise.all([next.decode(), ready]);
    if (photo.files[0] !== file) return;
    img = next;
    zoom.value = 1;
    posX.value = posY.value = 0.5;
    draw();
    notice.textContent = '';
    download.disabled = false;
  } catch {
    if (photo.files[0] !== file) return;
    notice.textContent = 'Не удалось открыть фото. Выберите другой файл в формате JPG, PNG или WebP.';
    photo.value = '';
  } finally {
    URL.revokeObjectURL(url);
  }
});

download.addEventListener('click', () => {
  if (!img) return;
  const link = document.createElement('a');
  link.href = c.toDataURL('image/jpeg', 0.97);
  link.download = (titleText.value.trim() || 'Карточка') + '.jpg';
  link.click();
});
