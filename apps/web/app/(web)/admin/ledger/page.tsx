import { AdminHead } from '@/components/admin-shell';
import { LedgerView } from '@/components/money-admin';

export default function Page() { return <><AdminHead title="Dòng tiền" text="Mọi khoản tiền đã vào và ra, để đối chiếu với cổng thanh toán." /><LedgerView /></>; }
