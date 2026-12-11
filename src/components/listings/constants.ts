import {
    Product_ListingType,
    Product_ListingType_Input,
    Product_Recurrence,
    Product_RentPeriod,
    Product_RepeatDays,
    Product_RepeatDays_Input,
} from "../../generated/graphql";

import type { ListingPageCopy, TimeBoundListingType } from "./types";

export const LISTING_TYPE_LABELS: Record<Product_ListingType, string> = {
    [Product_ListingType.Product]: "Product or service",
    [Product_ListingType.Rent]: "Rent",
    [Product_ListingType.Event]: "Event",
};

/** The same values, as the GraphQL filter input spells its enum. */
export const LISTING_TYPE_FILTERS: Record<TimeBoundListingType, Product_ListingType_Input> = {
    [Product_ListingType.Rent]: Product_ListingType_Input.Rent,
    [Product_ListingType.Event]: Product_ListingType_Input.Event,
};

export const RENT_PERIOD_LABELS: Record<Product_RentPeriod, string> = {
    [Product_RentPeriod.Hour]: "per hour",
    [Product_RentPeriod.Night]: "per night",
    [Product_RentPeriod.Day]: "per day",
    [Product_RentPeriod.Week]: "per week",
    [Product_RentPeriod.Month]: "per month",
};

export const LISTING_TYPE_OPTIONS = [
    { label: "Product or service", value: Product_ListingType.Product },
    { label: "Rent", value: Product_ListingType.Rent },
    { label: "Event", value: Product_ListingType.Event },
];

export const RENT_PERIOD_OPTIONS = [
    { label: "Per hour", value: Product_RentPeriod.Hour },
    { label: "Per night", value: Product_RentPeriod.Night },
    { label: "Per day", value: Product_RentPeriod.Day },
    { label: "Per week", value: Product_RentPeriod.Week },
    { label: "Per month", value: Product_RentPeriod.Month },
];

export const SEARCH_RADIUS_OPTIONS_KM = [5, 10, 25, 50, 100, 250, 500];

export const DEFAULT_SEARCH_RADIUS_KM = 25;

/** Corners of the polygon that stands in for a search circle; 32 keeps the edge within 0.5% of the radius. */
export const SEARCH_CIRCLE_POINTS = 32;

export const KM_PER_DEGREE_LATITUDE = 110.574;

export const KM_PER_DEGREE_LONGITUDE_AT_EQUATOR = 111.32;

export const MS_PER_MINUTE = 60000;

export const LISTING_SEARCH_PARAMS = {
    text: "q",
    place: "place",
    latitude: "lat",
    longitude: "lng",
    radius: "km",
    from: "from",
    to: "to",
} as const;

export const LISTING_PAGE_COPY: Record<TimeBoundListingType, ListingPageCopy> = {
    [Product_ListingType.Rent]: {
        title: "Rents",
        description: "Places, vehicles and equipment to rent, near you and for the dates you need.",
        emptyText: "No rents match this search.",
        searchPlaceholder: "Search rents by name or place",
        publishLabel: "List a rent",
        datePlaceholders: ["Check-in", "Check-out"],
    },
    [Product_ListingType.Event]: {
        title: "Events",
        description: "Upcoming events by place and date. Past events drop off on their own.",
        emptyText: "No upcoming events match this search.",
        searchPlaceholder: "Search events by name or place",
        publishLabel: "List an event",
        datePlaceholders: ["From", "Until"],
    },
};

export const LISTING_DATE_FORMAT = "D MMM YYYY";

export const LISTING_DATE_TIME_FORMAT = "D MMM YYYY, HH:mm";

export const LISTING_TIME_FORMAT = "HH:mm";

/** What the schedule picker shows and accepts when typed. */
export const LISTING_PICKER_FORMAT = "D MMM YYYY HH:mm";

/** Dates in the search URL: a day, in the reader's time zone. */
export const LISTING_SEARCH_DATE_FORMAT = "YYYY-MM-DD";

export const GEOAPIFY_API_KEY = process.env.REACT_APP_GEOAPIFY_API_KEY ?? "";

/** Addresses from the place picker run longer than ordinary text inputs; matches the backend limit. */
export const LISTING_LOCATION_MAX_LENGTH = 300;

export const RECURRENCE_OPTIONS = [
    { label: "Once", value: Product_Recurrence.None },
    { label: "Every week", value: Product_Recurrence.Weekly },
];

/** Monday first, as calendars in Europe show the week. */
export const WEEKDAY_OPTIONS = [
    { label: "Mon", value: Product_RepeatDays.Mon },
    { label: "Tue", value: Product_RepeatDays.Tue },
    { label: "Wed", value: Product_RepeatDays.Wed },
    { label: "Thu", value: Product_RepeatDays.Thu },
    { label: "Fri", value: Product_RepeatDays.Fri },
    { label: "Sat", value: Product_RepeatDays.Sat },
    { label: "Sun", value: Product_RepeatDays.Sun },
];

/** Weekdays in dayjs order (Sunday is 0), as the filter input spells them. */
export const WEEKDAY_FILTERS: Product_RepeatDays_Input[] = [
    Product_RepeatDays_Input.Sun,
    Product_RepeatDays_Input.Mon,
    Product_RepeatDays_Input.Tue,
    Product_RepeatDays_Input.Wed,
    Product_RepeatDays_Input.Thu,
    Product_RepeatDays_Input.Fri,
    Product_RepeatDays_Input.Sat,
];

export const DAYS_PER_WEEK = 7;

/** A weekly session ends within a day of starting; matches the backend. */
export const MAX_REPEATING_SESSION_HOURS = 24;

/** The longest stay the Rents page searches for; matches the backend. */
export const MAX_STAY_NIGHTS = 90;

/** Calendars a rent can sync from; matches the backend. */
export const MAX_CALENDAR_IMPORTS = 5;

/** How many free stretches a rent card lists before "+ more". */
export const UPCOMING_AVAILABILITY_SHOWN = 2;

/** Short dates on cards, where the year is usually this one. */
export const LISTING_SHORT_DATE_FORMAT = "D MMM";
