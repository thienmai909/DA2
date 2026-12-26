/** Hỏi lại trước việc khó hoàn tác, thay cho confirm() của trình duyệt. Trả về true khi người dùng đồng ý. */
/** danger: nút đồng ý màu đỏ, tiêu điểm nằm ở nút Không. list: những thứ sẽ bị ảnh hưởng. */
export function ask(text: string, yes: string, { danger, list }: { danger?: boolean; list?: string[] } = {}): Promise<boolean> {
  return new Promise((done) => {
    const box = document.createElement('dialog');
    // Trả lời ngay khi bấm. Sự kiện close của trình duyệt có thể tới trễ, nên chỉ dùng cho phím Esc.
    const end = (yes: boolean) => { done(yes); box.close(); box.remove(); };
    box.className = 'sheet max-w-md p-6';
    box.setAttribute('aria-label', yes);
    const p = Object.assign(document.createElement('p'), { textContent: text });
    const row = Object.assign(document.createElement('div'), { className: 'mt-5 flex justify-end gap-2' });
    const no = Object.assign(document.createElement('button'), { className: 'btn-quiet', textContent: 'Không', onclick: () => end(false) });
    const ok = Object.assign(document.createElement('button'), { className: danger ? 'btn-danger' : 'btn', textContent: yes, onclick: () => end(true) });
    row.append(no, ok);
    box.append(p);
    if (list?.length) {
      const ul = Object.assign(document.createElement('ul'), { className: 'mt-3 max-h-52 overflow-y-auto rounded-2xl bg-foam px-4 py-3 [scrollbar-width:thin]', tabIndex: 0 });
      ul.append(...list.map((t) => Object.assign(document.createElement('li'), { className: 'py-0.5 font-semibold', textContent: t })));
      box.append(ul);
    }
    box.append(row);
    box.addEventListener('click', (e) => { if (e.target === box) end(false); });
    box.addEventListener('cancel', () => end(false));
    document.body.append(box);
    box.showModal();
    if (danger) no.focus();
  });
}
