const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ArcFileMarketplace", function () {
  async function deployFixture() {
    const [owner, seller, buyer, treasury, other] = await ethers.getSigners();
    const Marketplace = await ethers.getContractFactory("ArcFileMarketplace");
    const marketplace = await Marketplace.deploy(treasury.address, 300, 300);
    await marketplace.waitForDeployment();

    return { marketplace, owner, seller, buyer, treasury, other };
  }

  it("creates a listing", async function () {
    const { marketplace, seller } = await deployFixture();
    const price = ethers.parseEther("5");

    await expect(
      marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", price)
    )
      .to.emit(marketplace, "ListingCreated")
      .withArgs(1, seller.address, price, "ipfs://metadata", "bafy-file");

    const listing = await marketplace.getListing(1);
    expect(listing.seller).to.equal(seller.address);
    expect(listing.price).to.equal(price);
    expect(listing.active).to.equal(true);
  });

  it("rejects invalid listings", async function () {
    const { marketplace, seller } = await deployFixture();

    await expect(marketplace.connect(seller).createListing("", "bafy-file", 1n)).to.be.revertedWithCustomError(
      marketplace,
      "EmptyMetadataURI"
    );
    await expect(marketplace.connect(seller).createListing("ipfs://metadata", "", 1n)).to.be.revertedWithCustomError(
      marketplace,
      "EmptyFileCid"
    );
    await expect(marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", 0n)).to.be.revertedWithCustomError(
      marketplace,
      "InvalidPrice"
    );
    await expect(
      marketplace.connect(seller).createListing("m".repeat(24001), "sha256:1234", 1n)
    ).to.be.revertedWithCustomError(marketplace, "MetadataURITooLarge");
    await expect(
      marketplace.connect(seller).createListing("data:metadata", "f".repeat(97), 1n)
    ).to.be.revertedWithCustomError(marketplace, "FileReferenceTooLarge");
  });

  it("records purchases and credits withdraw balances", async function () {
    const { marketplace, seller, buyer, treasury } = await deployFixture();
    const price = ethers.parseEther("10");

    await marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", price);

    await expect(marketplace.connect(buyer).buy(1, { value: price }))
      .to.emit(marketplace, "Purchased")
      .withArgs(1, buyer.address, seller.address, price);

    expect(await marketplace.hasPurchased(1, buyer.address)).to.equal(true);
    expect(await marketplace.withdrawableBalance(seller.address)).to.equal(ethers.parseEther("9.7"));
    expect(await marketplace.withdrawableBalance(treasury.address)).to.equal(ethers.parseEther("0.3"));
  });

  it("rejects incorrect purchase flows", async function () {
    const { marketplace, seller, buyer } = await deployFixture();
    const price = ethers.parseEther("1");

    await marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", price);

    await expect(marketplace.connect(buyer).buy(1, { value: ethers.parseEther("0.5") })).to.be.revertedWithCustomError(
      marketplace,
      "IncorrectPayment"
    );

    await marketplace.connect(buyer).buy(1, { value: price });
    await expect(marketplace.connect(buyer).buy(1, { value: price })).to.be.revertedWithCustomError(
      marketplace,
      "AlreadyPurchased"
    );

    await marketplace.connect(seller).deactivateListing(1);
    await expect(marketplace.connect(seller).buy(1, { value: price })).to.be.revertedWithCustomError(
      marketplace,
      "InactiveListing"
    );
  });

  it("allows only sellers to update or deactivate their listing", async function () {
    const { marketplace, seller, other } = await deployFixture();

    await marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", ethers.parseEther("1"));

    await expect(
      marketplace.connect(other).updateListing(1, "ipfs://new", "bafy-new", ethers.parseEther("2"), true)
    ).to.be.revertedWithCustomError(marketplace, "UnauthorizedSeller");
    await expect(marketplace.connect(other).deactivateListing(1)).to.be.revertedWithCustomError(
      marketplace,
      "UnauthorizedSeller"
    );

    await marketplace.connect(seller).updateListing(1, "ipfs://new", "bafy-new", ethers.parseEther("2"), true);
    const listing = await marketplace.getListing(1);
    expect(listing.metadataURI).to.equal("ipfs://new");
    expect(listing.fileCid).to.equal("bafy-new");
    expect(listing.price).to.equal(ethers.parseEther("2"));
  });

  it("withdraws available balance", async function () {
    const { marketplace, seller, buyer, treasury } = await deployFixture();
    const price = ethers.parseEther("2");

    await marketplace.connect(seller).createListing("ipfs://metadata", "bafy-file", price);
    await marketplace.connect(buyer).buy(1, { value: price });

    await expect(marketplace.connect(seller).withdraw()).to.changeEtherBalances(
      [marketplace, seller],
      [-ethers.parseEther("1.8818"), ethers.parseEther("1.8818")]
    );
    expect(await marketplace.withdrawableBalance(treasury.address)).to.equal(ethers.parseEther("0.1182"));
    await expect(marketplace.connect(seller).withdraw()).to.be.revertedWithCustomError(
      marketplace,
      "NothingToWithdraw"
    );
  });

  it("lets owner manage fee and treasury", async function () {
    const { marketplace, other } = await deployFixture();

    await marketplace.setPlatformFeeBps(500);
    expect(await marketplace.platformFeeBps()).to.equal(500);
    await marketplace.setWithdrawFeeBps(400);
    expect(await marketplace.withdrawFeeBps()).to.equal(400);

    await marketplace.setTreasury(other.address);
    expect(await marketplace.treasury()).to.equal(other.address);

    await expect(marketplace.setPlatformFeeBps(1001)).to.be.revertedWithCustomError(marketplace, "FeeTooHigh");
    await expect(marketplace.setWithdrawFeeBps(1001)).to.be.revertedWithCustomError(marketplace, "FeeTooHigh");
    await expect(marketplace.setTreasury(ethers.ZeroAddress)).to.be.revertedWithCustomError(
      marketplace,
      "InvalidTreasury"
    );
  });
});
