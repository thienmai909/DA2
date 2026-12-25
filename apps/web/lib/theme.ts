export const THEME_KEY = 'giao-dien';
/** Chạy trước khi trang vẽ: theo lựa chọn đã lưu, chưa chọn thì theo máy. */
export const THEME_SCRIPT = `var t=s.getItem('${THEME_KEY}');d.dataset.theme=t==='toi'||(t!=='sang'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';`;
