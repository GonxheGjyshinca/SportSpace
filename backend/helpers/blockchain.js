// ------------------------------------------------------------
// blockchain.js - everything the backend does with Polygon (via viem)
// ------------------------------------------------------------
// The backend NEVER signs transactions and holds NO private keys.
// Users sign in their own wallet (MetaMask). The backend only READS
// the blockchain to check that a transaction really happened.
// ------------------------------------------------------------
const { createPublicClient, http, keccak256, toHex, parseEventLogs, isAddress, getAddress } = require('viem');
const { polygon, polygonAmoy, localhost } = require('viem/chains');
const contractAbi = require('../../shared/SportSpaceBookings.abi.json');
const Setting = require('../models/Setting');

// The networks this app supports. Choose one with BLOCKCHAIN_NETWORK in backend/.env
const NETWORKS = {
  amoy: { chain: polygonAmoy, explorerUrl: 'https://amoy.polygonscan.com' },     // Polygon testnet (free test POL)
  polygon: { chain: polygon, explorerUrl: 'https://polygonscan.com' },           // Polygon mainnet (real POL)
  localhost: { chain: localhost, explorerUrl: '' }                               // local test chain (development)
};

const networkName = process.env.BLOCKCHAIN_NETWORK || 'amoy';
if (!NETWORKS[networkName]) {
  throw new Error('BLOCKCHAIN_NETWORK must be one of: ' + Object.keys(NETWORKS).join(', '));
}
const network = NETWORKS[networkName];
const rpcUrl = process.env.RPC_URL || network.chain.rpcUrls.default.http[0];

// A "public client" can read from the blockchain (no wallet needed)
const publicClient = createPublicClient({ chain: network.chain, transport: http(rpcUrl) });

// Errors we create here have status 400, so the API returns a clear message
function blockchainError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

// ---------- Contract address ----------

// Each network has its own contract, so the setting name includes the network
const CONTRACT_SETTING_KEY = 'contractAddress:' + networkName;

// The address saved by the admin (after deploying from the website) wins;
// otherwise CONTRACT_ADDRESS from backend/.env is used.
async function getContractAddress() {
  const saved = await Setting.findOne({ key: CONTRACT_SETTING_KEY });
  const address = (saved && saved.value) || process.env.CONTRACT_ADDRESS || '';
  return isAddress(address) ? getAddress(address) : null;
}

async function saveContractAddress(address) {
  await Setting.findOneAndUpdate({ key: CONTRACT_SETTING_KEY }, { value: address }, { upsert: true });
}

// What the frontend needs to know to talk to the same network and contract
async function getPublicConfig() {
  return {
    network: networkName,
    chainId: network.chain.id,
    chainName: network.chain.name,
    nativeCurrency: network.chain.nativeCurrency,
    rpcUrl: rpcUrl,
    explorerUrl: network.explorerUrl,
    contractAddress: await getContractAddress()
  };
}

// ---------- Slot key ----------

// A short fingerprint of a slot, e.g. keccak256("facility:665f...:2026-11-20:18:00").
// The contract uses it to refuse a second booking for the same slot.
function computeSlotKey(type, itemId, date, startTime) {
  return keccak256(toHex(type + ':' + itemId + ':' + date + ':' + startTime));
}

// ---------- Checking transactions ----------

// Waits for the transaction and returns its receipt, or throws a readable error.
async function getSuccessfulReceipt(txHash) {
  if (typeof txHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    throw blockchainError('That is not a valid transaction hash.');
  }
  let receipt;
  try {
    receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 60_000 });
  } catch (error) {
    throw blockchainError('Could not find this transaction on ' + network.chain.name + ' yet. Wait a moment and try again.');
  }
  if (receipt.status !== 'success') {
    throw blockchainError('The transaction failed on the blockchain.');
  }
  return receipt;
}

// Finds one of our contract's events inside a receipt
function findContractEvent(receipt, contractAddress, eventName) {
  const events = parseEventLogs({ abi: contractAbi, logs: receipt.logs, eventName: eventName });
  return events.find((event) => event.address.toLowerCase() === contractAddress.toLowerCase());
}

// Checks that txHash recorded exactly this reservation in our contract.
// Returns the wallet address that signed it.
async function verifyBookingRecorded(txHash, reservation) {
  const contractAddress = await getContractAddress();
  if (!contractAddress) throw blockchainError('The booking contract has not been deployed yet.');

  const receipt = await getSuccessfulReceipt(txHash);
  const event = findContractEvent(receipt, contractAddress, 'BookingRecorded');
  if (!event) {
    throw blockchainError('This transaction did not record a booking in the SportSpace contract.');
  }
  if (event.args.bookingId !== reservation.id || event.args.slotKey !== reservation.slotKey) {
    throw blockchainError('This transaction recorded a different booking.');
  }
  return { walletAddress: event.args.booker, contractAddress: contractAddress };
}

// Checks that txHash cancelled exactly this reservation in our contract.
async function verifyBookingCancelled(txHash, reservation) {
  const receipt = await getSuccessfulReceipt(txHash);
  const event = findContractEvent(receipt, reservation.contractAddress, 'BookingCancelled');
  if (!event || event.args.bookingId !== reservation.id) {
    throw blockchainError('This transaction did not cancel this booking in the SportSpace contract.');
  }
}

// Checks a contract deployment made by the admin from the website.
async function verifyDeployment(txHash) {
  const receipt = await getSuccessfulReceipt(txHash);
  if (!receipt.contractAddress) {
    throw blockchainError('This transaction did not deploy a contract.');
  }
  // Make sure it really is our contract by calling one of its functions
  try {
    await publicClient.readContract({ address: receipt.contractAddress, abi: contractAbi, functionName: 'isSlotTaken', args: [toHex(0, { size: 32 })] });
  } catch (error) {
    throw blockchainError('The deployed contract is not a SportSpace booking contract.');
  }
  return getAddress(receipt.contractAddress);
}

module.exports = {
  networkName,
  getContractAddress,
  saveContractAddress,
  getPublicConfig,
  computeSlotKey,
  verifyBookingRecorded,
  verifyBookingCancelled,
  verifyDeployment
};
