// "Connect wallet" button in the header. Shows the address once connected.
import { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { shortHash } from '../utils/format';
import { walletErrorMessage } from '../blockchain/contract';

export default function WalletButton() {
  const { hasWallet, address, connect, isWrongNetwork, config } = useWallet();
  const [isConnecting, setIsConnecting] = useState(false);

  if (!hasWallet) {
    return (
      <a href="https://metamask.io/download/" target="_blank" rel="noreferrer"
        className="rounded-full px-3.5 py-2 text-sm font-medium text-muted no-underline hover:bg-navy-800 hover:text-ink">
        Get MetaMask
      </a>
    );
  }

  if (address) {
    return (
      <span
        title={isWrongNetwork ? 'Your wallet is on another network. It will switch when you record a booking.' : 'Connected wallet'}
        className="inline-flex items-center gap-2 rounded-full border border-polygon/40 px-3 py-1.5 text-sm font-semibold text-polygon max-[900px]:self-start"
      >
        <span className={'h-2 w-2 rounded-full ' + (isWrongNetwork ? 'bg-warning' : 'bg-polygon')} />
        {shortHash(address)}
        {isWrongNetwork && <span className="font-normal text-warning">switch to {config?.chainName}</span>}
      </span>
    );
  }

  async function handleConnect() {
    setIsConnecting(true);
    try {
      await connect();
    } catch (error) {
      alert(walletErrorMessage(error));
    } finally {
      setIsConnecting(false);
    }
  }

  return (
    <button type="button" onClick={handleConnect} disabled={isConnecting}
      className="btn btn-small border-polygon/50 bg-transparent text-polygon hover:border-polygon max-[900px]:self-start">
      {isConnecting ? 'Connecting...' : 'Connect wallet'}
    </button>
  );
}
