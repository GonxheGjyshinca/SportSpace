// ============================================================
// OnChainRecord - shows whether a booking is on Polygon and
// lets the user record it with their wallet.
// Steps when the button is clicked:
//   1. wallet.recordBooking()  -> MetaMask asks the user to approve
//   2. wait until the transaction is in a block
//   3. POST /api/reservations/:id/blockchain { txHash }
//      -> the backend checks the transaction and saves the proof
// ============================================================
import { useState } from 'react';
import { apiRequest } from '../api';
import { useWallet } from '../context/WalletContext';
import { explorerTxUrl, walletErrorMessage } from '../blockchain/contract';
import { shortHash } from '../utils/format';

const STEP_TEXT = {
  wallet: 'Approve the transaction in your wallet...',
  mining: 'Waiting for Polygon to confirm...',
  saving: 'Checking the transaction...'
};

export default function OnChainRecord({ reservation, onRecorded, compact = false }) {
  const wallet = useWallet();
  const [step, setStep] = useState(null); // null | "wallet" | "mining" | "saving"
  const [error, setError] = useState('');

  const config = wallet.config;

  // Already recorded: show the proof
  if (reservation.onChain) {
    const url = explorerTxUrl(config, reservation.txHash);
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-polygon/15 px-2.5 py-0.5 font-semibold text-polygon">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          On {config?.chainName || 'Polygon'}
        </span>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="text-polygon underline-offset-2 hover:underline">
            View transaction {shortHash(reservation.txHash)}
          </a>
        ) : (
          <span className="text-muted">tx {shortHash(reservation.txHash)}</span>
        )}
      </div>
    );
  }

  // Only upcoming, confirmed bookings can still be recorded
  if (!reservation.isUpcoming) return null;

  if (!config?.contractAddress) {
    return compact ? null : (
      <p className="text-sm text-muted">Recording on Polygon becomes available once the admin deploys the booking contract.</p>
    );
  }

  if (!wallet.hasWallet) {
    return (
      <p className="text-sm text-muted">
        <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" className="text-polygon">Install MetaMask</a>
        {' '}to record this booking on {config.chainName}.
      </p>
    );
  }

  async function handleRecord() {
    setError('');
    setStep('wallet');
    try {
      const txHash = await wallet.recordBooking(reservation, () => setStep('mining'));
      setStep('saving');
      const data = await apiRequest('/api/reservations/' + reservation.id + '/blockchain', { method: 'POST', body: { txHash } });
      onRecorded?.(data.reservation);
    } catch (problem) {
      setError(problem.status ? problem.message : walletErrorMessage(problem));
    } finally {
      setStep(null);
    }
  }

  return (
    <div className={compact ? '' : 'rounded-2xl border border-polygon/30 bg-polygon/5 p-4'}>
      {!compact && (
        <p className="mb-3 text-sm text-muted">
          Save public proof of this booking on {config.chainName}. Your wallet pays a small gas fee
          {config.network === 'polygon' ? ' in real POL.' : ' in free test POL.'}
        </p>
      )}
      {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
      <button type="button" onClick={handleRecord} disabled={Boolean(step)} className={'btn btn-polygon ' + (compact ? 'btn-small' : 'w-full')}>
        {step ? STEP_TEXT[step] : 'Record on ' + config.chainName}
      </button>
    </div>
  );
}
