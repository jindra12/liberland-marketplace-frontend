import assert from "node:assert/strict";
import { mock } from "node:test";
import { createMocks } from "node-mocks-http";
import type { GetServerSidePropsContext, NextApiRequest, NextApiResponse } from "next";

import { searchDemandReport } from "./searchDemandFixtures";

/** Renders /search-demand on the server against one backend reply, as `format` asks. */
const renderSearchDemandPage = async (reply: () => Response, query: Record<string, string>) => {
    const requested: string[] = [];
    const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        requested.push(String(input));
        return reply();
    });
    try {
        const { getSearchDemandPageProps } = await import("../../src/server/searchDemand");
        const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET", query });
        const context: GetServerSidePropsContext = { query, req, res, resolvedUrl: "/search-demand" };
        const result = await getSearchDemandPageProps(context);
        return { requested, result, res };
    } finally {
        fetchMock.mock.restore();
    }
};

export const searchDemandChecks = {
    searchDemandPage: async () => {
        const { BACKEND_URL } = await import("../../src/backendUrl");
        const { SITE_URL } = await import("../../src/siteUrl");
        const reportUrl = `${BACKEND_URL}/api/analytics/search-demand/public`;
        const page = await renderSearchDemandPage(() => Response.json(searchDemandReport), { days: "30" });
        assert.deepEqual(page.requested, [`${reportUrl}?days=30`]);
        assert("props" in page.result);
        const props = await page.result.props;
        assert.match(props.description, /12 searches by 7 people or agents, 9 of them found nothing; 2 searches still find nothing/);
        assert.deepEqual(
            props.content?.sections?.map((section) => [section.title, section.items.map((item) => item.name)]),
            [
                ["Unmatched: searches that find nothing now", ["yacht charter", "goat cheese"]],
                ["Most searched", ["coffee", "yacht charter", "tea"]],
            ],
        );
        assert.equal(props.content?.sections?.[0].items[0].url, `${SITE_URL}/?q=yacht%20charter`);
        assert.match(props.content?.sections?.[1].items[0].description ?? "", /^Finds 3 listings now\. Searched 4 times by 3 people or agents \(MCP agent, Website\)/);
        assert.match(
            props.content?.sections?.[1].items[2].description ?? "",
            /^Finds 1 listing now\. Searched 1 time by 1 person or agent \(MCP agent, Website\), last on 2026-12-10; found nothing 1 time\.$/,
        );
        assert.equal(props.jsonLd[0]["@type"], "Dataset");

        const markdown = await renderSearchDemandPage(() => Response.json(searchDemandReport), { format: "markdown", days: "7" });
        assert.deepEqual(markdown.requested, [`${reportUrl}?days=7`]);
        const text: string = markdown.res._getData();
        assert.match(text, /## Unmatched: searches that find nothing now/);
        assert(text.includes(`[yacht charter](${SITE_URL}/?q=yacht%20charter)`), "Each search links to its results");

        const down = await renderSearchDemandPage(() => new Response("Bad gateway", { status: 502 }), { days: "abc" });
        assert.deepEqual(down.requested, [`${reportUrl}?days=30`], "An unknown period falls back to 30 days");
        assert.equal(down.res.statusCode, 503, "A backend outage is temporary");
        assert("props" in down.result);
        assert.match((await down.result.props).description, /could not be loaded right now/);
        return true;
    },
};
