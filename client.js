window.__ModuleLoader__.load({
  id: '@local/theme-switcher',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useRef } = React;
    const h = React.createElement;

    /** Locale namespace owning the section copy. */
    const NS = 'theme-switcher';
    /** Code generation stamp, visible in the self-check row. */
    const MODULE_VERSION = 'v11';
    /** Settings nav section id (also addresses the nav icon registration). */
    const SECTION_ID = 'theme-gallery';
    /** Browser storage key keeping the last picked theme across page reloads. */
    const STORE_KEY = 'dsh-theme-switcher.preference';
    /** Browser storage key keeping the custom background image and its dim level. */
    const BG_KEY = 'dsh-theme-switcher.background';
    /** Largest accepted image file (the Data URL lives in localStorage). */
    const BG_MAX_BYTES = 2 * 1024 * 1024;
    /** overrideTokens layer identity for the translucent-surface layer. */
    const BG_LAYER_SOURCE = '@local/theme-switcher#background';
    /** Default surface opacity (%) while a background image is active. */
    const BG_DEFAULT_ALPHA = 70;

    /** Neutral surface colors per scheme, used when a built-in theme is active. */
    const NEUTRAL_SURFACES = {
      light: { base: '#fbfbfd', layer1: '#ffffff', layer2: '#f7f8fa', overlay: '#ffffff', sidebar: '#f4f5f7' },
      dark: { base: '#191a1e', layer1: '#232529', layer2: '#2a2c31', overlay: '#26282e', sidebar: '#1d1f24' },
    };

    /**
     * Every surface fill that turns translucent while a background image is
     * active: [token name, palette role, alpha adjustment]. Alpha bases follow
     * the panel-opacity slider; 'base' is nearly clear, 'high' keeps popovers
     * readable, numbers offset the slider value. Roles resolve against the
     * active theme's own palette (accents) or the neutral set (built-ins).
     */
    const SURFACE_LAYERS = [
      ['--dsw-alias-bg-base', 'base', 'clear'],
      ['--dsw-alias-bg-layer-1', 'layer1', 0],
      ['--dsw-alias-bg-layer-2', 'layer2', -0.12],
      ['--dsw-alias-bg-layer-3', 'layer2', -0.07],
      ['--dsw-alias-bg-overlay', 'overlay', 'high'],
      ['--dsw-specific-sidebar-fill', 'sidebar', 0.1],
      ['--dsw-specific-sidebar-glass-fill', 'sidebar', 0.1],
      ['--dsw-specific-sidebar-glass-hover', 'sidebar', 0.15],
      ['--dsw-specific-sidebar-glass-collapsed-fill', 'sidebar', 0.1],
      ['--dsw-specific-sidebar-glass-collapsed-hover', 'sidebar', 0.15],
      ['--dsw-alias-card-fill', 'layer1', 0],
      ['--dsw-alias-card-fill-hover', 'layer1', 0.05],
      ['--dsw-alias-card-tile-fill', 'layer2', -0.12],
      ['--dsw-specific-bubble', 'layer1', 0],
      ['--dsw-specific-bubble-highlight', 'layer1', 0],
      ['--dsw-specific-input-major', 'layer1', 0.05],
      ['--dsw-specific-login-input', 'layer1', 0.05],
      ['--dsw-alias-bg-presentation-stage', 'layer2', -0.15],
      ['--dsw-menu-surface-fill', 'overlay', 'high'],
      ['--dsw-specific-menu', 'overlay', 'high'],
      ['--dsw-alias-menu-group-header-fill', 'overlay', 'high'],
      ['--dsw-alias-hovercard-bg', 'overlay', 'high'],
      ['--dsw-alias-tooltip-bg', 'overlay', 'high'],
      ['--dsw-alias-toast-bg', 'overlay', 'high'],
      ['--dsw-specific-selector', 'layer2', -0.12],
      ['--dsw-specific-tip', 'layer2', -0.12],
      ['--dsw-alias-button-elevated-fill', 'layer1', 0.05],
      ['--dsw-alias-button-floating-fill', 'layer1', 0.05],
      ['--dsw-alias-button-tool-bar-fill', 'layer2', -0.12],
      ['--dsw-alias-markdown-code-block', 'layer1', 0.1],
      ['--dsw-alias-bg-module-platform', 'layer1', 0],
      ['--dsw-alias-settings-card-fill', 'layer1', 0],
      ['--dsw-alias-bg-skeleton', 'layer2', -0.1],
      ['--dsw-alias-interactive-bg-hover', 'layer2', -0.05],
      ['--dsw-alias-interactive-bg-hover-solid', 'layer1', 0],
      ['--dsw-alias-interactive-bg-active', 'layer1', 0.05],
      ['--dsw-alias-interactive-bg-hover-danger', 'layer2', -0.05],
      ['--dsw-alias-turn-trigger-bg', 'layer2', -0.1],
      ['--dsw-alias-turn-trigger-bg-hover', 'layer2', -0.05],
      ['--dsw-alias-button-contrast-fill', 'overlay', 'high'],
      ['--dsw-specific-file-upload-track', 'layer2', -0.1],
      ['--dsw-alias-label-caption', 'layer1', 0],
    ];

    /** Convert `#rrggbb` to an rgba() string at `alpha`. */
    function tint(hex, alpha) {
      const value = Number.parseInt(hex.slice(1), 16);
      return 'rgba(' + ((value >> 16) & 255) + ', ' + ((value >> 8) & 255) + ', ' + (value & 255) + ', ' + alpha.toFixed(3) + ')';
    }

    /** Clamp to 0..1. */
    function clamp01(value) { return Math.max(0, Math.min(1, value)) }

    /**
     * Surface colors for one scheme: the active accent theme's own palette
     * when it matches the scheme, otherwise the neutral set.
     */
    function surfacesFor(scheme, active) {
      const accent = ACCENTS.find(definition => definition.id === active.id && definition.colorScheme === scheme);
      if (accent) return {
        base: accent.tokens['--dsw-alias-bg-base'],
        layer1: accent.tokens['--dsw-alias-bg-layer-1'],
        layer2: accent.tokens['--dsw-alias-bg-layer-2'],
        overlay: accent.tokens['--dsw-alias-bg-overlay'],
        sidebar: accent.tokens['--dsw-specific-sidebar-fill'],
      };
      return NEUTRAL_SURFACES[scheme];
    }

    /** Resolve one layer's alpha from the slider value and its adjustment. */
    function layerAlpha(alpha, adjustment) {
      if (adjustment === 'base') return 0.15;
      if (adjustment === 'high') return clamp01(Math.max(alpha + 0.2, 0.82));
      return clamp01(alpha + adjustment);
    }

    /** The canvas layer stays fully clear while a picture is active, so the
     * image itself never picks up a theme tint when the color scheme changes. */
    function surfaceFill(color, alpha, adjustment) {
      if (adjustment === 'clear') return 'rgba(0, 0, 0, 0)';
      return tint(color, alpha);
    }

    /**
     * The translucent-surface token layer for a background record: fills
     * become see-through, so the body picture shows through the app. Returns
     * null when no image is set.
     */
    function backgroundTokens(background, active) {
      if (!background || !background.data) return null;
      const alpha = clamp01((typeof background.alpha === 'number' ? background.alpha : BG_DEFAULT_ALPHA) / 100);
      const build = (scheme) => {
        const colors = surfacesFor(scheme, active);
        return SURFACE_LAYERS.reduce((tokens, entry) => {
          const [name, role, adjustment] = entry;
          const color = colors[role];
          if (adjustment !== 'clear' && (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color))) return tokens;
          tokens[name] = surfaceFill(color, layerAlpha(alpha, adjustment), adjustment);
          return tokens;
        }, {});
      };
      const light = build('light');
      const dark = build('dark');
      // overrideTokens requires one value per palette mode; each mode uses the
      // surfaces that scheme would show, so a scheme flip stays coherent.
      const layer = {};
      SURFACE_LAYERS.forEach(entry => {
        layer[entry[0]] = { light: light[entry[0]], dark: dark[entry[0]] };
      });
      return layer;
    }

    const DICTS = {
      zh: {
        nav: '主题库',
        title: '主题库',
        intro: '选择一套配色，点击即刻生效，并在此浏览器中记住你的选择。',
        note: '偏好仅保存在当前浏览器：清除站点数据或更换浏览器后会回到内置偏好。',
        active: '使用中',
        'error.switch': '切换失败：该主题可能已不可用，请重试或重新打开设置。',
        'theme.system': '跟随系统',
        'theme.light': '浅色',
        'theme.dark': '深色',
        'theme.ocean-light': '海雾蓝 · 浅色',
        'theme.ocean-dark': '海雾蓝 · 深色',
        'theme.sakura-light': '樱语粉 · 浅色',
        'theme.sakura-dark': '樱语粉 · 深色',
        'theme.forest-light': '松林绿 · 浅色',
        'theme.forest-dark': '松林绿 · 深色',
        'bg.title': '背景图片',
        'bg.intro': '上传一张图片铺在应用底色层上，配合压暗滑杆保证文字可读。',
        'bg.pick': '上传背景图片',
        'bg.change': '更换图片',
        'bg.clear': '清除背景',
        'bg.dim': '压暗',
        'bg.alpha': '面板不透明度',
        'bg.error.size': '图片过大：请选择 2MB 以内的图片。',
        'bg.error.read': '读取图片失败，请换一张试试。',
        'bg.diag': '自诊断',
        'diag.ok': '已生效',
        'diag.fail': '未生效',
      },
      en: {
        nav: 'Theme gallery',
        title: 'Theme gallery',
        intro: 'Pick a color scheme. It applies immediately and is remembered in this browser.',
        note: 'The pick is stored in this browser only; clearing site data or switching browsers falls back to the built-in preference.',
        active: 'Active',
        'error.switch': 'Switch failed: the theme may be unavailable. Try again or reopen Settings.',
        'theme.system': 'Follow system',
        'theme.light': 'Light',
        'theme.dark': 'Dark',
        'theme.ocean-light': 'Ocean blue · light',
        'theme.ocean-dark': 'Ocean blue · dark',
        'theme.sakura-light': 'Sakura pink · light',
        'theme.sakura-dark': 'Sakura pink · dark',
        'theme.forest-light': 'Forest green · light',
        'theme.forest-dark': 'Forest green · dark',
        'bg.title': 'Background image',
        'bg.intro': 'Upload a picture onto the app base layer; use the dim slider to keep text readable.',
        'bg.pick': 'Upload image',
        'bg.change': 'Change image',
        'bg.clear': 'Clear background',
        'bg.dim': 'Dim',
        'bg.alpha': 'Panel opacity',
        'bg.error.size': 'Image too large: pick one under 2 MB.',
        'bg.error.read': 'Could not read the image; try another file.',
        'bg.diag': 'Self-check',
        'diag.ok': 'active',
        'diag.fail': 'inactive',
      },
    };

    /**
     * Whole-palette accent themes: each variant overrides the alias layer
     * (backgrounds, sidebar fill, borders, labels, brand color) with a tinted
     * palette, so switching is unmistakable — not just one accent token. The
     * picker swatch pairs that palette's base background with its brand color.
     */
    const ACCENTS = [
      {
        id: 'ocean-light',
        colorScheme: 'light',
        swatch: 'linear-gradient(90deg, #eef4fb 0 55%, #2563eb 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#eef4fb',
          '--dsw-alias-bg-layer-1': '#ffffff',
          '--dsw-alias-bg-layer-2': '#f5f9fd',
          '--dsw-alias-bg-overlay': '#ffffff',
          '--dsw-alias-border-l1': 'rgba(37, 99, 235, 0.10)',
          '--dsw-alias-border-l2': 'rgba(37, 99, 235, 0.22)',
          '--dsw-alias-brand-primary': '#2563eb',
          '--dsw-alias-label-primary': '#182c44',
          '--dsw-alias-label-secondary': '#5b6b80',
          '--dsw-specific-sidebar-fill': '#e3edf8',
        },
      },
      {
        id: 'ocean-dark',
        colorScheme: 'dark',
        swatch: 'linear-gradient(90deg, #0c131e 0 55%, #60a5fa 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#0c131e',
          '--dsw-alias-bg-layer-1': '#121b2a',
          '--dsw-alias-bg-layer-2': '#182334',
          '--dsw-alias-bg-overlay': '#1a2739',
          '--dsw-alias-border-l1': 'rgba(147, 180, 230, 0.10)',
          '--dsw-alias-border-l2': 'rgba(147, 180, 230, 0.22)',
          '--dsw-alias-brand-primary': '#60a5fa',
          '--dsw-alias-label-primary': '#dbe7f6',
          '--dsw-alias-label-secondary': '#8ba1bd',
          '--dsw-specific-sidebar-fill': '#0f1826',
        },
      },
      {
        id: 'sakura-light',
        colorScheme: 'light',
        swatch: 'linear-gradient(90deg, #fbf2f6 0 55%, #db2777 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#fbf2f6',
          '--dsw-alias-bg-layer-1': '#ffffff',
          '--dsw-alias-bg-layer-2': '#fcf4f8',
          '--dsw-alias-bg-overlay': '#ffffff',
          '--dsw-alias-border-l1': 'rgba(219, 39, 119, 0.10)',
          '--dsw-alias-border-l2': 'rgba(219, 39, 119, 0.22)',
          '--dsw-alias-brand-primary': '#db2777',
          '--dsw-alias-label-primary': '#38202b',
          '--dsw-alias-label-secondary': '#7c5f6a',
          '--dsw-specific-sidebar-fill': '#f7e7ee',
        },
      },
      {
        id: 'sakura-dark',
        colorScheme: 'dark',
        swatch: 'linear-gradient(90deg, #1e1116 0 55%, #f472b6 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#1e1116',
          '--dsw-alias-bg-layer-1': '#291920',
          '--dsw-alias-bg-layer-2': '#332028',
          '--dsw-alias-bg-overlay': '#37242d',
          '--dsw-alias-border-l1': 'rgba(240, 164, 196, 0.10)',
          '--dsw-alias-border-l2': 'rgba(240, 164, 196, 0.22)',
          '--dsw-alias-brand-primary': '#f472b6',
          '--dsw-alias-label-primary': '#f6e3eb',
          '--dsw-alias-label-secondary': '#b08fa0',
          '--dsw-specific-sidebar-fill': '#241620',
        },
      },
      {
        id: 'forest-light',
        colorScheme: 'light',
        swatch: 'linear-gradient(90deg, #eff6f1 0 55%, #059669 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#eff6f1',
          '--dsw-alias-bg-layer-1': '#ffffff',
          '--dsw-alias-bg-layer-2': '#f3faf5',
          '--dsw-alias-bg-overlay': '#ffffff',
          '--dsw-alias-border-l1': 'rgba(5, 150, 105, 0.10)',
          '--dsw-alias-border-l2': 'rgba(5, 150, 105, 0.22)',
          '--dsw-alias-brand-primary': '#059669',
          '--dsw-alias-label-primary': '#182b21',
          '--dsw-alias-label-secondary': '#5e7166',
          '--dsw-specific-sidebar-fill': '#e4efe8',
        },
      },
      {
        id: 'forest-dark',
        colorScheme: 'dark',
        swatch: 'linear-gradient(90deg, #0d1912 0 55%, #34d399 55% 100%)',
        tokens: {
          '--dsw-alias-bg-base': '#0d1912',
          '--dsw-alias-bg-layer-1': '#13221a',
          '--dsw-alias-bg-layer-2': '#192c22',
          '--dsw-alias-bg-overlay': '#1e3328',
          '--dsw-alias-border-l1': 'rgba(140, 220, 180, 0.10)',
          '--dsw-alias-border-l2': 'rgba(140, 220, 180, 0.22)',
          '--dsw-alias-brand-primary': '#34d399',
          '--dsw-alias-label-primary': '#def0e6',
          '--dsw-alias-label-secondary': '#8aa898',
          '--dsw-specific-sidebar-fill': '#10201a',
        },
      },
    ];

    /** Picker rows: the three built-in preferences plus every accent theme. */
    const BASE_ROWS = [
      { id: 'system', swatch: 'linear-gradient(90deg, #f5f5f5 0 50%, #262626 50% 100%)', nameKey: 'theme.system' },
      { id: 'light', swatch: '#ffffff', nameKey: 'theme.light' },
      { id: 'dark', swatch: '#262626', nameKey: 'theme.dark' },
    ];

    /**
     * Component-scoped stylesheet for the gallery, rendered as a React element
     * so unmounting removes it. Colors come from theme tokens with static
     * fallbacks; hover and focus-visible rings keep keyboard use visible.
     */
    const STYLES = `
.dsh-theme-switcher-page { display: flex; flex-direction: column; gap: 12px; padding: 4px 0 16px; }
.dsh-theme-switcher-heading { margin: 0; font-size: 15px; font-weight: 600; color: var(--dsw-alias-label-primary, inherit); }
.dsh-theme-switcher-intro { margin: 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary, inherit); }
.dsh-theme-switcher-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin: 0; padding: 0; border: 0; }
.dsh-theme-switcher-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
  padding: 10px; border-radius: 8px; cursor: pointer; text-align: left;
  font: inherit; font-size: 12px;
  border: 1px solid var(--dsw-alias-border-l1, transparent);
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}
.dsh-theme-switcher-card:hover { border-color: var(--dsw-alias-border-l2, currentColor); background: var(--dsw-alias-bg-layer-2, transparent); }
.dsh-theme-switcher-card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, currentColor); outline-offset: 2px; }
.dsh-theme-switcher-card[data-selected="true"] {
  border-color: var(--dsw-alias-brand-primary, currentColor);
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary, currentColor) inset;
}
.dsh-theme-switcher-swatch {
  display: block; width: 100%; height: 36px; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1, transparent);
}
.dsh-theme-switcher-name-row { display: flex; align-items: center; gap: 6px; width: 100%; }
.dsh-theme-switcher-badge {
  margin-left: auto; font-size: 10px; line-height: 16px; padding: 0 6px; border-radius: 999px;
  color: var(--dsw-alias-brand-primary, currentColor);
  border: 1px solid var(--dsw-alias-brand-primary, currentColor);
}
.dsh-theme-switcher-bg {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px; border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1, transparent);
  background: var(--dsw-alias-bg-layer-2, transparent);
}
.dsh-theme-switcher-bg-title { margin: 0; font-size: 13px; font-weight: 600; color: var(--dsw-alias-label-primary, inherit); }
.dsh-theme-switcher-bg-intro { margin: 0; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary, inherit); }
.dsh-theme-switcher-bg-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dsh-theme-switcher-btn {
  padding: 4px 10px; font: inherit; font-size: 12px; border-radius: 6px; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l2, currentColor);
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}
.dsh-theme-switcher-btn:hover { background: var(--dsw-alias-bg-layer-2, transparent); }
.dsh-theme-switcher-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, currentColor); outline-offset: 2px; }
.dsh-theme-switcher-thumb {
  width: 64px; height: 40px; object-fit: cover; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1, transparent);
  display: block;
}
.dsh-theme-switcher-dim-row { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--dsw-alias-label-primary, inherit); }
.dsh-theme-switcher-range { accent-color: var(--dsw-alias-brand-primary, currentColor); }
.dsh-theme-switcher-note { margin: 0; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary, inherit); }
.dsh-theme-switcher-error { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-error-primary, #d03050); }
`;

    /** Read the persisted background ({ data, dim }) or null. */
    function readBackground() {
      try {
        const raw = localStorage.getItem(BG_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed.data === 'string' ? parsed : null;
      } catch (error) { return null }
    }

    /** Persist or clear the background record. */
    function writeBackground(background) {
      try {
        if (background) localStorage.setItem(BG_KEY, JSON.stringify(background));
        else localStorage.removeItem(BG_KEY);
      } catch (error) { /* storage unavailable or quota exceeded */ }
    }

    /** Project the background record directly onto body inline styles: a dim
     * veil layered over the picture. Inline styles avoid any stylesheet
     * var() resolution; the theme presenter only retracts its own writes, so
     * nothing else clears these. */
    function applyBackground(background) {
      const body = document.body;
      if (background && background.data) {
        const dim = ((typeof background.dim === 'number' ? background.dim : 0) / 100).toFixed(3);
        body.style.backgroundImage =
          'linear-gradient(rgba(0, 0, 0, ' + dim + '), rgba(0, 0, 0, ' + dim + ')), url("' + background.data + '")';
        body.style.backgroundSize = 'cover, cover';
        body.style.backgroundPosition = 'center, center';
        body.style.backgroundAttachment = 'fixed, fixed';
        body.style.backgroundRepeat = 'no-repeat, no-repeat';
      } else {
        body.style.removeProperty('background-image');
        body.style.removeProperty('background-size');
        body.style.removeProperty('background-position');
        body.style.removeProperty('background-attachment');
        body.style.removeProperty('background-repeat');
      }
    }

    /** overrideTokens layer disposer for the translucent-surface layer. */
    let bgLayerOff = null;

    /** In-memory background record; the single source for DOM projection and
     * the translucent layer. Sliders update it freely; only release events
     * pay the localStorage write (a multi-MB Data URL). */
    let currentBackground = null;

    /** Project the current record onto the DOM and restack the surface layer. */
    function setBackgroundState(next) {
      currentBackground = next && next.data ? next : null;
      applyBackground(currentBackground);
      syncBackgroundLayer();
    }

    /** Write the current record to localStorage (call on slider release). */
    function persistBackground() {
      writeBackground(currentBackground);
    }

    /** Re-stack the translucent-surface layer from the current record and the active theme.
     * Fault-tolerant on purpose: this runs inside the theme/change broadcast,
     * so a throw here would bubble back into ctx.theme.setTheme and fail
     * theme switching itself. */
    function syncBackgroundLayer() {
      try {
        const active = ctxTheme.getTheme().active;
        if (bgLayerOff) { bgLayerOff(); bgLayerOff = null; }
        const tokens = backgroundTokens(currentBackground, active);
        if (tokens) bgLayerOff = ctxTheme.overrideTokens(BG_LAYER_SOURCE, tokens);
      } catch (layerError) {
        console.error('[theme-switcher] surface layer sync failed:', layerError);
      }
    }

    /** Navigation glyph for the section (16px, follows currentColor). */
    function PaletteIcon(props) {
      const size = (props && props.size) || 16;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        'aria-hidden': true, style: { display: 'block' },
      }, h('path', {
        d: 'M8 1.5A6.5 6.5 0 1 0 8 14.5c1 0 1.6-.7 1.6-1.5 0-.9-.7-1.3-.7-2 0-.7.6-1.2 1.4-1.2h1.2A3 3 0 0 0 14.5 7C14.3 3.9 11.5 1.5 8 1.5Z',
        stroke: 'currentColor', strokeWidth: 1.3,
      }),
      h('circle', { cx: 5.2, cy: 6.4, r: 1, fill: 'currentColor' }),
      h('circle', { cx: 8, cy: 4.6, r: 1, fill: 'currentColor' }),
      h('circle', { cx: 10.9, cy: 6.2, r: 1, fill: 'currentColor' }));
    }

    /**
     * Theme gallery page: every registered theme as a swatch card in a
     * radiogroup (arrow keys move and apply the selection); the active
     * preference — built-in or accent — carries the "active" badge. Below the
     * grid, a background-image group: upload, dim, and clear.
     */
    function ThemeGallery() {
      const [snapshot, setSnapshot] = useState(() => ctxTheme.getTheme());
      const [error, setError] = useState(null);
      const [background, setBackground] = useState(() => readBackground());
      const [bgError, setBgError] = useState(null);
      const cardRefs = useRef([]);
      const fileRef = useRef(null);
      useEffect(() => ctxClient.on('theme/change', (next) => {
        setSnapshot(next);
        setError(null);
      }), []);
      const rows = BASE_ROWS.concat(ACCENTS.map(a => ({
        id: a.id, swatch: a.swatch, nameKey: 'theme.' + a.id,
      })));
      const select = (id) => {
        try {
          ctxTheme.setTheme(id);
          setError(null);
        } catch (switchError) {
          console.error('[theme-switcher] switch to "' + id + '" failed:', switchError);
          setError(t('error.switch'));
          setSnapshot(ctxTheme.getTheme());
        }
      };
      const onKeyDown = (event) => {
        const currentIndex = rows.findIndex(row => row.id === event.target.dataset.themeId);
        if (currentIndex < 0) return;
        let nextIndex;
        switch (event.key) {
          case 'ArrowRight':
          case 'ArrowDown': nextIndex = (currentIndex + 1) % rows.length; break;
          case 'ArrowLeft':
          case 'ArrowUp': nextIndex = (currentIndex + rows.length - 1) % rows.length; break;
          default: return;
        }
        event.preventDefault();
        const next = rows[nextIndex];
        select(next.id);
        const card = cardRefs.current[nextIndex];
        if (card) card.focus();
      };
      const onPickFile = (event) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        if (file.size > BG_MAX_BYTES) {
          setBgError(t('bg.error.size'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => { setBgError(t('bg.error.read')) };
        reader.onload = () => {
          setBackgroundState({
            data: String(reader.result),
            dim: background && typeof background.dim === 'number' ? background.dim : 0,
            alpha: background && typeof background.alpha === 'number' ? background.alpha : BG_DEFAULT_ALPHA,
          });
          persistBackground();
          setBackground(currentBackground);
          setBgError(null);
        };
        reader.readAsDataURL(file);
      };
      // Slider input events update the visuals only; the multi-MB localStorage
      // write happens once on release (onChange), so dragging stays smooth.
      const onDimInput = (event) => {
        if (!background || !background.data) return;
        setBackgroundState({ ...background, dim: Number(event.target.value) });
        setBackground(currentBackground);
      };
      const onDim = () => { persistBackground() };
      const onAlphaInput = (event) => {
        if (!background || !background.data) return;
        setBackgroundState({ ...background, alpha: Number(event.target.value) });
        setBackground(currentBackground);
      };
      const onAlpha = () => { persistBackground() };
      const onClear = () => {
        setBackgroundState(null);
        persistBackground();
        setBackground(null);
        setBgError(null);
      };
      return h('div', { className: 'dsh-theme-switcher-page' },
        h('style', null, STYLES),
        h('h2', { className: 'dsh-theme-switcher-heading' }, t('title')),
        h('p', { className: 'dsh-theme-switcher-intro' }, t('intro')),
        h('div', {
          className: 'dsh-theme-switcher-grid',
          role: 'radiogroup',
          'aria-label': t('title'),
          onKeyDown,
        },
        rows.map((row, index) => {
          const selected = snapshot.preference === row.id;
          return h('button', {
            key: row.id,
            ref: (element) => { cardRefs.current[index] = element; },
            type: 'button',
            role: 'radio',
            'aria-checked': selected,
            'data-theme-id': row.id,
            'data-selected': selected ? 'true' : 'false',
            tabIndex: selected ? 0 : -1,
            className: 'dsh-theme-switcher-card',
            onClick: () => { select(row.id) },
          },
          h('span', { className: 'dsh-theme-switcher-swatch', style: { background: row.swatch } }),
          h('span', { className: 'dsh-theme-switcher-name-row' },
            h('span', null, t(row.nameKey)),
            selected ? h('span', { className: 'dsh-theme-switcher-badge' }, t('active')) : null));
        })),
        error ? h('p', { className: 'dsh-theme-switcher-error', role: 'alert' }, error) : null,
        h('div', { className: 'dsh-theme-switcher-bg' },
          h('h3', { className: 'dsh-theme-switcher-bg-title' }, t('bg.title')),
          h('p', { className: 'dsh-theme-switcher-bg-intro' }, t('bg.intro')),
          h('input', {
            ref: fileRef,
            type: 'file',
            accept: 'image/*',
            style: { display: 'none' },
            onChange: onPickFile,
          }),
          h('div', { className: 'dsh-theme-switcher-bg-actions' },
            background && background.data ? h('img', {
              className: 'dsh-theme-switcher-thumb',
              src: background.data,
              alt: '',
            }) : null,
            h('button', {
              type: 'button',
              className: 'dsh-theme-switcher-btn',
              onClick: () => { if (fileRef.current) fileRef.current.click() },
            }, background && background.data ? t('bg.change') : t('bg.pick')),
            background && background.data ? h('button', {
              type: 'button',
              className: 'dsh-theme-switcher-btn',
              onClick: onClear,
            }, t('bg.clear')) : null),
          background && background.data ? h('div', { className: 'dsh-theme-switcher-dim-row' },
            h('span', null, t('bg.dim')),
            h('input', {
              type: 'range',
              className: 'dsh-theme-switcher-range',
              min: 0,
              max: 80,
              step: 5,
              value: typeof background.dim === 'number' ? background.dim : 0,
              onChange: onDimInput,
              onPointerUp: onDim,
              onKeyUp: onDim,
              'aria-label': t('bg.dim'),
            }),
            h('span', null, t('bg.alpha')),
            h('input', {
              type: 'range',
              className: 'dsh-theme-switcher-range',
              min: 30,
              max: 95,
              step: 5,
              value: typeof background.alpha === 'number' ? background.alpha : BG_DEFAULT_ALPHA,
              onChange: onAlphaInput,
              onPointerUp: onAlpha,
              onKeyUp: onAlpha,
              'aria-label': t('bg.alpha'),
            })) : null,
          bgError ? h('p', { className: 'dsh-theme-switcher-error', role: 'alert' }, bgError) : null,
        ),
        h('p', { className: 'dsh-theme-switcher-note' }, t('note')));
    }

    let ctxClient;
    let ctxTheme;
    let t;

    return {
      inject: ['slots', 'theme', 'locale'],
      apply(ctx) {
        ctxClient = ctx;
        ctxTheme = ctx.theme;
        t = ctx.locale.bind(NS);

        // Section copy in the browser locales this plugin ships.
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'theme-switcher: locale dictionaries');

        // Register the accent themes, restore the last pick, and persist it.
        // Registration is per-theme fault-tolerant: a duplicate (double apply)
        // logs instead of taking down the whole effect.
        ctx.effect(() => {
          const disposers = [];
          ACCENTS.forEach(definition => {
            try {
              disposers.push(ctx.theme.register({
                id: definition.id,
                colorScheme: definition.colorScheme,
                tokens: definition.tokens,
              }));
            } catch (registerError) {
              console.error('[theme-switcher] register failed for "' + definition.id + '":', registerError);
            }
          });
          let saved = null;
          try { saved = localStorage.getItem(STORE_KEY) } catch (error) { /* storage unavailable */ }
          const known = saved === 'system' || saved === 'light' || saved === 'dark'
            || ACCENTS.some(definition => definition.id === saved);
          if (known && ctx.theme.getTheme().preference !== saved) {
            try { ctx.theme.setTheme(saved) } catch (error) {
              console.error('[theme-switcher] restore "' + saved + '" failed:', error);
            }
          }
          const offChange = ctx.on('theme/change', (snapshot) => {
            try { localStorage.setItem(STORE_KEY, snapshot.preference) } catch (error) { /* storage unavailable */ }
          });
          return () => {
            offChange();
            disposers.forEach(dispose => dispose());
            // The storage keys survive disposal on purpose: the theme service
            // forgets custom ids, so keeping them lets a re-registered plugin
            // restore the user's picks (see docs/DETAIL.md).
          };
        }, 'theme-switcher: accent themes');

        // Custom background image: restore the persisted record into the
        // in-memory source of truth, restack the translucent-surface layer on
        // every theme change, and retract exactly what this effect wrote.
        ctx.effect(() => {
          currentBackground = readBackground();
          applyBackground(currentBackground);
          syncBackgroundLayer();
          const offThemeChange = ctx.on('theme/change', () => { syncBackgroundLayer() });
          return () => {
            offThemeChange();
            applyBackground(null);
            if (bgLayerOff) { bgLayerOff(); bgLayerOff = null; }
          };
        }, 'theme-switcher: background image');

        // One settings page with allocated space: the theme gallery plus its nav icon.
        ctx.effect(() => {
          const offSection = ctx.slots.inject('settings.section', () => ctx.slots.register({
            name: 'settings.section',
            id: SECTION_ID,
            order: 2,
            label: () => t('nav'),
            locale: NS,
          }, ThemeGallery));
          const offIcon = ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
            name: 'settings.section.icon',
            id: SECTION_ID,
            order: 0,
            locale: NS,
          }, PaletteIcon));
          return () => {
            offSection();
            offIcon();
          };
        }, 'theme-switcher: settings section');
      },
    };
  },
});
