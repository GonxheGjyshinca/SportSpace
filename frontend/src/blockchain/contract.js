// ============================================================
// contract.js - the smart contract's ABI and small helpers
// ------------------------------------------------------------
// The ABI ("Application Binary Interface") is the list of the
// contract's functions and events. viem needs it to encode our
// calls (recordBooking, cancelBooking) and decode the answers.
// It is generated from contracts/SportSpaceBookings.sol by
// "npm run compile:contract" into the shared/ folder, which the
// backend uses too - so both sides always use the same ABI.
// ============================================================
import { defineChain } from 'viem';
import contractArtifact from '../../../shared/SportSpaceBookings.json';

export const CONTRACT_ABI = contractArtifact.abi;
export const CONTRACT_BYTECODE = contractArtifact.bytecode; // only needed to deploy

// Builds a viem "chain" object from the settings the backend sends
// (GET /api/blockchain/config), e.g. Polygon Amoy (80002) or Polygon (137).
export function buildChain(config) {
  return defineChain({
    id: config.chainId,
    name: config.chainName,
    nativeCurrency: config.nativeCurrency,
    rpcUrls: { default: { http: [config.rpcUrl] } },
    blockExplorers: config.explorerUrl ? { default: { name: 'Polygonscan', url: config.explorerUrl } } : undefined
  });
}

export function explorerTxUrl(config, txHash) {
  return config?.explorerUrl ? config.explorerUrl + '/tx/' + txHash : null;
}

export function explorerAddressUrl(config, address) {
  return config?.explorerUrl ? config.explorerUrl + '/address/' + address : null;
}

// Turns wallet / contract errors into a short sentence for the user
export function walletErrorMessage(error) {
  const text = (error && (error.shortMessage || error.message)) || 'Something went wrong in your wallet.';
  if (/user rejected|user denied/i.test(text)) return 'You cancelled the request in your wallet.';
  if (/insufficient funds/i.test(text)) return 'Your wallet does not have enough POL to pay the gas fee.';
  const reason = text.match(/reason:\s*(.+)/);
  if (reason) return 'The contract refused: ' + reason[1];
  return text.split('\n')[0];
}
