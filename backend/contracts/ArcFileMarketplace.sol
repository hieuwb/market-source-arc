// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract ArcFileMarketplace is Ownable, ReentrancyGuard {
    struct Listing {
        uint256 id;
        address seller;
        uint256 price;
        string metadataURI;
        string fileCid;
        bool active;
        uint64 createdAt;
        uint64 updatedAt;
    }

    uint256 public constant MAX_PLATFORM_FEE_BPS = 1_000;
    uint256 public constant MAX_METADATA_URI_BYTES = 24_000;
    uint256 public constant MAX_FILE_REF_BYTES = 96;
    uint256 public listingCount;
    uint256 public platformFeeBps;
    uint256 public withdrawFeeBps;
    address public treasury;

    mapping(uint256 listingId => Listing) private _listings;
    mapping(uint256 listingId => mapping(address buyer => bool)) private _purchases;
    mapping(address account => uint256 amount) private _balances;

    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        uint256 price,
        string metadataURI,
        string fileCid
    );
    event ListingUpdated(uint256 indexed listingId, uint256 price, string metadataURI, string fileCid, bool active);
    event ListingDeactivated(uint256 indexed listingId);
    event Purchased(uint256 indexed listingId, address indexed buyer, address indexed seller, uint256 price);
    event Withdrawn(address indexed account, uint256 amount, uint256 fee);
    event PlatformFeeUpdated(uint256 platformFeeBps);
    event WithdrawFeeUpdated(uint256 withdrawFeeBps);
    event TreasuryUpdated(address indexed treasury);

    error EmptyMetadataURI();
    error EmptyFileCid();
    error MetadataURITooLarge();
    error FileReferenceTooLarge();
    error InvalidPrice();
    error InvalidListing();
    error InactiveListing();
    error UnauthorizedSeller();
    error AlreadyPurchased();
    error IncorrectPayment();
    error InvalidTreasury();
    error FeeTooHigh();
    error NothingToWithdraw();
    error TransferFailed();

    constructor(address initialTreasury, uint256 initialPlatformFeeBps, uint256 initialWithdrawFeeBps) Ownable(msg.sender) {
        if (initialTreasury == address(0)) revert InvalidTreasury();
        if (initialPlatformFeeBps > MAX_PLATFORM_FEE_BPS) revert FeeTooHigh();
        if (initialWithdrawFeeBps > MAX_PLATFORM_FEE_BPS) revert FeeTooHigh();

        treasury = initialTreasury;
        platformFeeBps = initialPlatformFeeBps;
        withdrawFeeBps = initialWithdrawFeeBps;
    }

    function createListing(
        string calldata metadataURI,
        string calldata fileCid,
        uint256 price
    ) external returns (uint256 listingId) {
        _validateFileData(metadataURI, fileCid);
        if (price == 0) revert InvalidPrice();

        listingId = ++listingCount;
        _listings[listingId] = Listing({
            id: listingId,
            seller: msg.sender,
            price: price,
            metadataURI: metadataURI,
            fileCid: fileCid,
            active: true,
            createdAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp)
        });

        emit ListingCreated(listingId, msg.sender, price, metadataURI, fileCid);
    }

    function updateListing(
        uint256 listingId,
        string calldata metadataURI,
        string calldata fileCid,
        uint256 price,
        bool active
    ) external {
        Listing storage listing = _requireListing(listingId);
        if (listing.seller != msg.sender) revert UnauthorizedSeller();
        _validateFileData(metadataURI, fileCid);
        if (price == 0) revert InvalidPrice();

        listing.metadataURI = metadataURI;
        listing.fileCid = fileCid;
        listing.price = price;
        listing.active = active;
        listing.updatedAt = uint64(block.timestamp);

        emit ListingUpdated(listingId, price, metadataURI, fileCid, active);
    }

    function deactivateListing(uint256 listingId) external {
        Listing storage listing = _requireListing(listingId);
        if (listing.seller != msg.sender) revert UnauthorizedSeller();

        listing.active = false;
        listing.updatedAt = uint64(block.timestamp);

        emit ListingDeactivated(listingId);
        emit ListingUpdated(listingId, listing.price, listing.metadataURI, listing.fileCid, false);
    }

    function buy(uint256 listingId) external payable nonReentrant {
        Listing storage listing = _requireListing(listingId);
        if (!listing.active) revert InactiveListing();
        if (_purchases[listingId][msg.sender]) revert AlreadyPurchased();
        if (msg.value != listing.price) revert IncorrectPayment();

        _purchases[listingId][msg.sender] = true;

        uint256 fee = (msg.value * platformFeeBps) / 10_000;
        uint256 sellerAmount = msg.value - fee;
        _balances[listing.seller] += sellerAmount;
        if (fee > 0) {
            _balances[treasury] += fee;
        }

        emit Purchased(listingId, msg.sender, listing.seller, msg.value);
    }

    function withdraw() external nonReentrant {
        uint256 amount = _balances[msg.sender];
        if (amount == 0) revert NothingToWithdraw();

        _balances[msg.sender] = 0;

        uint256 fee = msg.sender == treasury ? 0 : (amount * withdrawFeeBps) / 10_000;
        uint256 payout = amount - fee;
        if (fee > 0) {
            _balances[treasury] += fee;
        }

        (bool ok, ) = payable(msg.sender).call{value: payout}("");
        if (!ok) {
            _balances[msg.sender] = amount;
            if (fee > 0) {
                _balances[treasury] -= fee;
            }
            revert TransferFailed();
        }

        emit Withdrawn(msg.sender, payout, fee);
    }

    function setPlatformFeeBps(uint256 newPlatformFeeBps) external onlyOwner {
        if (newPlatformFeeBps > MAX_PLATFORM_FEE_BPS) revert FeeTooHigh();
        platformFeeBps = newPlatformFeeBps;
        emit PlatformFeeUpdated(newPlatformFeeBps);
    }

    function setWithdrawFeeBps(uint256 newWithdrawFeeBps) external onlyOwner {
        if (newWithdrawFeeBps > MAX_PLATFORM_FEE_BPS) revert FeeTooHigh();
        withdrawFeeBps = newWithdrawFeeBps;
        emit WithdrawFeeUpdated(newWithdrawFeeBps);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert InvalidTreasury();
        treasury = newTreasury;
        emit TreasuryUpdated(newTreasury);
    }

    function getListing(uint256 listingId) external view returns (Listing memory) {
        return _requireListingView(listingId);
    }

    function hasPurchased(uint256 listingId, address buyer) external view returns (bool) {
        return _purchases[listingId][buyer];
    }

    function withdrawableBalance(address account) external view returns (uint256) {
        return _balances[account];
    }

    function _requireListing(uint256 listingId) private view returns (Listing storage listing) {
        listing = _listings[listingId];
        if (listing.seller == address(0)) revert InvalidListing();
    }

    function _requireListingView(uint256 listingId) private view returns (Listing memory listing) {
        listing = _listings[listingId];
        if (listing.seller == address(0)) revert InvalidListing();
    }

    function _validateFileData(string calldata metadataURI, string calldata fileCid) private pure {
        uint256 metadataLength = bytes(metadataURI).length;
        uint256 fileCidLength = bytes(fileCid).length;
        if (metadataLength == 0) revert EmptyMetadataURI();
        if (fileCidLength == 0) revert EmptyFileCid();
        if (metadataLength > MAX_METADATA_URI_BYTES) revert MetadataURITooLarge();
        if (fileCidLength > MAX_FILE_REF_BYTES) revert FileReferenceTooLarge();
    }
}
