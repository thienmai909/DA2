'use client';
import { useEffect } from 'react';
import { Missing } from '@/components/missing';

export default function Broken({ error }: { error: Error }) {
  useEffect(() => { console.error(error); }, [error]);
  return <Missing title="Trang này gặp lỗi" text="Dữ liệu của bạn không bị mất. Hãy tải lại trang, nếu vẫn lỗi thì thử lại sau ít phút."><button type="button" className="btn" onClick={() => location.reload()}>Tải lại trang</button><button type="button" className="btn-quiet" onClick={() => location.assign('/')}>Về trang chủ</button></Missing>;
}
