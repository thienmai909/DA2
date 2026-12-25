'use client';
import { Select } from './select';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { api, errorText } from '@/lib/api';
import type { User } from '@/lib/types';
import { Surface } from './motion-bg';
import { useSession } from './session';
import { ErrorNote } from './ui';

function Form({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/';
  const { setUser } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== ''));
    setBusy(true);
    try {
      const { user } = await api<{ user: User }>(`/auth/${mode}`, { body: data });
      setUser(user);
      // Chỉ quay về trang trong web này
      router.push(/^\/(?![/\\])/.test(next) ? next : '/');
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return (
    <div className="water bleed relative grid content-center px-4 py-12"><Surface /><form onSubmit={submit} className="panel relative mx-auto grid w-full max-w-md gap-4 shadow-high">
      <h1>{register ? 'Đăng ký' : 'Đăng nhập'}</h1>
      {register && <label><span className="label">Họ tên</span><input className="field" name="fullName" required minLength={2} autoComplete="name" /></label>}
      <label><span className="label">Email</span><input className="field" name="email" type="email" required autoComplete="email" /></label>
      <label><span className="label">Mật khẩu</span><input className="field" name="password" type="password" required minLength={register ? 8 : 1} autoComplete={register ? 'new-password' : 'current-password'} /></label>
      {register && <>
        <label><span className="label">Số điện thoại (không bắt buộc)</span><input className="field" name="phone" inputMode="tel" pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" /></label>
        <Select label="Bạn muốn" name="role" defaultValue="GUEST" options={[{ value: 'GUEST', label: 'Thuê nhà' }, { value: 'HOST', label: 'Cho thuê nhà' }]} />
      </>}
      <ErrorNote text={error} />
      <button className="btn" disabled={busy}>{register ? 'Đăng ký' : 'Đăng nhập'}</button>
      <p className="text-sm text-mute">{register ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}<Link className="text-sea underline" href={`/${register ? 'login' : 'register'}?next=${encodeURIComponent(next)}`}>{register ? 'Đăng nhập' : 'Đăng ký'}</Link></p>
    </form></div>
  );
}
export const AuthForm = (props: { mode: 'login' | 'register' }) => <Suspense><Form {...props} /></Suspense>;
