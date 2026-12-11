import type { Dayjs } from "dayjs";

import type { Product_ListingType, Product_Recurrence, Product_RentPeriod, Product_RepeatDays } from "../../generated/graphql";

export type TimeBoundListingType = Product_ListingType.Rent | Product_ListingType.Event;

export type SearchCircle = {
    latitude: number;
    longitude: number;
    radiusKm: number;
};

/** What a Rents or Events page is filtered by, read from and written to its URL. */
export type ListingSearch = {
    text: string;
    place: string;
    circle: SearchCircle | null;
    from: string | null;
    to: string | null;
};

/** A stretch of free nights, by day: from the first night to the check-out day; until null runs on for good. */
export type NightRange = {
    from: string;
    until: string | null;
};

export type ListingSummaryData = {
    listingType?: Product_ListingType | null;
    location?: string | null;
    startsAt?: string | null;
    endsAt?: string | null;
    rentPeriod?: Product_RentPeriod | null;
    isExpired?: boolean | null;
    expiresAt?: string | null;
    recurrence?: Product_Recurrence | null;
    repeatDays?: Array<Product_RepeatDays> | null;
    repeatUntil?: string | null;
    timeZone?: string | null;
    nextStartsAt?: string | null;
    nextEndsAt?: string | null;
    /** JSON from the backend: NightRange[] for rents. */
    upcomingAvailability?: unknown;
};

/** A rent's saved calendar, as the edit page loads it. */
export type ListingCalendarData = {
    locationPoint?: Array<number> | null;
    availability?: Array<{ from?: string | null; until?: string | null } | null> | null;
    calendarImports?: Array<CalendarImportValue | null> | null;
};

export type PlaceSelection = {
    name: string;
    latitude: number;
    longitude: number;
};

export type GeoapifyPlaceFeature = {
    properties?: {
        formatted?: string;
        lat?: number;
        lon?: number;
    };
} | null;

export type DayRange = [Dayjs | null, Dayjs | null];

/** One availability window of a rent, as its range picker holds it: until empty means from then on. */
export type AvailabilityWindowValue = {
    dates?: DayRange | null;
};

/** A calendar a rent syncs from; the sync fields are shown, never sent. */
export type CalendarImportValue = {
    id?: string | null;
    label?: string | null;
    url?: string | null;
    lastSyncedAt?: string | null;
    lastError?: string | null;
};

/** The listing part of the product form. */
export type ListingFormValues = {
    listingType?: Product_ListingType | null;
    location?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    schedule?: [Dayjs | null, Dayjs | null] | null;
    recurrence?: Product_Recurrence | null;
    repeatDays?: Array<Product_RepeatDays> | null;
    repeatUntil?: Dayjs | null;
    timeZone?: string | null;
    rentPeriod?: Product_RentPeriod | null;
    availability?: Array<AvailabilityWindowValue> | null;
    calendarImports?: Array<CalendarImportValue> | null;
};

export type ListingPageCopy = {
    title: string;
    description: string;
    emptyText: string;
    searchPlaceholder: string;
    publishLabel: string;
    datePlaceholders: [string, string];
};
