import hre from "hardhat";
import { expect } from "chai";
import { MyToken } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const mintingAmount = 100n;
const decimals = 18n;
const initialSupply = mintingAmount * 10n ** decimals;

describe("My Token", () => {
  let myTokenC: MyToken;
  let signers: HardhatEthersSigner[];

  beforeEach("should deploy", async () => {
    signers = await hre.ethers.getSigners();
    myTokenC = await hre.ethers.deployContract("MyToken", [
      "MyToken",
      "MT",
      decimals,
      mintingAmount,
    ]);
    await myTokenC.waitForDeployment();
  });

  describe("Basic state value check", () => {
    it("should return name", async () => {
      expect(await myTokenC.name()).to.equal("MyToken");
    });

    it("should return symbol", async () => {
      expect(await myTokenC.symbol()).to.equal("MT");
    });

    it("should return decimals", async () => {
      expect(await myTokenC.decimals()).to.equal(decimals);
    });

    it("should have a total supply of 100 MT", async () => {
      expect(await myTokenC.totalSupply()).to.equal(initialSupply);
    });
  });

  describe("Mint", () => {
    it("should mint 100 MT to signer0", async () => {
      expect(await myTokenC.balanceOf(signers[0].address)).to.equal(initialSupply);
    });
  });

  describe("Transfer", () => {
    it("should transfer 0.5 MT to signer1", async () => {
      const signer1 = signers[1];
      const amount = hre.ethers.parseUnits("0.5", decimals);
      await myTokenC.transfer(amount, signer1.address);
      expect(await myTokenC.balanceOf(signer1.address)).to.equal(amount);
    });

    it("should revert with insufficient balance", async () => {
      const amount = hre.ethers.parseUnits((mintingAmount + 1n).toString(), decimals);
      await expect(myTokenC.transfer(amount, signers[1].address))
        .to.be.revertedWith("insufficient balance");
    });
  });

  describe("TransferFrom", () => {
    const approvedAmount = hre.ethers.parseUnits("10", decimals);
    const transferAmount = hre.ethers.parseUnits("1", decimals);

    it("should emit Approval for signer1", async () => {
      const signer1 = signers[1];
      await expect(myTokenC.approve(signer1.address, approvedAmount))
        .to.emit(myTokenC, "Approval")
        .withArgs(signer1.address, approvedAmount);
    });

    it("should revert with insufficient allowance without approval", async () => {
      const [signer0, signer1] = signers;
      await expect(
        myTokenC.connect(signer1).transferFrom(
          signer0.address, signer1.address, transferAmount
        )
      ).to.be.revertedWith("insufficient allowance");
    });

    it("should let signer1 transfer 1 MT from signer0 to itself after approval", async () => {
      const [signer0, signer1] = signers;

      // signer0 grants permission without moving any tokens.
      await myTokenC.connect(signer0).approve(signer1.address, approvedAmount);
      expect(await myTokenC.balanceOf(signer0.address)).to.equal(initialSupply);
      expect(await myTokenC.balanceOf(signer1.address)).to.equal(0n);

      // signer1 calls transferFrom and receives the tokens.
      await expect(
        myTokenC.connect(signer1).transferFrom(
          signer0.address, signer1.address, transferAmount
        )
      ).to.emit(myTokenC, "Transfer")
        .withArgs(signer0.address, signer1.address, transferAmount);

      expect(await myTokenC.balanceOf(signer0.address)).to.equal(
        initialSupply - transferAmount
      );
      expect(await myTokenC.balanceOf(signer1.address)).to.equal(transferAmount);
    });
  });
});
