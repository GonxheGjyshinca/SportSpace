// Admin: blockchain settings and contract deployment
// The admin deploys the SportSpaceBookings contract with MetaMask.
// The backend then checks the deployment and saves the contract address.
import { useState } from 'react';
import { apiRequest } from '../../api';
import { useWallet } from '../../context/WalletContext';
import { explorerAddressUrl, walletErrorMessage } from '../../blockchain/contract';
import { PanelTitle } from './adminUi';

const STEP_TEXT = {
  wallet: 'Approve the deployment in your wallet...',
  mining: 'Waiting for the block...',
  saving: 'Checking the contract...'
};

export default function BlockchainPanel({ afterChange }) {
  const wallet = useWallet();
  const { config } = wallet;
  const [step, setStep] = useState(null);

  if (!config) return <p className="text-muted">Loading blockchain settings...</p>;

  const isMainnet = config.network === 'polygon';
  const contractUrl = config.contractAddress && explorerAddressUrl(config, config.contractAddress);

  async function handleDeploy() {
    const warning = isMainnet
      ? 'Deploy on Polygon MAINNET? This costs real POL from your wallet.'
      : 'Deploy a new booking contract on ' + config.chainName + '?';
    const replaceNote = config.contractAddress ? ' Bookings recorded in the old contract stay there, but new bookings will use the new one.' : '';
    if (!confirm(warning + replaceNote)) return;

    setStep('wallet');
    try {
      const txHash = await wallet.deployContract(() => setStep('mining'));
      setStep('saving');
      await apiRequest('/api/admin/contract', { method: 'POST', body: { txHash } });
      await wallet.reloadConfig();
      await afterChange('Contract deployed and saved. Bookings can now be recorded on ' + config.chainName + '.');
    } catch (error) {
      afterChange(error.status ? error.message : walletErrorMessage(error), 'error');
    } finally {
      setStep(null);
    }
  }

  const rows = [
    ['Network', config.chainName + (isMainnet ? ' (mainnet, real POL)' : config.network === 'amoy' ? ' (testnet, free test POL)' : ' (local test chain)')],
    ['Chain ID', config.chainId],
    ['RPC', config.rpcUrl],
    ['Your wallet', wallet.address || (wallet.hasWallet ? 'Not connected' : 'No wallet found. Install MetaMask.')]
  ];

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div>
        <PanelTitle title="Booking contract" />
        <dl className="panel mb-5 grid gap-3 p-5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">{label}</dt>
              <dd className="break-all text-right font-semibold">{value}</dd>
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-3">
            <dt className="text-muted">Contract</dt>
            <dd className="break-all text-right font-semibold">
              {config.contractAddress
                ? (contractUrl ? <a className="text-polygon" href={contractUrl} target="_blank" rel="noreferrer">{config.contractAddress}</a> : config.contractAddress)
                : <span className="text-warning">Not deployed yet</span>}
            </dd>
          </div>
        </dl>

        {isMainnet && (
          <div className="mb-4 rounded-[10px] border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
            This site is set to Polygon mainnet. Deploying and every booking record cost real POL.
          </div>
        )}

        <button type="button" className="btn btn-polygon" onClick={handleDeploy} disabled={Boolean(step) || !wallet.hasWallet}>
          {step ? STEP_TEXT[step] : config.contractAddress ? 'Deploy a new contract' : 'Deploy contract'}
        </button>
      </div>

      <aside className="panel p-5 text-sm text-muted">
        <h3 className="mb-3 text-xl text-ink">How it works</h3>
        <ol className="grid list-decimal gap-2 pl-5">
          <li>Install MetaMask and click <strong className="text-ink">Connect wallet</strong> in the menu.</li>
          {config.network === 'amoy' && (
            <li>Get free test POL for Amoy from the <a className="text-polygon" href="https://faucet.polygon.technology/" target="_blank" rel="noreferrer">Polygon faucet</a>.</li>
          )}
          <li>Click <strong className="text-ink">Deploy contract</strong>. MetaMask switches to {config.chainName} and asks you to approve.</li>
          <li>The backend checks the deployment and saves the address. Your wallet becomes the contract owner, so it can also cancel any booking on-chain.</li>
          <li>To switch between testnet and mainnet, change <code className="text-ink">BLOCKCHAIN_NETWORK</code> in <code className="text-ink">backend/.env</code> and deploy on that network.</li>
        </ol>
      </aside>
    </section>
  );
}
