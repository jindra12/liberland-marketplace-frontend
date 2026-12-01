import { useNavigate } from "react-router-dom";

import { useMutation, useQuery } from "@tanstack/react-query";

import {
    CompanyByIdDocument,
    type CompanyByIdQuery,
    type CompanyByIdQueryVariables,
} from "../../generated/graphql";
import { publicGqlPartialFetcher } from "../../publicGqlFetcher";
import { routes } from "../../routes";

import { createHostedSession } from "./utils";

export const useHostedCheckout = (serverUrl: string, companyId: string, productId: string | null, quantity: number) => {
    const navigate = useNavigate();
    // Guest checkout stays on the public fetcher: no saved access token, cookies, or analytics.
    const company = useQuery({
        queryKey: ["HostedCheckoutRecipient", serverUrl, companyId],
        queryFn: () =>
            publicGqlPartialFetcher<CompanyByIdQuery, CompanyByIdQueryVariables>(
                CompanyByIdDocument,
                { id: companyId },
                serverUrl,
            ),
    });
    const payment = useMutation({
        mutationFn: (values: { amount?: number }) =>
            createHostedSession(
                serverUrl,
                companyId,
                productId,
                quantity,
                values.amount === undefined ? undefined : Math.round(values.amount * 100),
            ),
        onSuccess: (session) => {
            const query = new URLSearchParams({ serverUrl, session: session.sessionId });
            navigate(`${routes.pay.route}?${query}`);
        },
    });

    return { company, payment };
};
