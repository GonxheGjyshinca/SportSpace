// ============================================================
// cancelReservation - used by My Bookings and the Admin page
// ------------------------------------------------------------
// If the booking is recorded in the current contract, it must be
// cancelled on-chain first (so the slot is free there too). The
// backend then checks that cancel transaction before cancelling
// the booking in MongoDB.
// ============================================================
import { apiRequest } from '../api';

export function needsOnChainCancel(reservation, config) {
  return Boolean(
    reservation.onChain &&
    config?.contractAddress &&
    reservation.contractAddress?.toLowerCase() === config.contractAddress.toLowerCase()
  );
}

// wallet = the object from useWallet()
export async function cancelReservation(reservation, wallet) {
  let cancelTxHash;
  if (needsOnChainCancel(reservation, wallet.config)) {
    cancelTxHash = await wallet.cancelBooking(reservation);
  }
  return apiRequest('/api/reservations/' + reservation.id, {
    method: 'DELETE',
    body: cancelTxHash ? { cancelTxHash } : undefined
  });
}
