import * as React from "react";

import { Button, Empty, Flex, Typography } from "antd";

import { listTribeNames } from "../../marketSearch/utils";
import type { ActiveTribe } from "../tribeContext/types";

import { MarketSearchSectionList } from "./MarketSearchSectionList";
import { useMarketSearch, useMarketSearchTerm } from "./useMarketSearch";
import { useTrackMarketSearch } from "./useTrackMarketSearch";
import { getMarketSearchSections } from "./utils";

type MarketSearchResultsProps = {
    /** Searching within a tribe: its market's results come first, other tribes' results follow under "More results". */
    tribe?: ActiveTribe;
};

export const MarketSearchResults: React.FunctionComponent<MarketSearchResultsProps> = (props) => {
    const { term, setTerm } = useMarketSearchTerm();
    const results = useMarketSearch(term, props.tribe);
    const ownSections = getMarketSearchSections(results.own).filter(
        (section) => section.isLoading || section.error || section.count > 0,
    );
    // Loading and errors already show once, in the tribe's own sections.
    const otherSections = results.others
        ? getMarketSearchSections(results.others).filter((section) => section.count > 0)
        : [];
    // The other tribes' sections come from the same queries, so the tribe's own sections carry loading and errors.
    useTrackMarketSearch(term, props.tribe, [...ownSections, ...otherSections]);
    const emptyText = props.tribe
        ? `Nothing in ${props.tribe.name} matches “${term}”.`
        : `Nothing matches “${term}”.`;

    return (
        <Flex vertical className="MarketSearch__results" data-section="search">
            <Flex gap={12} align="center" justify="space-between" wrap>
                <Typography.Title level={2} className="MarketAccordion__title">
                    {props.tribe ? `Results in ${props.tribe.name} for “${term}”` : `Results for “${term}”`}
                </Typography.Title>
                <Button onClick={() => setTerm("")}>Clear search</Button>
            </Flex>
            {props.tribe && results.allies.length > 0 && (
                <Typography.Text type="secondary" className="MarketSearch__market">
                    {`${props.tribe.name}'s market includes its allied tribes ${listTribeNames(results.allies)}.`}
                </Typography.Text>
            )}
            {ownSections.length === 0 && <Empty description={emptyText} />}
            <MarketSearchSectionList sections={ownSections} sectionPrefix="search" />
            {otherSections.length > 0 && (
                <Flex vertical className="MarketSearch__more" data-section="search-more">
                    <Typography.Title level={2} className="MarketAccordion__title">
                        More results from other tribes
                    </Typography.Title>
                    <MarketSearchSectionList sections={otherSections} sectionPrefix="search-more" />
                </Flex>
            )}
        </Flex>
    );
};
