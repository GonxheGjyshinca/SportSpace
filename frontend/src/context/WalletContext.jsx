// ============================================================
// WalletContext - MetaMask + Polygon through viem
// ------------------------------------------------------------
// - loads the network + contract address from the backend
// - connects the user's wallet (MetaMask or any browser wallet)
// - switches the wallet to the right network (Amoy or Polygon)
// - sends the contract transactions and waits until they are mined
// The private key never leaves the wallet: MetaMask asks the user
// to approve every transaction.
// ============================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createPublicClient, createWalletClient, custom } from 'viem';
import { apiRequest } from '../api';
import { CONTRACT_ABI, CONTRACT_BYTECODE, buildChain } from '../blockchain/contract';

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [config, setConfig] = useState(null);     // from GET /api/blockchain/config
  const [address, setAddress] = useState(null);   // connected wallet address
  const [walletChainId, setWalletChainId] = useState(null);

  // Is a browser wallet (MetaMask) installed? Some wallets load a moment
  // after the page and then fire "ethereum#initialized".
  const [hasWallet, setHasWallet] = useState(Boolean(window.ethereum));
  useEffect(() => {
    if (hasWallet) return;
    const onInitialized = () => setHasWallet(Boolean(window.ethereum));
    window.addEventListener('ethereum#initialized', onInitialized, { once: true });
    return () => window.removeEventListener('ethereum#initialized', onInitialized);
  }, [hasWallet]);

  const chain = useMemo(() => (config ? buildChain(config) : null), [config]);

  // viem clients that talk to the blockchain THROUGH the user's wallet
  const walletClient = useMemo(
    () => (hasWallet && chain ? createWalletClient({ chain, transport: custom(window.ethereum) }) : null),
    [hasWallet, chain]
  );
  const publicClient = useMemo(
    () => (hasWallet && chain ? createPublicClient({ chain, transport: custom(window.ethereum) }) : null),
    [hasWallet, chain]
  );

  const loadConfig = useCallback(async () => {
    try {
      setConfig(await apiRequest('/api/blockchain/config'));
    } catch {
      setConfig(null);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Keep track of account and network changes made inside MetaMask
  useEffect(() => {
    if (!hasWallet) return;
    const ethereum = window.ethereum;
    const onAccounts = (accounts) => setAddress(accounts[0] || null);
    const onChain = (chainIdHex) => setWalletChainId(parseInt(chainIdHex, 16));

    // Already connected earlier? (does not open a MetaMask popup)
    ethereum.request({ method: 'eth_accounts' }).then(onAccounts).catch(() => {});
    ethereum.request({ method: 'eth_chainId' }).then(onChain).catch(() => {});

    ethereum.on?.('accountsChanged', onAccounts);
    ethereum.on?.('chainChanged', onChain);
    return () => {
      ethereum.removeListener?.('accountsChanged', onAccounts);
      ethereum.removeListener?.('chainChanged', onChain);
    };
  }, [hasWallet]);

  // Opens MetaMask and asks the user to connect
  async function connect() {
    if (!walletClient) throw new Error('No wallet found. Install MetaMask to use the blockchain features.');
    const [account] = await walletClient.requestAddresses();
    setAddress(account);
    return account;
  }

  // Makes sure MetaMask is on the network the backend uses (adds it if needed)
  async function ensureCorrectNetwork() {
    const currentId = await walletClient.getChainId();
    if (currentId === chain.id) return;
    try {
      await walletClient.switchChain({ id: chain.id });
    } catch (error) {
      // 4902 = MetaMask does not know this network yet
      if (error.code === 4902 || /unrecognized chain/i.test(error.message)) {
        await walletClient.addChain({ chain });
      } else {
        throw error;
      }
    }
    setWalletChainId(chain.id);
  }

  // Waits until the transaction is in a block and checks that it did not fail
  async function waitForSuccess(hash) {
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') {
      throw new Error('The transaction failed on the blockchain.');
    }
    return receipt;
  }

  // Shared steps for every transaction: connect, right network, then send
  async function prepare() {
    if (!config?.contractAddress) throw new Error('The booking contract is not deployed yet.');
    const account = address || (await connect());
    await ensureCorrectNetwork();
    return account;
  }

  // Calls recordBooking(bookingId, slotKey) on the contract. Returns the tx hash once mined.
  // onSent (optional) is called after the user approved, while we wait for the block.
  async function recordBooking(reservation, onSent) {
    const account = await prepare();
    const hash = await walletClient.writeContract({
      account,
      chain,
      address: config.contractAddress,
      abi: CONTRACT_ABI,
      functionName: 'recordBooking',
      args: [reservation.id, reservation.slotKey]
    });
    onSent?.(hash);
    await waitForSuccess(hash);
    return hash;
  }

  // Calls cancelBooking(bookingId). Returns the tx hash once mined.
  async function cancelBooking(reservation, onSent) {
    const account = await prepare();
    const hash = await walletClient.writeContract({
      account,
      chain,
      address: reservation.contractAddress || config.contractAddress,
      abi: CONTRACT_ABI,
      functionName: 'cancelBooking',
      args: [reservation.id]
    });
    onSent?.(hash);
    await waitForSuccess(hash);
    return hash;
  }

  // Admin only: deploys a new SportSpaceBookings contract from the connected wallet
  async function deployContract(onSent) {
    const account = address || (await connect());
    await ensureCorrectNetwork();
    const hash = await walletClient.deployContract({ account, chain, abi: CONTRACT_ABI, bytecode: CONTRACT_BYTECODE });
    onSent?.(hash);
    await waitForSuccess(hash);
    return hash;
  }

  const value = {
    config,
    reloadConfig: loadConfig,
    hasWallet,
    address,
    isWrongNetwork: Boolean(address && config && walletChainId && walletChainId !== config.chainId),
    isReady: Boolean(config?.contractAddress),
    connect,
    recordBooking,
    cancelBooking,
    deployContract
  };
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  return useContext(WalletContext);
}
