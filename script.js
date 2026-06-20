/**
 * ═══════════════════════════════════════════════════════════
 *  QR Studio — Main Script
 *  Author : Abhishek Mondal  <abhishekmondal556@gmail.com>
 *  Version: 1.0.0
 * ═══════════════════════════════════════════════════════════
 *
 *  SECTIONS
 *  ─────────────────────────────────────
 *  1. State
 *  2. DOM References
 *  3. Input Type Configuration
 *  4. Theme
 *  5. Input Type Switching
 *  6. Validation
 *  7. QR Generation
 *  8. Preview management
 *  9. Loading State
 * 10. Size handling
 * 11. Download
 * 12. Toast Notification
 * 13. Utility helpers
 * 14. Event Listeners
 * 15. Initialisation
 * ═══════════════════════════════════════════════════════════
 */

/* ─── 1. State ─────────────────────────────────────────────── */

const state = {
  /** Active input type: 'url' | 'text' | 'email' | 'phone' */
  currentType: 'url',

  /** Output size in pixels */
  currentSize: 256,

  /** Whether a QR code has been generated */
  hasQR: false,

  /** Debounce timer handle for real-time preview */
  debounceTimer: null,

  /** Toast auto-dismiss timer handle */
  toastTimer: null,
};

/* ─── 2. DOM References ────────────────────────────────────── */

const $ = id => document.getElementById(id);

const dom = {
  // Theme
  themeToggle:     $('themeToggle'),

  // Type tabs
  tabs:            document.querySelectorAll('.type-tab'),

  // Input
  qrInput:         $('qrInput'),
  inputLabel:      $('inputLabel'),
  inputError:      $('inputErrorMsg'),
  copyBtn:         $('copyBtn'),
  clearBtn:        $('clearBtn'),

  // Size
  sizeRadios:      document.querySelectorAll('input[name="qrSize"]'),
  sizeDisplayVal:  $('sizeDisplayValue'),

  // Generate
  generateBtn:     $('generateBtn'),
  generateBtnText: $('generateBtnText'),

  // Preview panel
  previewEmpty:    $('previewEmpty'),
  previewOutput:   $('previewOutput'),
  previewStatus:   $('previewStatus'),
  qrCanvas:        $('qrCanvas'),

  // Meta info
  previewMeta:     $('previewMeta'),
  metaTimestamp:   $('metaTimestamp'),
  metaSize:        $('metaSize'),

  // Download
  downloadBtn:     $('downloadBtn'),

  // Toast
  toast:           $('toast'),
  toastText:       $('toastText'),
};

/* ─── 3. Input Type Configuration ─────────────────────────── */

/**
 * Each entry defines how to handle a specific QR content type.
 * - label      : The <label> text shown above the input
 * - placeholder: Input placeholder
 * - inputType  : Native <input type> attribute
 * - validate   : (value: string) => string | null   (null = valid)
 * - format     : (value: string) => string  — transforms raw value into QR payload
 */
const INPUT_CONFIG = {
  url: {
    label:       'Website URL',
    placeholder: 'https://example.com',
    inputType:   'url',
    validate(v) {
      if (!v) return 'Please enter a URL.';
      try { new URL(v); return null; }
      catch { return 'Invalid URL — try starting with https://'; }
    },
    format: v => v,
  },

  text: {
    label:       'Plain text',
    placeholder: 'Type anything you want encoded…',
    inputType:   'text',
    validate(v) {
      if (!v) return 'Please enter some text.';
      if (v.length > 2000) return 'Text must be under 2 000 characters.';
      return null;
    },
    format: v => v,
  },

  email: {
    label:       'Email address',
    placeholder: 'hello@example.com',
    inputType:   'email',
    validate(v) {
      if (!v) return 'Please enter an email address.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
        return 'Enter a valid email — e.g. hello@example.com';
      return null;
    },
    format: v => `mailto:${v}`,
  },

  phone: {
    label:       'Phone number',
    placeholder: '+1 555 000 0000',
    inputType:   'tel',
    validate(v) {
      if (!v) return 'Please enter a phone number.';
      if (!/^\+?[\d\s\-().]{7,20}$/.test(v))
        return 'Enter a valid phone number — e.g. +1 555 000 0000';
      return null;
    },
    format: v => `tel:${v.replace(/\s/g, '')}`,
  },
};

/* ─── 4. Theme ──────────────────────────────────────────────── */

/**
 * Read saved or system preference and apply on load.
 */
function initTheme() {
  const saved       = localStorage.getItem('qrs-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved || (prefersDark ? 'dark' : 'light'));
}

/**
 * Apply a theme to <html data-theme>.
 * @param {'light'|'dark'} theme
 */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

/**
 * Toggle between light and dark, persist preference, refresh QR colours.
 */
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'light'
    ? 'dark'
    : 'light';
  applyTheme(next);
  localStorage.setItem('qrs-theme', next);

  // Re-render QR in the new colour scheme if one exists
  if (state.hasQR) {
    const value = dom.qrInput.value.trim();
    if (value) _generateQR(value, /* silent */ true);
  }
}

/* ─── 5. Input Type Switching ──────────────────────────────── */

