import { flushSync } from 'react-dom';

let current: ViewTransition | undefined;

// Reveal the real new page from the selected control, including sticky elements.
export function revealTheme(trigger: HTMLElement, apply: () => void) {
  const root = document.documentElement;
  current?.skipTransition();
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return;
  }

  const rect = trigger.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty('--wave-center', x + 'px ' + y + 'px');
  root.style.setProperty('--wave-radius', Math.ceil(radius) + 'px');
  root.classList.add('theme-wave');

  const transition = document.startViewTransition(() => {
    if (current === transition) flushSync(apply);
  });
  current = transition;
  // Skipping a transition before the first frame rejects ready.
  void transition.ready.catch(() => {});
  // During a root snapshot Chrome directs pointer clicks to <html>.
  // Keep the theme controls usable if the user changes their mind mid-wave.
  const onClick = (event: MouseEvent) => {
    if (event.target !== root || current !== transition) return;
    const buttons = document.querySelectorAll<HTMLButtonElement>('.theme-toggle, .theme-choices button');
    for (const button of buttons) {
      const { left, top, right, bottom } = button.getBoundingClientRect();
      if (event.clientX >= left && event.clientX < right && event.clientY >= top && event.clientY < bottom) {
        button.click();
        return;
      }
    }
  };
  root.addEventListener('click', onClick);
  const cleanup = () => {
    root.removeEventListener('click', onClick);
    if (current !== transition) return;
    current = undefined;
    root.classList.remove('theme-wave');
    root.style.removeProperty('--wave-center');
    root.style.removeProperty('--wave-radius');
  };
  void transition.finished.then(cleanup, cleanup);
}
