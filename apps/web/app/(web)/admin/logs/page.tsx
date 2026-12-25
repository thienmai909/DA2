import { AdminHead } from '@/components/admin-shell';
import { Logs } from '@/components/money-admin';

export default function Page() { return <><AdminHead title="Nhật ký" text="Nhật ký chỉ ghi thêm, không ai sửa hay xóa được, kể cả quản trị viên." /><Logs /></>; }