/**
 * Activate a new input type, updating the UI and re-generating preview.
 * @param {'url'|'text'|'email'|'phone'} type
 */
function switchType(type) {
  if (type === state.currentType) return;
  state.currentType = type;

  const cfg = INPUT_CONFIG[type];

  // Update tabs
  dom.tabs.forEach(tab => {
    const active = tab.dataset.type === type;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  // Update input element
  dom.qrInput.setAttribute('type', cfg.inputType);
  dom.qrInput.placeholder = cfg.placeholder;
  dom.inputLabel.textContent = cfg.label;

  // Clear any previous validation state
  clearInputError();

  // Focus for immediate use
  dom.qrInput.focus();

  // Trigger real-time preview with existing content, if any
  const value = dom.qrInput.value.trim();
  if (value) _scheduleRealtimePreview();
}

/* ─── 6. Validation ─────────────────────────────────────────── */

/**
 * Run type-specific validation.
 * @param {string} value
 * @returns {string|null} Error message or null if valid
 */
function validate(value) {
  return INPUT_CONFIG[state.currentType].validate(value);
}

/**
 * Display an error on the input field.
 * @param {string|null} msg
 */
function setInputError(msg) {
  dom.inputError.textContent = msg || '';
  dom.qrInput.classList.toggle('state-error', !!msg);
}

/** Remove any active validation error. */
function clearInputError() {
  setInputError(null);
}

/* ─── 7. QR Generation ──────────────────────────────────────── */

/**
 * Public: validate → generate → show.
 * Called by the Generate button and Enter key.
 * Shows the full loading animation.
 */
function handleGenerate() {
  const raw = dom.qrInput.value.trim();

  if (!raw) {
    setInputError(INPUT_CONFIG[state.currentType].validate(''));
    dom.qrInput.focus();
    return;
  }

  const err = validate(raw);
  if (err) {
    setInputError(err);
    dom.qrInput.focus();
    return;
  }

  clearInputError();
  setLoading(true);

  // Brief async gap so the spinner is visible
  setTimeout(() => {
    _generateQR(raw, false);
    setLoading(false);
    showToast('QR code generated ✓');
  }, 420);
}

/**
 * Internal: build the QR code and update the preview panel.
 * @param {string} raw     - Raw user input (already validated)
 * @param {boolean} silent - Skip the loading state (used for real-time updates)
 */
function _generateQR(raw, silent) {
  const cfg     = INPUT_CONFIG[state.currentType];
  const payload = cfg.format(raw);
  const size    = state.currentSize;
  const isDark  = document.documentElement.getAttribute('data-theme') === 'dark';

  try {
    // Destroy old instance and clear the container
    dom.qrCanvas.innerHTML = '';

    // Instantiate QRCode.js
    // eslint-disable-next-line no-new
    new QRCode(dom.qrCanvas, {
      text:         payload,
      width:        size,
      height:       size,
      colorDark:    isDark ? '#EDE4D8' : '#1C1814',
      colorLight:   isDark ? '#22201A' : '#FDFAF6',
      correctLevel: QRCode.CorrectLevel.H,
    });

    state.hasQR = true;
    _showQROutput(size);

    if (!silent) {
      showToast('QR code generated ✓');
    }
  } catch (err) {
    console.error('[QR Studio] Generation error:', err);
    setInputError('Could not generate QR code. Please try again.');
    _resetPreview();
  }
}

/* ─── 8. Preview Management ─────────────────────────────────── */

/**
 * Reveal the QR output and populate the meta info row.
 * @param {number} size - Pixel dimension of the generated QR
 */
function _showQROutput(size) {
  dom.previewEmpty.style.display = 'none';

  dom.previewOutput.classList.add('visible');
  dom.previewOutput.setAttribute('aria-hidden', 'false');

  // Status badge
  dom.previewStatus.textContent = 'Ready';
  dom.previewStatus.classList.add('visible');

  // Enable download
  dom.downloadBtn.disabled = false;

  // Meta row
  dom.metaTimestamp.textContent = _timestamp();
  dom.metaSize.textContent      = `${size} × ${size} px · ${_sizeLabel(size)}`;
  dom.previewMeta.classList.add('visible');
}

/**
 * Return the preview panel to its initial empty state.
 */
function _resetPreview() {
  state.hasQR = false;
  dom.qrCanvas.innerHTML = '';

  dom.previewEmpty.style.display  = '';
  dom.previewOutput.classList.remove('visible');
  dom.previewOutput.setAttribute('aria-hidden', 'true');

  dom.previewStatus.classList.remove('visible');
  dom.previewMeta.classList.remove('visible');
  dom.downloadBtn.disabled = true;
}

/* ─── 9. Loading State ──────────────────────────────────────── */

/**
 * Toggle the loading/busy appearance of the Generate button.
 * @param {boolean} on
 */
function setLoading(on) {
  dom.generateBtn.classList.toggle('state-loading', on);
  dom.generateBtn.disabled = on;
  dom.generateBtn.setAttribute('aria-busy', String(on));
}

/* ─── 10. Size Handling ─────────────────────────────────────── */

/**
 * Returns a human-readable label for a pixel size.
 * @param {number} px
 * @returns {'Small'|'Medium'|'Large'}
 */
function _sizeLabel(px) {
  if (px <= 180) return 'Small';
  if (px <= 256) return 'Medium';
  return 'Large';
}

/**
 * Update the size readout display text.
 * @param {number} px
 */
function _updateSizeReadout(px) {
  dom.sizeDisplayVal.textContent = `${px} × ${px} px — ${_sizeLabel(px)}`;
}

/* ─── 11. Download ──────────────────────────────────────────── */

/**
 * Export the generated QR code as a PNG file.
 * Handles both <canvas> (primary) and <img> (QRCode.js fallback) outputs.
 */
function downloadQR() {
  const canvas = dom.qrCanvas.querySelector('canvas');
  const img    = dom.qrCanvas.querySelector('img');
  const fname  = `qr-${state.currentType}-${Date.now()}.png`;

  if (canvas) {
    const link  = document.createElement('a');
    link.download = fname;
    link.href     = canvas.toDataURL('image/png');
    link.click();
    showToast('PNG downloaded ✓');
    return;
  }

  if (img) {
    // Fallback: draw the img into a temporary canvas, then export
    const tmp    = document.createElement('canvas');
    tmp.width    = img.naturalWidth  || img.width;
    tmp.height   = img.naturalHeight || img.height;
    const ctx    = tmp.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const link   = document.createElement('a');
    link.download = fname;
    link.href     = tmp.toDataURL('image/png');
    link.click();
    showToast('PNG downloaded ✓');
    return;
  }

  showToast('Nothing to download yet.');
}

/* ─── 12. Toast Notification ────────────────────────────────── */

/**
 * Show a brief toast notification.
 * @param {string} message
 * @param {number} [duration=2600] - ms before auto-dismiss
 */
function showToast(message, duration = 2600) {
  dom.toastText.textContent = message;
  dom.toast.classList.add('show');

  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    dom.toast.classList.remove('show');
  }, duration);
}

