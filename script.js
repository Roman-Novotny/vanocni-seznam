(() => {
  'use strict';

  const STORAGE_KEY = 'vanocni-seznam-prani';
  const NAME_KEY = 'vanocni-seznam-jmeno';

  const nameInput = document.getElementById('child-name');
  const form = document.getElementById('wish-form');
  const textInput = document.getElementById('wish-text');
  const priorityInput = document.getElementById('wish-priority');
  const starsInput = document.getElementById('stars-input');
  const linkInput = document.getElementById('wish-link');
  const imageUrlInput = document.getElementById('wish-image-url');
  const imageFileInput = document.getElementById('wish-image-file');
  const imagePreview = document.getElementById('image-preview');
  const imagePreviewImg = document.getElementById('image-preview-img');
  const imagePreviewRemove = document.getElementById('image-preview-remove');
  const list = document.getElementById('wish-list');
  const emptyState = document.getElementById('empty-state');
  const printBtn = document.getElementById('print-btn');
  const clearBtn = document.getElementById('clear-btn');

  let wishes = loadWishes();
  let pendingImage = null;

  function loadWishes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveWishes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function starString(priority) {
    return '★'.repeat(priority) + '☆'.repeat(5 - priority);
  }

  // ---------- Name ----------
  nameInput.value = localStorage.getItem(NAME_KEY) || '';
  nameInput.addEventListener('input', () => {
    localStorage.setItem(NAME_KEY, nameInput.value.trim());
  });

  // ---------- Stars input ----------
  starsInput.addEventListener('click', (e) => {
    const btn = e.target.closest('.star-btn');
    if (!btn) return;
    const value = Number(btn.dataset.value);
    priorityInput.value = value;
    updateStarButtons(value);
  });

  function updateStarButtons(value) {
    [...starsInput.children].forEach((btn) => {
      const active = Number(btn.dataset.value) <= value;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  updateStarButtons(3);

  // ---------- Image handling ----------
  function resizeImage(file, maxSize = 480, quality = 0.75) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  imageFileInput.addEventListener('change', async () => {
    const file = imageFileInput.files[0];
    if (!file) return;
    try {
      pendingImage = await resizeImage(file);
      imageUrlInput.value = '';
      showImagePreview(pendingImage);
    } catch {
      pendingImage = null;
    }
  });

  imageUrlInput.addEventListener('input', () => {
    const url = imageUrlInput.value.trim();
    if (url) {
      imageFileInput.value = '';
      pendingImage = null;
      showImagePreview(url);
    } else if (!pendingImage) {
      hideImagePreview();
    }
  });

  function showImagePreview(src) {
    imagePreviewImg.src = src;
    imagePreview.hidden = false;
  }

  function hideImagePreview() {
    imagePreview.hidden = true;
    imagePreviewImg.src = '';
  }

  imagePreviewRemove.addEventListener('click', () => {
    pendingImage = null;
    imageUrlInput.value = '';
    imageFileInput.value = '';
    hideImagePreview();
  });

  // ---------- Form submit ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = textInput.value.trim();
    if (!text) return;

    const wish = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text,
      priority: Number(priorityInput.value) || 3,
      link: linkInput.value.trim(),
      image: pendingImage || imageUrlInput.value.trim(),
      createdAt: Date.now(),
    };

    wishes.push(wish);
    saveWishes();
    render();

    form.reset();
    priorityInput.value = 3;
    updateStarButtons(3);
    pendingImage = null;
    hideImagePreview();
    textInput.focus();
  });

  // ---------- Render ----------
  function render() {
    list.innerHTML = '';
    const sorted = [...wishes].sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);

    emptyState.style.display = sorted.length ? 'none' : 'block';

    for (const wish of sorted) {
      const li = document.createElement('li');
      li.className = 'wish-card';
      li.dataset.id = wish.id;

      let html = '';
      if (wish.image) {
        html += `<img src="${escapeHtml(wish.image)}" alt="" loading="lazy" onerror="this.remove()">`;
      }
      html += `<h3>${escapeHtml(wish.text)}</h3>`;
      html += `<div class="wish-stars" aria-label="${wish.priority} z 5">`;
      for (let i = 1; i <= 5; i++) {
        html += i <= wish.priority ? '★' : '<span class="empty">★</span>';
      }
      html += `</div>`;
      if (wish.link) {
        html += `<a class="wish-link" href="${escapeHtml(wish.link)}" target="_blank" rel="noopener noreferrer">🔗 Odkaz na dárek</a>`;
      }
      html += `<div class="wish-card-actions"><button type="button" class="delete-btn" aria-label="Smazat přání">🗑️ Smazat</button></div>`;

      li.innerHTML = html;
      li.querySelector('.delete-btn').addEventListener('click', () => {
        wishes = wishes.filter((w) => w.id !== wish.id);
        saveWishes();
        render();
      });

      list.appendChild(li);
    }
  }

  // ---------- Clear all ----------
  clearBtn.addEventListener('click', () => {
    if (!wishes.length) return;
    if (confirm('Opravdu chceš smazat celý seznam přání?')) {
      wishes = [];
      saveWishes();
      render();
    }
  });

  // ---------- Print ----------
  function buildPrintView() {
    const name = nameInput.value.trim();
    document.getElementById('print-intro').innerHTML =
      name ? `jmenuji se <strong>${escapeHtml(name)}</strong> a letos si moc přeji:`
           : 'letos si moc přeji:';
    document.getElementById('print-signature').textContent = name ? `Tvůj/tvoje ${name}` : 'Tvůj/tvoje';
    document.getElementById('print-date').textContent = new Date().toLocaleDateString('cs-CZ', {
      day: 'numeric', month: 'long', year: 'numeric',
    });

    const sorted = [...wishes].sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);
    const printList = document.getElementById('print-list');
    printList.innerHTML = sorted.length
      ? sorted.map((w) => `
          <li>
            ${escapeHtml(w.text)}<span class="item-stars">${starString(w.priority)}</span>
            ${w.link ? `<span class="item-link">${escapeHtml(w.link)}</span>` : ''}
          </li>`).join('')
      : '<li>ještě nic, ale brzy vymyslím! 🎅</li>';
  }

  printBtn.addEventListener('click', () => {
    buildPrintView();
    window.print();
  });

  window.addEventListener('beforeprint', buildPrintView);

  // ---------- Snow ----------
  function makeSnow() {
    const container = document.getElementById('snow');
    const count = window.innerWidth < 600 ? 18 : 32;
    const flakes = ['❄', '❅', '❆'];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      el.className = 'snowflake';
      el.textContent = flakes[Math.floor(Math.random() * flakes.length)];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.fontSize = 10 + Math.random() * 16 + 'px';
      el.style.opacity = 0.4 + Math.random() * 0.5;
      el.style.animationDuration = 8 + Math.random() * 12 + 's';
      el.style.animationDelay = Math.random() * -20 + 's';
      el.style.setProperty('--drift', Math.random() * 80 - 40 + 'px');
      container.appendChild(el);
    }
  }

  makeSnow();
  render();
})();
