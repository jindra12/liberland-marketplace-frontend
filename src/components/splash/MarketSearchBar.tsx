import * as React from "react";

import { Input } from "antd";

import { normalizeMarketSearchTerm } from "../../marketSearch/utils";

import { useMarketSearchTerm } from "./useMarketSearch";

type MarketSearchBarProps = {
    placeholder: string;
};

/** One box for every category, first on the homepages; the results replace the homepage sections until cleared. */
export const MarketSearchBar: React.FunctionComponent<MarketSearchBarProps> = (props) => {
    const { term, setTerm } = useMarketSearchTerm();
    const [value, setValue] = React.useState(term);

    // Back and forward change the search in the URL; the box follows it.
    React.useEffect(() => {
        setValue(term);
    }, [term]);

    return (
        <Input.Search
            className="MarketSearch__bar"
            size="large"
            allowClear
            enterButton="Search"
            aria-label="Search"
            placeholder={props.placeholder}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onSearch={(next) => setTerm(normalizeMarketSearchTerm(next))}
        />
    );
};
