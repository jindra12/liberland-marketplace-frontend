import { clusterApiUrl, Connection } from "@solana/web3.js";
import { createThirdwebClient } from "thirdweb";

export const paymentEthereumClient = createThirdwebClient({ clientId: process.env.REACT_APP_THIRDWEB! });

// Wallets read the network from this address; naming mainnet in it also covers a local development server.
const solanaRpcUrl = `${window.location.origin}/api/solana-rpc?cluster=${clusterApiUrl("mainnet-beta")}`;
export const paymentSolanaConnection = new Connection(solanaRpcUrl, "finalized");
