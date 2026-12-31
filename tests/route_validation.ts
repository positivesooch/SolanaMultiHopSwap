import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { expect } from "chai";

describe("multi_hop_swap", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  it("loads the provider for the route validation suite", async () => {
    expect(provider.publicKey).to.not.equal(null);
  });
});
