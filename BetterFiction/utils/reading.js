// BetterFiction Story text: text size, font, story width and line spacing.
// Shared by the FanFiction.net desktop site (inside the site's Fontastic Panel), the mobile site (in the More menu)
// and AO3 (text size). The choices are saved with your settings (storage.sync), so they're the same on every
// page and travel in your backup file.
(() => {
    if (window.BetterFictionReading) return;

    const SIZES = [14, 16, 18, 20, 22, 24, 28, 32];
    const FONTS = [
        ['', 'Site default'],
        ['Verdana, Geneva, sans-serif', 'Verdana'],
        ['Georgia, serif', 'Georgia'],
        ['"Times New Roman", Times, serif', 'Times New Roman'],
        ['Arial, Helvetica, sans-serif', 'Arial'],
        ['Palatino, "Palatino Linotype", "Book Antiqua", serif', 'Palatino'],
        ['"BetterFiction Literata", Georgia, serif', 'Literata'],
        ['"BetterFiction Atkinson", Verdana, sans-serif', 'Atkinson Hyperlegible'],
    ];
    const WIDTHS = [[0, 'Site default'], [100, 'Full'], [75, '3/4'], [50, '1/2']];
    const LINES = [[0, 'Site default'], [1.3, 'Tight'], [1.5, 'Normal'], [1.75, 'Relaxed'], [2, 'Wide']];
    // The saved choices; AO3 has its own text size (ao3FontSize), which starts as the FanFiction.net one
    const KEYS = ['fontSize', 'readingFont', 'readingWidth', 'readingLineHeight'];
    const ALL_KEYS = [...KEYS, 'ao3FontSize'];

    const load = () => chrome.storage.sync.get(ALL_KEYS).catch(() => ({}));
    const save = (values) => chrome.storage.sync.set(values).catch((error) => console.error('Failed to save the story text setting:', error));
    const sizeOf = (prefs, key) => Number(key === 'ao3FontSize' ? prefs.ao3FontSize ?? prefs.fontSize : prefs[key]) || 0;

    /** Runs fn with the saved choices now, and again whenever one changes (from any page, the popup or settings). */
    const watch = (fn) => {
        let prefs = {};
        load().then((values) => { prefs = values; fn(prefs); });
        chrome.storage.onChanged?.addListener((changes, area) => {
            if (area !== 'sync' || !ALL_KEYS.some((k) => k in changes)) return;
            ALL_KEYS.forEach((k) => { if (k in changes) prefs[k] = changes[k].newValue; });
            fn(prefs);
        });
    };

    const fontFaces = () => {
        const url = (file) => chrome.runtime.getURL(`fonts/${file}`);
        const face = (family, file, weight) => `@font-face{font-family:"${family}";src:url("${url(file)}") format("woff2");font-weight:${weight};font-display:swap}`;
        return face('BetterFiction Literata', 'literata-latin-400-normal.woff2', 400)
            + face('BetterFiction Literata', 'literata-latin-700-normal.woff2', 700)
            + face('BetterFiction Atkinson', 'atkinson-hyperlegible-latin-400-normal.woff2', 400)
            + face('BetterFiction Atkinson', 'atkinson-hyperlegible-latin-700-normal.woff2', 700);
    };

    /**
     * CSS for the story text.
     * @param {Object} prefs - The saved choices.
     * @param {string} selector - The story text.
     * @param {Object} [options]
     * @param {string} [options.sizeKey] - Which text size to use ('fontSize', or 'ao3FontSize' on AO3).
     * @param {boolean} [options.sizeOnly] - Only the text size (AO3, or FanFiction.net with the Story text panel off).
     * @returns {string}
     */
    const css = (prefs, selector, { sizeKey = 'fontSize', sizeOnly = false } = {}) => {
        let out = '';
        const size = sizeOf(prefs, sizeKey);
        if (size) out += `${selector}{font-size:${size}px !important;line-height:1.5 !important}${selector} p{font-size:inherit !important}`;
        if (sizeOnly) return out;
        const font = FONTS.find(([value]) => value && value === prefs.readingFont)?.[0];
        if (font) {
            if (font.includes('BetterFiction')) out += fontFaces();
            out += `${selector},${selector} p{font-family:${font} !important}`;
        }
        const width = Number(prefs.readingWidth);
        if (width >= 50 && width <= 100) out += `${selector}{width:${width}% !important;margin-left:auto !important;margin-right:auto !important}`;
        const line = Number(prefs.readingLineHeight);
        if (line >= 1 && line <= 3) out += `${selector},${selector} p{line-height:${line} !important}`;
        return out;
    };

    /** Applies the saved choices to the story text, and keeps them up to date. */
    const attach = (selector, options = {}) => {
        const style = document.createElement('style');
        style.className = 'bf-reading-style';
        (document.head || document.documentElement).appendChild(style);
        watch((prefs) => { style.textContent = css(prefs, selector, options); });
    };

    const el = (tag, props = {}, children = []) => {
        const node = Object.assign(document.createElement(tag), props);
        children.forEach((c) => c !== null && c !== undefined && node.append(c));
        return node;
    };

    /**
     * A small text size menu (Site default, 14px ... 32px).
     * @param {string} [sizeKey] - 'fontSize', or 'ao3FontSize' on AO3.
     * @returns {HTMLSelectElement}
     */
    const sizeMenu = (sizeKey = 'fontSize') => {
        const select = el('select', { title: 'Text size' });
        select.setAttribute('aria-label', 'Text size');
        select.append(new Option('Text size', '0'), ...SIZES.map((px) => new Option(`${px}px`, String(px))));
        select.addEventListener('change', () => save({ [sizeKey]: Number(select.value) }));
        watch((prefs) => {
            const px = String(sizeOf(prefs, sizeKey));
            select.value = select.querySelector(`option[value="${px}"]`) ? px : '0';
        });
        return select;
    };

    /**
     * The Story text controls: text size, font, width, line spacing and a dark mode switch.
     * @returns {HTMLElement}
     */
    const controls = () => {
        const box = el('div', { className: 'bf-reading' });
        box.style.cssText = 'text-align:left;font-size:14px;line-height:1.4;';
        const rowStyle = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px;';
        const labelStyle = 'min-width:96px;font-weight:600;';
        const btnStyle = 'padding:4px 10px;font-size:14px;cursor:pointer;';
        let prefs = {};

        const sizeValue = el('span');
        sizeValue.style.cssText = 'min-width:84px;text-align:center;';
        const step = (dir) => {
            const current = Number(prefs.fontSize) || 0;
            const list = [0, ...SIZES];
            let i = list.indexOf(current);
            if (i < 0) i = 0;
            // From Site default, + starts at 18px and - at 14px
            if (current === 0) i = dir > 0 ? SIZES.indexOf(18) + 1 : SIZES.indexOf(14) + 1;
            else i = Math.min(Math.max(i + dir, 0), list.length - 1);
            save({ fontSize: list[i] });
        };
        const minus = el('button', { type: 'button', className: 'btn', textContent: '−', title: 'Smaller text' });
        const plus = el('button', { type: 'button', className: 'btn', textContent: '+', title: 'Bigger text' });
        [minus, plus].forEach((b) => { b.style.cssText = btnStyle; });
        minus.addEventListener('click', () => step(-1));
        plus.addEventListener('click', () => step(1));

        const fontSelect = el('select', { title: 'Story font' });
        fontSelect.style.cssText = 'padding:4px 6px;font-size:14px;max-width:220px;';
        FONTS.forEach(([value, name]) => fontSelect.append(new Option(name, value)));
        fontSelect.addEventListener('change', () => save({ readingFont: fontSelect.value }));

        const choiceRow = (pairs, key) => {
            const buttons = pairs.map(([value, name]) => {
                const b = el('button', { type: 'button', className: 'btn', textContent: name });
                b.style.cssText = btnStyle;
                b.dataset.value = String(value);
                b.addEventListener('click', () => save({ [key]: value }));
                return b;
            });
            const update = () => buttons.forEach((b) => {
                const on = String(Number(prefs[key]) || 0) === b.dataset.value;
                b.setAttribute('aria-pressed', String(on));
                b.style.fontWeight = on ? '700' : '400';
                b.style.outline = on ? '2px solid currentColor' : '';
            });
            return { buttons, update };
        };
        const widths = choiceRow(WIDTHS, 'readingWidth');
        const lines = choiceRow(LINES, 'readingLineHeight');

        const row = (label, ...items) => {
            const r = el('div', {}, [el('span', { textContent: label }), ...items]);
            r.style.cssText = rowStyle;
            r.firstChild.style.cssText = labelStyle;
            return r;
        };
        const heading = el('div', { textContent: 'Story text (BetterFiction)' });
        heading.style.cssText = 'font-weight:700;margin:0 0 8px;';

        // BetterFiction's dark mode, as an on/off button
        let darkOn = false;
        const darkButton = el('button', { type: 'button', className: 'btn' });
        darkButton.setAttribute('role', 'switch');
        darkButton.style.cssText = btnStyle + 'min-width:64px;';
        const renderDark = () => {
            darkButton.textContent = darkOn ? 'On' : 'Off';
            darkButton.setAttribute('aria-checked', String(darkOn));
            darkButton.style.fontWeight = darkOn ? '700' : '400';
            darkButton.style.outline = darkOn ? '2px solid currentColor' : '';
        };
        darkButton.addEventListener('click', () => {
            chrome.storage.sync.get('settings')
                .then(({ settings = {} }) => chrome.storage.sync.set({ settings: { ...settings, darkMode: !darkOn } }))
                .catch((error) => console.error('Failed to save dark mode:', error));
        });
        chrome.storage.sync.get('settings').then(({ settings = {} }) => { darkOn = Boolean(settings.darkMode); renderDark(); }).catch(() => {});
        chrome.storage.onChanged?.addListener((changes, area) => {
            if (area !== 'sync' || !changes.settings) return;
            darkOn = Boolean((changes.settings.newValue || {}).darkMode);
            renderDark();
        });

        box.append(
            heading,
            row('Text size', minus, sizeValue, plus),
            row('Font', fontSelect),
            row('Width', ...widths.buttons),
            row('Line spacing', ...lines.buttons),
            row('Dark mode', darkButton),
        );

        watch((values) => {
            prefs = values;
            const size = Number(prefs.fontSize) || 0;
            sizeValue.textContent = size ? `${size}px` : 'Site default';
            fontSelect.value = FONTS.some(([v]) => v === prefs.readingFont) ? (prefs.readingFont || '') : '';
            widths.update();
            lines.update();
        });
        return box;
    };

    window.BetterFictionReading = { attach, controls, sizeMenu, SIZES, KEYS: ALL_KEYS };
})();
