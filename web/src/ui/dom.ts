/** 极简 DOM 工具：不引入框架，保持零运行时依赖 */

export type Child = Node | string | number | null | undefined | false;

export interface Props {
  class?: string;
  text?: string;
  html?: string;
  title?: string;
  attrs?: Record<string, string>;
  style?: string | Partial<CSSStyleDeclaration>;
  on?: Record<string, (event: Event) => void>;
}

/** 真正的 HTML 布尔属性：值为 'false' 时不设置，'true' 时设为空串 */
const BOOLEAN_ATTRS = new Set([
  'disabled',
  'checked',
  'selected',
  'hidden',
  'required',
  'readonly',
  'multiple',
  'autofocus',
  'loop',
  'muted',
  'controls',
  'open',
]);

function applyProps(el: HTMLElement, props: Props): void {
  if (props.class) el.className = props.class;
  if (props.text !== undefined) el.textContent = props.text;
  if (props.html !== undefined) el.innerHTML = props.html;
  if (props.title !== undefined) el.title = props.title;
  if (props.attrs) {
    for (const [k, v] of Object.entries(props.attrs)) {
      if (BOOLEAN_ATTRS.has(k)) {
        if (v === 'false' || (v as unknown) === false) continue;
        el.setAttribute(k, '');
        continue;
      }
      el.setAttribute(k, String(v));
    }
  }
  if (props.style) {
    if (typeof props.style === 'string') el.setAttribute('style', props.style);
    else Object.assign(el.style, props.style);
  }
  if (props.on) {
    for (const [k, fn] of Object.entries(props.on)) {
      el.addEventListener(k.replace(/^on/, ''), fn);
    }
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) applyProps(el, props);
  append(el, children);
  return el;
}

export function append(parent: HTMLElement, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function clear(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function button(label: string, props: Props = {}): HTMLButtonElement {
  return h('button', { ...props, text: label, attrs: { type: 'button', ...(props.attrs ?? {}) } });
}

/** 千分位整数 */
export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** 毫秒 → mm:ss 或 h:mm:ss */
export function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const hh = Math.floor(total / 3600);
  const pad = (v: number): string => String(v).padStart(2, '0');
  return hh > 0 ? `${hh}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 等待若干毫秒；被取消时 resolve(false) */
export function wait(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    const onAbort = (): void => {
      window.clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
