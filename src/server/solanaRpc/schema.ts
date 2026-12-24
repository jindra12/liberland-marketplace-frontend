import { z } from "zod";

/** The JSON-RPC calls that building, sending and confirming a payment needs. */
export const solanaRpcRequestSchema = z.object({
    jsonrpc: z.literal("2.0"),
    id: z.union([z.string().max(100), z.number()]),
    method: z.enum(["getAccountInfo", "getLatestBlockhash", "getSignatureStatuses", "sendTransaction"]),
    params: z.array(z.unknown()).max(3).optional(),
});