/* ─── 13. Utilities ─────────────────────────────────────────── */

/**
 * Format the current time as HH:MM:SS.
 * @returns {string}
 */
function _timestamp() {
  return new Date().toLocaleTimeString([], {
    hour:   '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Schedule a debounced real-time preview generation.
 * Prevents excessive calls while the user is typing.
 */
function _scheduleRealtimePreview() {
  clearTimeout(state.debounceTimer);
  state.debounceTimer = setTimeout(() => {
    const value = dom.qrInput.value.trim();

    if (!value) {
      clearInputError();
      if (state.hasQR) _resetPreview();
      return;
    }

    const err = validate(value);
    if (err) {
      // Show error but don't wipe an existing valid QR
      setInputError(err);
      return;
    }

    clearInputError();
    _generateQR(value, /* silent */ true);
  }, 480);
}

/* ─── 14. Event Listeners ───────────────────────────────────── */

// ── Theme toggle
dom.themeToggle.addEventListener('click', toggleTheme);

// ── Input type tabs
dom.tabs.forEach(tab => {
  tab.addEventListener('click', () => switchType(tab.dataset.type));

  // Keyboard: arrow keys navigate between tabs
  tab.addEventListener('keydown', e => {
    const all  = [...dom.tabs];
    const idx  = all.indexOf(tab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      all[(idx + 1) % all.length].focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      all[(idx - 1 + all.length) % all.length].focus();
    }
  });
});

// ── Real-time preview while typing
dom.qrInput.addEventListener('input', _scheduleRealtimePreview);

// ── Enter key generates immediately
dom.qrInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') handleGenerate();
});

// ── Copy button — copies the current input value to clipboard
dom.copyBtn.addEventListener('click', async () => {
  const value = dom.qrInput.value;
  if (!value) return showToast('Nothing to copy.');

  try {
    await navigator.clipboard.writeText(value);
    showToast('Copied to clipboard ✓');
  } catch {
    // Fallback for older browsers
    dom.qrInput.select();
    document.execCommand('copy');
    showToast('Copied to clipboard ✓');
  }
});

// ── Clear button — resets input and preview
dom.clearBtn.addEventListener('click', () => {
  dom.qrInput.value = '';
  clearInputError();
  _resetPreview();
  dom.qrInput.focus();
});

// ── Size radio buttons
dom.sizeRadios.forEach(radio => {
  radio.addEventListener('change', () => {
    state.currentSize = parseInt(radio.value, 10);
    _updateSizeReadout(state.currentSize);

    // Instantly re-render if a QR already exists
    if (state.hasQR) {
      const value = dom.qrInput.value.trim();
      if (value && !validate(value)) {
        _generateQR(value, /* silent */ true);
      }
    }
  });
});

// ── Generate button
dom.generateBtn.addEventListener('click', handleGenerate);

// ── Download button
dom.downloadBtn.addEventListener('click', downloadQR);

/* ─── 15. Initialisation ────────────────────────────────────── */

/**
 * Bootstrap the application.
 */
function init() {
  initTheme();
  _updateSizeReadout(state.currentSize);
}

init();
