const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const treasury = process.env.TREASURY_ADDRESS || deployer.address;
  const platformFeeBps = Number(process.env.PLATFORM_FEE_BPS || "250");

  console.log("Deploying ArcFileMarketplace");
  console.log("Network:", hre.network.name);
  console.log("Deployer:", deployer.address);
  console.log("Treasury:", treasury);
  console.log("Platform fee bps:", platformFeeBps);

  const Marketplace = await hre.ethers.getContractFactory("ArcFileMarketplace");
  const marketplace = await Marketplace.deploy(treasury, platformFeeBps);
  await marketplace.waitForDeployment();

  const address = await marketplace.getAddress();
  console.log("ArcFileMarketplace deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
