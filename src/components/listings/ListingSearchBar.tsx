import * as React from "react";

import { Card, DatePicker, Flex, Input, Select, Tag } from "antd";

import { DEFAULT_SEARCH_RADIUS_KM, GEOAPIFY_API_KEY, SEARCH_RADIUS_OPTIONS_KM } from "./constants";
import { NearMeButton } from "./NearMeButton";
import { PlaceAutocomplete } from "./PlaceAutocomplete";
import type { ListingPageCopy, ListingSearch, PlaceSelection } from "./types";
import { fromSearchDate, toSearchDate } from "./utils";

type ListingSearchBarProps = {
    copy: ListingPageCopy;
    search: ListingSearch;
    onChange: (search: ListingSearch) => void;
};

const radiusOptions = SEARCH_RADIUS_OPTIONS_KM.map((radiusKm) => ({ label: `Within ${radiusKm} km`, value: radiusKm }));

/** Narrows rents or events by words, by distance from a place, and by the dates they cover. */
export const ListingSearchBar: React.FunctionComponent<ListingSearchBarProps> = (props) => {
    const selectPlace = (place: PlaceSelection) => {
        props.onChange({
            ...props.search,
            place: place.name,
            circle: {
                latitude: place.latitude,
                longitude: place.longitude,
                radiusKm: props.search.circle?.radiusKm ?? DEFAULT_SEARCH_RADIUS_KM,
            },
        });
    };

    return (
        <Card size="small" className="Listing__search">
            <Flex vertical gap={12}>
                <Input.Search
                    allowClear
                    enterButton
                    placeholder={props.copy.searchPlaceholder}
                    defaultValue={props.search.text}
                    onSearch={(text) => props.onChange({ ...props.search, text })}
                    className="Listing__searchText"
                />
                <Flex gap={8} wrap align="center">
                    {GEOAPIFY_API_KEY && (
                        <PlaceAutocomplete placeholder="Near a place…" value={props.search.place} onSelect={selectPlace} />
                    )}
                    <NearMeButton onLocate={selectPlace} />
                    <Select
                        value={props.search.circle?.radiusKm ?? DEFAULT_SEARCH_RADIUS_KM}
                        options={radiusOptions}
                        disabled={!props.search.circle}
                        onChange={(radiusKm: number) =>
                            props.search.circle &&
                            props.onChange({ ...props.search, circle: { ...props.search.circle, radiusKm } })
                        }
                        className="Listing__searchRadius"
                        aria-label="Search radius"
                    />
                    <DatePicker.RangePicker
                        allowEmpty={[true, true]}
                        value={[fromSearchDate(props.search.from), fromSearchDate(props.search.to)]}
                        placeholder={props.copy.datePlaceholders}
                        onChange={(dates) =>
                            props.onChange({
                                ...props.search,
                                from: toSearchDate(dates?.[0]),
                                to: toSearchDate(dates?.[1]),
                            })
                        }
                        className="Listing__searchDates"
                    />
                </Flex>
                {props.search.circle && (
                    <Flex>
                        <Tag
                            closable
                            onClose={() => props.onChange({ ...props.search, place: "", circle: null })}
                            className="Listing__searchPlaceTag"
                        >
                            {`${props.search.place || "Chosen place"} · within ${props.search.circle.radiusKm} km`}
                        </Tag>
                    </Flex>
                )}
            </Flex>
        </Card>
    );
};
