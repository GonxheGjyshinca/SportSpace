// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SportSpace booking register
/// @notice Stores a public, tamper-proof record of every SportSpace booking on Polygon.
///         The website (MongoDB) keeps the full details; the blockchain keeps proof
///         of WHO booked WHICH slot and WHEN, and refuses a second booking for the same slot.
contract SportSpaceBookings {
    struct Booking {
        address booker;      // wallet that recorded the booking
        bytes32 slotKey;     // keccak256("facility:<id>:<date>:<time>") - computed by the backend
        uint64 recordedAt;   // block timestamp
        bool cancelled;
    }

    /// The wallet that deployed the contract (the SportSpace admin).
    address public owner;

    /// bookingId (the MongoDB id of the reservation) => booking record
    mapping(string => Booking) private bookings;

    /// slotKey => bookingId currently holding that slot ("" when free)
    mapping(bytes32 => string) public activeBookingForSlot;

    event BookingRecorded(string bookingId, bytes32 indexed slotKey, address indexed booker);
    event BookingCancelled(string bookingId, bytes32 indexed slotKey, address indexed cancelledBy);

    constructor() {
        owner = msg.sender;
    }

    /// @notice Record a booking. Fails if the booking or the slot is already recorded.
    function recordBooking(string calldata bookingId, bytes32 slotKey) external {
        require(bytes(bookingId).length > 0, "Booking id is required");
        require(bookings[bookingId].booker == address(0), "Booking already recorded");
        require(bytes(activeBookingForSlot[slotKey]).length == 0, "Slot already booked on-chain");

        bookings[bookingId] = Booking({
            booker: msg.sender,
            slotKey: slotKey,
            recordedAt: uint64(block.timestamp),
            cancelled: false
        });
        activeBookingForSlot[slotKey] = bookingId;

        emit BookingRecorded(bookingId, slotKey, msg.sender);
    }

    /// @notice Cancel a booking. Only the wallet that booked it, or the owner, may cancel.
    ///         Cancelling frees the slot so somebody else can record it.
    function cancelBooking(string calldata bookingId) external {
        Booking storage booking = bookings[bookingId];
        require(booking.booker != address(0), "Booking not found");
        require(!booking.cancelled, "Booking already cancelled");
        require(msg.sender == booking.booker || msg.sender == owner, "Only the booker or owner can cancel");

        booking.cancelled = true;
        delete activeBookingForSlot[booking.slotKey];

        emit BookingCancelled(bookingId, booking.slotKey, msg.sender);
    }

    /// @notice Read one booking (anyone can verify a booking).
    function getBooking(string calldata bookingId)
        external
        view
        returns (address booker, bytes32 slotKey, uint64 recordedAt, bool cancelled)
    {
        Booking memory booking = bookings[bookingId];
        return (booking.booker, booking.slotKey, booking.recordedAt, booking.cancelled);
    }

    /// @notice Is this slot currently held by a booking on-chain?
    function isSlotTaken(bytes32 slotKey) external view returns (bool) {
        return bytes(activeBookingForSlot[slotKey]).length > 0;
    }
}
