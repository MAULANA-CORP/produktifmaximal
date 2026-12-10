import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useLifeData } from '../../lib/useLifeData';
import { PageHeader, Tabs } from '../../components/ui';
import TransactionModal from '../../components/TransactionModal';
import WalletTab from './WalletTab';
import TransactionsTab from './TransactionsTab';
import BudgetTab from './BudgetTab';
import DebtsTab from './DebtsTab';

const tabs = [
  { id: 'dompet', label: 'Dompet' },
  { id: 'transaksi', label: 'Transaksi' },
  { id: 'budget', label: 'Budget' },
  { id: 'utang', label: 'Utang-Piutang' },
] as const;
type Tab = (typeof tabs)[number]['id'];

export default function FinancePage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = tabs.some((t) => t.id === raw) ? (raw as Tab) : 'dompet';
  const [trxOpen, setTrxOpen] = useState(false);
  const { data, loading, error, reload } = useLifeData();

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Keuangan"
        title="Dompet & Arus Uang"
        subtitle="Tahu ke mana uang pergi, dan siapa yang perlu dibayar."
        action={
          <button className="btn-gold" onClick={() => setTrxOpen(true)}>
            <Plus size={18} /> Catat transaksi
          </button>
        }
      />
      <Tabs tabs={[...tabs]} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} />
      {loading && <p className="text-sm text-muted">Memuat...</p>}
      {error && <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error}</p>}
      {!loading && !error && (
        <>
          {tab === 'dompet' && <WalletTab data={data} reload={reload} />}
          {tab === 'transaksi' && <TransactionsTab data={data} reload={reload} />}
          {tab === 'budget' && <BudgetTab data={data} reload={reload} />}
          {tab === 'utang' && <DebtsTab data={data} reload={reload} />}
        </>
      )}
      <TransactionModal open={trxOpen} onClose={() => setTrxOpen(false)} accounts={data.accounts} reload={reload} />
    </div>
  );
}
