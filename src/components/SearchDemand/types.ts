import type { z } from "zod";

import type { searchDemandSchema, searchDemandTermSchema } from "./utils";

export type SearchDemand = z.infer<typeof searchDemandSchema>;
export type SearchDemandTerm = z.infer<typeof searchDemandTermSchema>;

export type SearchDemandDaysProps = {
    days: number;
};

export type SearchDemandReportProps = {
    report: SearchDemand;
};

export type SearchDemandTableProps = {
    terms: SearchDemandTerm[];
    emptyText: string;
};
