import type { ReactNode } from "react";

import type { SubscriptionTarget } from "../share/SubscribeButton/types";

export type CommonDetailSection = {
    key: string;
    label?: ReactNode;
    children: ReactNode;
};

export type CommonDetailProps = {
    className?: string;
    serverURL?: string | null;
    reportPath: string;
    backTo: string;
    backLabel: string;
    header?: ReactNode;
    beforeShare?: ReactNode;
    /** Buttons shown on the same row as the share menu, e.g. "Visit Website" and "View company". */
    actions?: ReactNode;
    sections?: CommonDetailSection[];
    afterSections?: ReactNode;
    shareTitle: string;
    shareText: string;
    subscriptionTarget?: SubscriptionTarget | null;
    gap?: number;
};
