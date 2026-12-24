import {
  createContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  Alert,
  Field,
  Select,
  Checkbox,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@execution-os/design-system';
import { metrics } from '../DailyTargets';
import './appearance.scss';

const lake = new URL('./lake.jpg', import.meta.url).href;
const moon = new URL('./night0.jpg', import.meta.url).href;
const borealis = new URL('./night1.jpg', import.meta.url).href;
const eclipse = new URL('./night2.jpg', import.meta.url).href;
const graphite = new URL('./night3.jpg', import.meta.url).href;
const ember = new URL('./night4.jpg', import.meta.url).href;
const pines = new URL('./night5.jpg', import.meta.url).href;

// FINORA v172 wallpaper and glass presets.
const backgrounds = {
  Graphite: graphite,
  Moonlake: moon,
  Borealis: borealis,
  Eclipse: eclipse,
  Ember: ember,
  Pines: pines,
  Serenity: lake,
  Nordic: 'linear-gradient(145deg,#f5f7fa,#b0cadd 50%,#fff7ef)',
  Midnight: 'radial-gradient(at 70% 10%,#5b6890,#11192c 68%)',
  Aurora: 'linear-gradient(125deg,#141733,#62daba,#5465a6,#cd90e1)',
  Ocean: 'linear-gradient(160deg,#dff5fc,#55cdd0,#005076)',
  Abstract: 'linear-gradient(135deg,#f1b7ab,#f3d598,#8c9ee8)',
};
const looks = {
  Clear: [5, 3, 36],
  Blur: [7, 7, 42],
  Balanced: [10, 9, 54],
  Frost: [19, 22, 72],
  Crystal: [5, 9, 36],
  Ambient: [7, 12, 36],
  'Frosted+': [9, 22, 36],
};
const wallpaper = [
  ['brightness', 'Brightness', 50, 150],
  ['blur', 'Wallpaper blur', 0, 40],
  ['saturation', 'Saturation', 0, 150],
  ['zoom', 'Zoom', 100, 200],
  ['x', 'Horizontal', 0, 100],
  ['y', 'Vertical', 0, 100],
] as const;
const glass = [
  ['fill', 'White fill', 0, 30],
  ['frost', 'Glass blur', 0, 32],
  ['rim', 'Reflection', 0, 100],
] as const;
const focusRanges = [
  ['size', 'Timer size', 80, 180],
  ['stroke', 'Ring thickness', 3, 10],
  ['softness', 'Glass blur', 0, 24],
  ['dim', 'Background dim', 0, 80],
] as const;
const focusDefaults = {
  size: 140,
  stroke: 5,
  softness: 6,
  dim: 35,
  style: 'Circular',
  task: true,
  progress: true,
  autoHide: true,
};
export const FocusPreferences = createContext(focusDefaults);
const defaults = {
  focus: focusDefaults,
  wall: 'Graphite',
  photo: '',
  brightness: 100,
  blur: 0,
  saturation: 100,
  zoom: 100,
  x: 50,
  y: 50,
  fill: 5,
  frost: 3,
  rim: 36,
  accent: '#9ccbfa',
  cards: [] as string[],
};
type Settings = typeof defaults;
function load(key: string): Settings {
  try {
    const d = JSON.parse(localStorage.getItem(key) || 'null');
    if (
      !d ||
      !Array.isArray(d.cards) ||
      !/^#[0-9a-f]{6}$/i.test(d.accent) ||
      (d.photo && !/^data:image\/jpeg;base64,/.test(d.photo))
    )
      return defaults;
    return {
      ...defaults,
      ...d,
      focus: {
        ...focusDefaults,
        ...d.focus,
        stroke: d.focus?.stroke >= 3 ? d.focus.stroke : focusDefaults.stroke,
      },
    };
  } catch {
    return defaults;
  }
}
const background = (src: string) =>
  src.includes('gradient(') ? src : 'url("' + src + '")';
function surface([fill, blur, rim]: number[]) {
  return {
    fill: 'rgb(255 255 255 / ' + fill + '%)',
    blur: blur + 'px',
    rim: 'rgb(255 255 255 / ' + rim + '%)',
  };
}
export const AppearanceContext = createContext(() => {});
export function AppearanceProvider({
  scope,
  children,
}: {
  scope: string;
  children: ReactNode;
}) {
  const key = 'execution-os.appearance.v1.' + scope;
  const [saved, save] = useState(() => load(key));
  const [d, set] = useState(saved);
  const [mode, show] = useState<'closed' | 'open' | 'preview'>('closed');
  const [tab, select] = useState('Wallpaper');
  const [error, fail] = useState('');
  const [busy, uploading] = useState(false);
  const change = (patch: Partial<Settings>) =>
    set((last) => ({ ...last, ...patch }));
  const images: Record<string, string> = {
    ...backgrounds,
    ...(d.photo ? { 'My photo': d.photo } : {}),
  };
  useLayoutEffect(() => {
    const root = document.documentElement;
    const { theme, uiStyle } = root.dataset;
    root.dataset.theme = 'dark';
    root.dataset.uiStyle = 'glass';
    root.classList.add('os-glass');
    return () => {
      root.classList.remove('os-glass');
      if (theme) root.dataset.theme = theme;
      else delete root.dataset.theme;
      if (uiStyle) root.dataset.uiStyle = uiStyle;
      else delete root.dataset.uiStyle;
    };
  }, []);
  useLayoutEffect(() => {
    const style = document.documentElement.style;
    const vars: Record<string, string> = { '--os-accent': d.accent };
    const rgb = [1, 3, 5]
      .map((i) => parseInt(d.accent.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    vars['--os-ink'] =
      rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.179
        ? '#050912'
        : 'white';
    for (const i of [-1, ...metrics.keys()]) {
      const look = d.cards[i] as keyof typeof looks;
      const values = surface(
        Object.hasOwn(looks, look) ? looks[look] : [d.fill, d.frost, d.rim],
      );
      for (const [name, value] of Object.entries(values))
        vars['--os-' + name + (i < 0 ? '' : i)] = value;
    }
    for (const [k, v] of Object.entries(vars)) style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) style.removeProperty(k);
    };
  }, [d]);
  async function upload(file: File) {
    uploading(true);
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 10 * 1024 * 1024
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width * scale;
      canvas.height = bitmap.height * scale;
      canvas
        .getContext('2d')!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      change({ wall: 'My photo', photo: canvas.toDataURL('image/jpeg', 0.86) });
      fail('');
    } catch {
      fail('Choose a JPEG, PNG or WebP image up to 10 MB.');
    } finally {
      uploading(false);
    }
  }
  function commit() {
    try {
      localStorage.setItem(key, JSON.stringify(d));
      save(d);
      show('closed');
      fail('');
    } catch {
      fail(
        'Could not save. Free some browser storage or remove the uploaded image.',
      );
    }
  }
  function cancel() {
    set(saved);
    fail('');
    show('closed');
  }
  function range([field, label, min, max]:
    | (typeof wallpaper)[number]
    | (typeof glass)[number]) {
    return (
      <label key={field}>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          value={d[field]}
          onChange={(e) => change({ [field]: Number(e.target.value) })}
        />
        <output>
          {d[field]}
          {field === 'blur' || field === 'frost' ? 'px' : '%'}
        </output>
      </label>
    );
  }
  return (
    <AppearanceContext.Provider value={() => show('open')}>
      <div
        className="os-wall"
        data-dark={
          d.wall === 'Graphite' || d.wall === 'Midnight' || d.wall === 'Eclipse'
        }
        aria-hidden="true"
      >
        <div
          style={{
            backgroundImage: background(images[d.wall] || graphite),
            backgroundPosition: d.x + '% ' + d.y + '%',
            filter:
              'brightness(' +
              d.brightness +
              '%) saturate(' +
              d.saturation +
              '%) blur(' +
              d.blur +
              'px)',
            transform: 'scale(' + d.zoom / 100 + ')',
            transformOrigin: d.x + '% ' + d.y + '%',
          }}
        />
      </div>
      <FocusPreferences.Provider value={d.focus}>
        {children}
      </FocusPreferences.Provider>
      {mode === 'preview' && (
        <div className="os-return">
          <Button onClick={() => show('open')}>Back to Appearance</Button>
        </div>
      )}
      <Dialog
        open={mode === 'open'}
        onOpenChange={(open) => {
          if (!open && !busy) cancel();
        }}
      >
        <DialogContent className="os-settings">
          <DialogTitle>Appearance</DialogTitle>
          <DialogDescription>
            Customize this workspace on this device.
          </DialogDescription>
          <div className="os-options">
            {['Wallpaper', 'Glass', 'Cards', 'Focus'].map((t) => (
              <button
                key={t}
                onClick={() => select(t)}
                aria-pressed={tab === t}
              >
                {t}
              </button>
            ))}
          </div>
          {error && <Alert variant="danger">{error}</Alert>}
          {tab === 'Wallpaper' ? (
            <>
              <div className="os-images">
                {Object.entries(images).map(([name, url]) => (
                  <button
                    key={name}
                    style={{ backgroundImage: background(url) }}
                    aria-pressed={d.wall === name}
                    onClick={() => change({ wall: name })}
                  >
                    <span>{name}</span>
                  </button>
                ))}
              </div>
              <div className="os-options">
                <button
                  disabled={busy}
                  onClick={() => document.getElementById('os-file')?.click()}
                >
                  Upload image
                </button>
                <input
                  id="os-file"
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(file);
                    e.target.value = '';
                  }}
                />
                {d.photo && (
                  <button
                    onClick={() =>
                      change({
                        photo: '',
                        wall: d.wall === 'My photo' ? 'Graphite' : d.wall,
                      })
                    }
                  >
                    Remove image
                  </button>
                )}
              </div>
              {wallpaper.map(range)}
            </>
          ) : tab === 'Glass' ? (
            <>
              <label>
                Accent color
                <input
                  type="color"
                  value={d.accent}
                  onChange={(e) => change({ accent: e.target.value })}
                />
                {d.accent}
              </label>
              <div className="os-options">
                {Object.entries(looks).map(([name, [fill, frost, rim]]) => (
                  <button
                    key={name}
                    aria-pressed={
                      fill === d.fill && frost === d.frost && rim === d.rim
                    }
                    onClick={() => change({ fill, frost, rim })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {glass.map(range)}
            </>
          ) : tab === 'Focus' ? (
            <>
              <Field label="Timer style">
                <Select
                  value={d.focus.style}
                  onValueChange={(style) =>
                    change({ focus: { ...d.focus, style } })
                  }
                  options={['Circular', 'Minimal', 'Digital'].map((value) => ({
                    value,
                    label: value,
                  }))}
                />
              </Field>
              {focusRanges.map(([key, label, min, max]) => (
                <label key={key}>
                  {label}
                  <input
                    type="range"
                    min={min}
                    max={max}
                    value={d.focus[key]}
                    onChange={(e) =>
                      change({
                        focus: { ...d.focus, [key]: Number(e.target.value) },
                      })
                    }
                  />
                  <output>
                    {d.focus[key]}
                    {key === 'dim' ? '%' : 'px'}
                  </output>
                </label>
              ))}
              {(
                [
                  ['task', 'Show task name'],
                  ['progress', 'Show Pomodoro progress'],
                  ['autoHide', 'Auto-hide controls'],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <Checkbox
                    checked={d.focus[key]}
                    onCheckedChange={(checked) =>
                      change({ focus: { ...d.focus, [key]: checked === true } })
                    }
                  />
                </label>
              ))}
            </>
          ) : (
            <>
              {metrics.map((metric, i) => (
                <Field key={metric} label={metric}>
                  <Select
                    value={d.cards[i] || 'default'}
                    onValueChange={(value) => {
                      const cards = d.cards.slice();
                      cards[i] = value === 'default' ? '' : value;
                      change({ cards });
                    }}
                    options={[
                      { value: 'default', label: 'Default' },
                      ...Object.keys(looks).map((value) => ({
                        value,
                        label: value,
                      })),
                    ]}
                  />
                </Field>
              ))}
              <Button variant="secondary" onClick={() => change({ cards: [] })}>
                Use default for all cards
              </Button>
            </>
          )}
          <footer>
            <Button
              variant="secondary"
              onClick={() => {
                set(defaults);
                fail('');
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => show('preview')}
            >
              Preview
            </Button>
            <Button disabled={busy} onClick={commit}>
              Save
            </Button>
          </footer>
        </DialogContent>
      </Dialog>
    </AppearanceContext.Provider>
  );
}
