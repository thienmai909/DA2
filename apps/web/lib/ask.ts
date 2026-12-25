/** Hỏi lại trước việc khó hoàn tác, thay cho confirm() của trình duyệt. Trả về true khi người dùng đồng ý. */
export function ask(text: string, yes: string): Promise<boolean> {
  return new Promise((done) => {
    const box = document.createElement('dialog');
    box.className = 'sheet max-w-md p-6';
    box.setAttribute('aria-label', yes);
    const p = Object.assign(document.createElement('p'), { textContent: text });
    const row = Object.assign(document.createElement('div'), { className: 'mt-5 flex justify-end gap-2' });
    const no = Object.assign(document.createElement('button'), { className: 'btn-quiet', textContent: 'Không', onclick: () => box.close() });
    const ok = Object.assign(document.createElement('button'), { className: 'btn', textContent: yes, onclick: () => box.close('ok') });
    row.append(no, ok);
    box.append(p, row);
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'ok'); });
    document.body.append(box);
    box.showModal();
  });
}
