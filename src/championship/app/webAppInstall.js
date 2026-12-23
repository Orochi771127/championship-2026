import {getLocale, onLocaleChange} from '../text/locale.js';
import {withHans} from '../text/zhHans.js';

// Key, heading, iPhone steps 1-2, Android steps 1-2, last step, what to do first, close (Owner 2026-12-24: 「存成 App」),
// and the first step inside LINE, Facebook or Instagram: their own browsers cannot put a page on the home screen.
export const WEB_APP_INSTALL_COPY = withHans({
  'zh-Hant': ['存成 App', '放到主畫面', '用 Safari 按「分享」', '選「加入主畫面」', '按瀏覽器的選單', '選「加到主畫面」', '從主畫面開啟', '先登入帳號，進度才會跟過去。', '知道了', '先用 {browser} 開啟這一頁'],
  en: ['Get the app', 'Put it on your home screen', 'In Safari, tap Share', 'Add to Home Screen', 'Open the browser menu', 'Add to Home screen', 'Open it from there', 'Sign in first so your progress comes along.', 'Got it', 'Open this page in {browser} first'],
  ja: ['アプリにする', 'ホーム画面に追加', 'Safari の「共有」を押す', '「ホーム画面に追加」', 'ブラウザのメニューを開く', '「ホーム画面に追加」', 'ホーム画面から起動', '先にログインすると、進行状況を引き継げます。', 'わかった', 'まず {browser} でこのページを開く'],
  th: ['ติดตั้งแอป', 'เพิ่มไว้ที่หน้าจอโฮม', 'ใน Safari แตะ “แชร์”', '“เพิ่มไปยังหน้าจอโฮม”', 'เปิดเมนูเบราว์เซอร์', '“เพิ่มลงในหน้าจอหลัก”', 'เปิดจากหน้าจอโฮม', 'เข้าสู่ระบบก่อน ความคืบหน้าจะตามไปด้วย', 'เข้าใจแล้ว', 'เปิดหน้านี้ใน {browser} ก่อน'],
  vi: ['Tải App', 'Thêm vào màn hình chính', 'Trong Safari, chạm “Chia sẻ”', '“Thêm vào MH chính”', 'Mở menu trình duyệt', '“Thêm vào màn hình chính”', 'Mở từ màn hình chính', 'Đăng nhập trước để giữ tiến trình.', 'Đã hiểu', 'Mở trang này bằng {browser} trước']
});
const mark = body => `<svg viewBox="0 0 24 24" fill="none" stroke="#14141f" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
const MARKS = Object.freeze({
  app: mark('<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M12 7v7M9 11.200l3 3 3-3M10.500 18.500h3"/>'),
  share: mark('<path d="M8 9.500H5.500v11h13v-11H16"/><path d="M12 14.500V3M8.500 6.300L12 3l3.500 3.300"/>'),
  menu: mark('<circle cx="12" cy="5" r="1.300" fill="#14141f"/><circle cx="12" cy="12" r="1.300" fill="#14141f"/><circle cx="12" cy="19" r="1.300" fill="#14141f"/>'),
  add: mark('<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  open: mark('<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M12 7.500l1.300 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z" fill="#ffd23f"/>')
});

const CHAT_APP_BROWSER = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|BytedanceWebview|musical_ly/;

export function isInstalledWebApp(view = globalThis.window) {
  return view?.navigator?.standalone === true || Boolean(view?.matchMedia?.('(display-mode: standalone)').matches)
    || Boolean(view?.matchMedia?.('(display-mode: fullscreen)').matches);
}

export function isMobileOrInstalledWebApp(view = globalThis.window) {
  if (isInstalledWebApp(view)) return true;
  const nav = view?.navigator;
  if (!nav) return false;
  const ua = String(nav.userAgent ?? '');
  return /iPhone|iPad|iPod|Android|Mobile/i.test(ua)
    || (nav.platform === 'MacIntel' && Number(nav.maxTouchPoints ?? 0) > 1)
    || Boolean(view?.matchMedia?.('(pointer: coarse)').matches);
}

// A title-only help control, not a second install/save or navigation authority.
export function mountWebAppInstall(title, view = globalThis.window) {
  if (!title || isInstalledWebApp(view)) return () => {};
  const nav = view.navigator;
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  // A phone always has a way: the browser's own prompt, or the three steps. A computer needs the prompt.
  const android = /Android/i.test(nav.userAgent ?? '');
  const inApp = CHAT_APP_BROWSER.test(nav.userAgent ?? '');
  let installPrompt = null, prompting = false, disposed = false;
  const doc = title.ownerDocument, lifetime = new AbortController();
  const trigger = doc.createElement('button'), dialog = doc.createElement('dialog');
  trigger.type = 'button'; trigger.className = 'cm-title__install';
  trigger.setAttribute('aria-haspopup', 'dialog');
  dialog.className = 'cm-install';
  const face = doc.createElement('span'), words = doc.createElement('span'), steps = doc.createElement('ol'), heading = doc.createElement('h2'), message = doc.createElement('p'), close = doc.createElement('button');
  heading.id = 'cm-install-heading'; dialog.setAttribute('aria-labelledby', heading.id);
  close.type = 'button'; face.className = 'cm-title__install-mark'; face.innerHTML = MARKS.app; words.className = 'cm-title__install-label'; trigger.append(face, words);
  steps.className = 'cm-install__steps'; message.className = 'cm-install__first';
  const menuMark = ios ? MARKS.share : MARKS.menu;
  const lines = (inApp ? [MARKS.open, menuMark, MARKS.add] : [menuMark, MARKS.add, MARKS.open]).map(picture => {
    const item = doc.createElement('li'), art = doc.createElement('span'), line = doc.createElement('span');
    art.className = 'cm-install__art'; art.innerHTML = picture; item.append(art, line); steps.append(item); return line;
  });
  dialog.append(heading, steps, message, close);
  title.querySelector('.cm-title__controls')?.append(trigger);
  title.append(dialog);
  const relabel = () => {
    const copy = WEB_APP_INSTALL_COPY[getLocale()] ?? WEB_APP_INSTALL_COPY.en;
    words.textContent = trigger.title = copy[0]; trigger.setAttribute('aria-label', copy[0]); heading.textContent = copy[1];
    const own = [copy[ios ? 2 : 4], copy[ios ? 3 : 5]];
    (inApp ? [copy[9].replace('{browser}', ios ? 'Safari' : 'Chrome'), ...own] : [...own, copy[6]]).forEach((text, index) => { lines[index].textContent = text; });
    message.textContent = copy[7]; close.textContent = copy[8];
  };
  relabel(); const unsubscribe = onLocaleChange(relabel);
  trigger.addEventListener('click', async () => {
    if (prompting || disposed) return;
    if (!installPrompt) { if ((ios || android) && !dialog.open) dialog.showModal(); return; }
    const pending = installPrompt; installPrompt = null;
    prompting = true; trigger.disabled = true;
    try {
      // Only an actual browser-provided event can open its confirmation UI.
      await pending.prompt();
      await pending.userChoice;
    } catch { /* A dismissed/expired prompt is not an installation. */ }
    finally { prompting = false; if (!disposed) { trigger.disabled = false; update(); } }
  }, {signal:lifetime.signal});
  close.addEventListener('click', () => dialog.close(), {signal:lifetime.signal});
  dialog.addEventListener('close', () => { if (!title.hidden) trigger.focus({preventScroll:true}); }, {signal:lifetime.signal});
  // An install/orientation change can update display-mode without a reload.
  const display = view.matchMedia?.('(display-mode: standalone)');
  let installed = false;
  const update = () => { trigger.hidden = installed || isInstalledWebApp(view) || (!ios && !android && !installPrompt && !prompting); if (trigger.hidden && dialog.open) dialog.close(); };
  view.addEventListener('beforeinstallprompt', event => {
    if (typeof event.prompt !== 'function' || installed || isInstalledWebApp(view)) return;
    event.preventDefault(); installPrompt = event; update();
  }, {signal:lifetime.signal});
  view.addEventListener('appinstalled', () => { installed = true; installPrompt = null; update(); }, {signal:lifetime.signal});
  display?.addEventListener('change', update, {signal:lifetime.signal});
  update();
  return () => { disposed = true; installPrompt = null; lifetime.abort(); unsubscribe(); dialog.remove(); trigger.remove(); };
}
