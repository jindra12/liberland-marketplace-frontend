import dayjs from "dayjs";
import type { Dayjs } from "dayjs";

import { Product_ListingType, Product_Recurrence, Product_Recurrence_Input } from "../../generated/graphql";
import type { GeoJsonObject, Product_RepeatDays, Product_Where_And, Product_Where_Or } from "../../generated/graphql";

import {
    DAYS_PER_WEEK,
    DEFAULT_SEARCH_RADIUS_KM,
    KM_PER_DEGREE_LATITUDE,
    KM_PER_DEGREE_LONGITUDE_AT_EQUATOR,
    LISTING_DATE_FORMAT,
    LISTING_DATE_TIME_FORMAT,
    LISTING_SEARCH_DATE_FORMAT,
    LISTING_SEARCH_PARAMS,
    LISTING_TYPE_FILTERS,
    LISTING_SHORT_DATE_FORMAT,
    LISTING_TIME_FORMAT,
    MAX_REPEATING_SESSION_HOURS,
    MAX_STAY_NIGHTS,
    MS_PER_MINUTE,
    RENT_PERIOD_LABELS,
    SEARCH_CIRCLE_POINTS,
    UPCOMING_AVAILABILITY_SHOWN,
    WEEKDAY_FILTERS,
    WEEKDAY_OPTIONS,
} from "./constants";
import type {
    AvailabilityWindowValue,
    CalendarImportValue,
    DayRange,
    GeoapifyPlaceFeature,
    ListingCalendarData,
    ListingFormValues,
    ListingSearch,
    ListingSummaryData,
    NightRange,
    PlaceSelection,
    SearchCircle,
    TimeBoundListingType,
} from "./types";

export const isTimeBoundListing = (listingType?: Product_ListingType | null): listingType is TimeBoundListingType =>
    listingType === Product_ListingType.Rent || listingType === Product_ListingType.Event;

/** The current minute: list filters change at most once a minute, so query keys stay stable between renders. */
export const currentMinute = (): Date => new Date(Math.floor(Date.now() / MS_PER_MINUTE) * MS_PER_MINUTE);

/** Everything that never expires, or whose expiry is still ahead: a rent's last window, an event's last session. */
export const activeListingWhere = (now: Date): Product_Where_And => ({
    OR: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than_equal: now.toISOString() } }],
});

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

/** A polygon close to a circle around a place, for `within`: the backend cannot run `near` inside a paged list. */
export const searchCirclePolygon = (circle: SearchCircle): GeoJsonObject => {
    const latitudeRadius = circle.radiusKm / KM_PER_DEGREE_LATITUDE;
    const longitudeRadius =
        circle.radiusKm /
        (KM_PER_DEGREE_LONGITUDE_AT_EQUATOR * Math.max(Math.cos((circle.latitude * Math.PI) / 180), 0.01));
    const ring = Array.from({ length: SEARCH_CIRCLE_POINTS }, (_, index) => {
        const angle = (index / SEARCH_CIRCLE_POINTS) * 2 * Math.PI;
        return [
            clamp(circle.longitude + longitudeRadius * Math.cos(angle), 180),
            clamp(circle.latitude + latitudeRadius * Math.sin(angle), 90),
        ];
    });
    return { type: "Polygon", coordinates: [[...ring, ring[0]]] };
};

/** Every night of a stay, by day, from check-in up to the check-out day. */
export const stayNights = (checkIn: string, checkOut: string): string[] =>
    Array.from(
        { length: Math.min(Math.max(dayjs(checkOut).diff(dayjs(checkIn), "day"), 0), MAX_STAY_NIGHTS) },
        (_, offset) => dayjs(checkIn).add(offset, "day").format(LISTING_SEARCH_DATE_FORMAT),
    );

/** Rents free every night of the stay; with only a check-in, free that night. */
const stayWhere = (search: ListingSearch): Product_Where_And[] => {
    if (!search.from) {
        return [];
    }
    const nights = search.to ? stayNights(search.from, search.to) : [];
    return [{ availableNights: { all: nights.length > 0 ? nights : [search.from] } }];
};

/** Weekly events only match a range shorter than a week when one of their days falls in it. */
const weekdaysWhere = (search: ListingSearch): Product_Where_Or[] => {
    const days = search.from && search.to ? dayjs(search.to).diff(dayjs(search.from), "day") + 1 : DAYS_PER_WEEK;
    if (!search.from || days >= DAYS_PER_WEEK) {
        return [];
    }
    const weekdays = Array.from({ length: Math.max(days, 1) }, (_, offset) => WEEKDAY_FILTERS[dayjs(search.from).add(offset, "day").day()]);
    return [{ OR: [{ recurrence: { not_equals: Product_Recurrence_Input.Weekly } }, { repeatDays: { in: weekdays } }] }];
};

/** Events on during the days searched: not over by the first, and begun by the last. */
const eventDatesWhere = (search: ListingSearch): Product_Where_And[] => [
    ...(search.from
        ? [
              {
                  OR: [
                      { expiresAt: { exists: false } },
                      { expiresAt: { greater_than_equal: dayjs(search.from).startOf("day").toISOString() } },
                  ],
              },
          ]
        : []),
    ...(search.to
        ? [
              {
                  OR: [
                      { startsAt: { exists: false } },
                      { startsAt: { less_than_equal: dayjs(search.to).endOf("day").toISOString() } },
                  ],
              },
          ]
        : []),
    ...weekdaysWhere(search),
];

/** Rents or events of one kind that have not ended, narrowed by text, distance, and the stay or days searched. */
export const buildListingWhere = (
    listingType: TimeBoundListingType,
    search: ListingSearch,
    now: Date,
): Product_Where_And => ({
    AND: [
        { listingType: { equals: LISTING_TYPE_FILTERS[listingType] } },
        activeListingWhere(now),
        ...(search.text ? [{ OR: [{ name: { like: search.text } }, { location: { like: search.text } }] }] : []),
        ...(search.circle ? [{ locationPoint: { within: searchCirclePolygon(search.circle) } }] : []),
        ...(listingType === Product_ListingType.Rent ? stayWhere(search) : eventDatesWhere(search)),
    ],
});

const readNumber = (params: URLSearchParams, key: string): number | null => {
    const value = params.get(key);
    const parsed = value ? Number(value) : NaN;
    return Number.isFinite(parsed) ? parsed : null;
};

export const readListingSearch = (params: URLSearchParams): ListingSearch => {
    const latitude = readNumber(params, LISTING_SEARCH_PARAMS.latitude);
    const longitude = readNumber(params, LISTING_SEARCH_PARAMS.longitude);
    return {
        text: params.get(LISTING_SEARCH_PARAMS.text) ?? "",
        place: params.get(LISTING_SEARCH_PARAMS.place) ?? "",
        circle:
            latitude !== null && longitude !== null
                ? {
                      latitude,
                      longitude,
                      radiusKm: readNumber(params, LISTING_SEARCH_PARAMS.radius) ?? DEFAULT_SEARCH_RADIUS_KM,
                  }
                : null,
        from: params.get(LISTING_SEARCH_PARAMS.from),
        to: params.get(LISTING_SEARCH_PARAMS.to),
    };
};

export const writeListingSearch = (search: ListingSearch): URLSearchParams => {
    const entries: Array<[string, string]> = [
        [LISTING_SEARCH_PARAMS.text, search.text],
        [LISTING_SEARCH_PARAMS.place, search.place],
        [LISTING_SEARCH_PARAMS.latitude, search.circle ? String(search.circle.latitude) : ""],
        [LISTING_SEARCH_PARAMS.longitude, search.circle ? String(search.circle.longitude) : ""],
        [LISTING_SEARCH_PARAMS.radius, search.circle ? String(search.circle.radiusKm) : ""],
        [LISTING_SEARCH_PARAMS.from, search.from ?? ""],
        [LISTING_SEARCH_PARAMS.to, search.to ?? ""],
    ];
    return new URLSearchParams(entries.filter((entry) => entry[1]));
};

export const toPlaceSelection = (feature: GeoapifyPlaceFeature): PlaceSelection | null => {
    const properties = feature?.properties;
    return properties && typeof properties.lat === "number" && typeof properties.lon === "number"
        ? { name: properties.formatted ?? "", latitude: properties.lat, longitude: properties.lon }
        : null;
};

/** The JSON a rent's upcomingAvailability holds, checked: stretches of free nights by day. */
export const toNightRanges = (value: unknown): NightRange[] =>
    Array.isArray(value)
        ? value.flatMap((item: unknown) =>
              item && typeof item === "object" && "from" in item && typeof item.from === "string"
                  ? [{ from: item.from, until: "until" in item && typeof item.until === "string" ? item.until : null }]
                  : [],
          )
        : [];

const formatNightRange = (range: NightRange): string =>
    range.until
        ? `${dayjs(range.from).format(LISTING_SHORT_DATE_FORMAT)} – ${dayjs(range.until).format(LISTING_DATE_FORMAT)}`
        : `from ${dayjs(range.from).format(LISTING_DATE_FORMAT)}`;

/** A rent's next free stretches: "Available now", or "Available 2 Jan – 14 Jan 2027, from 20 Jan 2027". */
const formatRentAvailability = (listing: ListingSummaryData): string => {
    const ranges = toNightRanges(listing.upcomingAvailability);
    if (ranges.length === 0) {
        return "Fully booked";
    }
    if (!ranges[0].until && !dayjs(ranges[0].from).isAfter(dayjs(), "day")) {
        return "Available now";
    }
    const shown = ranges.slice(0, UPCOMING_AVAILABILITY_SHOWN).map(formatNightRange).join(", ");
    const more = ranges.length - UPCOMING_AVAILABILITY_SHOWN;
    return `Available ${shown}${more > 0 ? ` +${more} more` : ""}`;
};

const weekdayLabels = (days: Array<Product_RepeatDays>): string =>
    WEEKDAY_OPTIONS.filter((option) => days.includes(option.value))
        .map((option) => option.label)
        .join(", ");

/** "Every Tue, Thu · 18:00–21:00 · next 15 Dec · until 5 Jan 2027", times in the reader's time zone. */
const formatWeeklyEvent = (listing: ListingSummaryData): string => {
    const start = dayjs(listing.nextStartsAt ?? listing.startsAt);
    const end = dayjs(listing.nextEndsAt ?? listing.endsAt);
    return [
        `Every ${weekdayLabels(listing.repeatDays ?? [])}`,
        `${start.format(LISTING_TIME_FORMAT)}–${end.format(LISTING_TIME_FORMAT)}`,
        ...(listing.nextStartsAt ? [`next ${dayjs(listing.nextStartsAt).format(LISTING_SHORT_DATE_FORMAT)}`] : []),
        ...(listing.repeatUntil ? [`until ${dayjs(listing.repeatUntil).format(LISTING_DATE_FORMAT)}`] : []),
    ].join(" · ");
};

/** When a rent is available or an event takes place, in the reader's time zone. */
export const formatListingSchedule = (listing: ListingSummaryData): string | null => {
    const lastDay = listing.expiresAt ?? listing.endsAt;
    if (listing.isExpired) {
        return lastDay ? `Ended ${dayjs(lastDay).format(LISTING_DATE_FORMAT)}` : "Ended";
    }
    if (listing.listingType === Product_ListingType.Rent) {
        return formatRentAvailability(listing);
    }
    if (listing.recurrence === Product_Recurrence.Weekly && (listing.startsAt || listing.nextStartsAt)) {
        return formatWeeklyEvent(listing);
    }
    const start = listing.startsAt ? dayjs(listing.startsAt) : null;
    const end = listing.endsAt ? dayjs(listing.endsAt) : null;
    if (!end) {
        return null;
    }
    if (!start) {
        return `Until ${end.format(LISTING_DATE_TIME_FORMAT)}`;
    }
    return start.isSame(end, "day")
        ? `${start.format(LISTING_DATE_TIME_FORMAT)}–${end.format(LISTING_TIME_FORMAT)}`
        : `${start.format(LISTING_DATE_TIME_FORMAT)} – ${end.format(LISTING_DATE_TIME_FORMAT)}`;
};

export const formatRentPeriod = (listing: ListingSummaryData): string | null =>
    listing.listingType === Product_ListingType.Rent && listing.rentPeriod ? RENT_PERIOD_LABELS[listing.rentPeriod] : null;

/** The reader's time zone, which a new event's times are entered in. */
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const toCalendarDay = (date: Dayjs | null | undefined): string | null =>
    date ? date.format(LISTING_SEARCH_DATE_FORMAT) : null;

const locationPointOf = (values: ListingFormValues): Array<number> | null =>
    typeof values.latitude === "number" && typeof values.longitude === "number" ? [values.longitude, values.latitude] : null;

/** A rent's windows as days; the backend keeps them in order and works out the bookable nights. */
const buildAvailabilityInput = (windows: Array<AvailabilityWindowValue> | null | undefined) =>
    (windows ?? []).flatMap((window) => {
        const from = toCalendarDay(window.dates?.[0]);
        return from ? [{ from, until: toCalendarDay(window.dates?.[1]) }] : [];
    });

/** Calendar links keep their ids, so the nights already synced from them stay blocked. */
const buildCalendarImportsInput = (imports: Array<CalendarImportValue> | null | undefined) =>
    (imports ?? []).flatMap((source) =>
        source.url
            ? [{ ...(source.id ? { id: source.id } : {}), label: source.label, url: source.url.trim() }]
            : [],
    );

/** The listing fields of the product mutation; a plain product sends only its type, and the backend clears the rest. */
export const buildListingInput = (values: ListingFormValues) => {
    const listingType = values.listingType ?? Product_ListingType.Product;
    if (!isTimeBoundListing(listingType)) {
        return { listingType };
    }
    const place = { listingType, location: values.location, locationPoint: locationPointOf(values) };
    if (listingType === Product_ListingType.Rent) {
        return {
            ...place,
            startsAt: null,
            endsAt: null,
            rentPeriod: values.rentPeriod,
            availability: buildAvailabilityInput(values.availability),
            calendarImports: buildCalendarImportsInput(values.calendarImports),
        };
    }
    const weekly = values.recurrence === Product_Recurrence.Weekly;
    const start = values.schedule?.[0];
    const end = values.schedule?.[1];
    return {
        ...place,
        startsAt: start ? start.toISOString() : null,
        endsAt: end ? end.toISOString() : null,
        recurrence: weekly ? Product_Recurrence.Weekly : Product_Recurrence.None,
        repeatDays: weekly ? values.repeatDays : null,
        repeatUntil: weekly ? toCalendarDay(values.repeatUntil) : null,
        timeZone: values.timeZone || browserTimeZone(),
        rentPeriod: null,
    };
};

const toDayRange = (window: { from?: string | null; until?: string | null } | null): DayRange =>
    [window?.from ? dayjs(window.from) : null, window?.until ? dayjs(window.until) : null];

/** The product's saved listing fields, as the form edits them. */
export const toListingFormValues = (listing: ListingSummaryData & ListingCalendarData): ListingFormValues => ({
    listingType: listing.listingType ?? Product_ListingType.Product,
    location: listing.location,
    longitude: listing.locationPoint?.[0],
    latitude: listing.locationPoint?.[1],
    schedule: listing.startsAt || listing.endsAt
        ? [listing.startsAt ? dayjs(listing.startsAt) : null, listing.endsAt ? dayjs(listing.endsAt) : null]
        : null,
    recurrence: listing.recurrence ?? Product_Recurrence.None,
    repeatDays: listing.repeatDays,
    repeatUntil: listing.repeatUntil ? dayjs(listing.repeatUntil) : null,
    timeZone: listing.timeZone,
    rentPeriod: listing.rentPeriod,
    availability: (listing.availability ?? []).map((window) => ({ dates: toDayRange(window) })),
    calendarImports: (listing.calendarImports ?? []).flatMap((source) => (source ? [source] : [])),
});

/** An event needs a start and an end after it; a weekly one's sessions last at most a day. */
export const validateEventSchedule = (
    recurrence: ListingFormValues["recurrence"],
    schedule: ListingFormValues["schedule"],
): Promise<void> => {
    const start = schedule?.[0];
    const end = schedule?.[1];
    if (!start || !end) {
        return Promise.reject(new Error("Choose when the event starts and ends."));
    }
    if (!end.isAfter(start)) {
        return Promise.reject(new Error("The end must be after the start."));
    }
    if (recurrence === Product_Recurrence.Weekly && end.diff(start, "hour", true) > MAX_REPEATING_SESSION_HOURS) {
        return Promise.reject(new Error("A weekly session can last at most a day."));
    }
    return Promise.resolve();
};

/** A window needs a first day; its end, if given, is a later check-out day. */
export const validateAvailabilityWindow = (dates: DayRange | null | undefined): Promise<void> => {
    if (!dates?.[0]) {
        return Promise.reject(new Error("Choose the first available day."));
    }
    if (dates[1] && !dates[1].isAfter(dates[0], "day")) {
        return Promise.reject(new Error("The window must end on a later day."));
    }
    return Promise.resolve();
};

export const toSearchDate = (date: Dayjs | null | undefined): string | null =>
    date ? date.format(LISTING_SEARCH_DATE_FORMAT) : null;

export const fromSearchDate = (value: string | null): Dayjs | null => (value ? dayjs(value) : null);

/** "Book on airbnb.com": where a rent's link sends guests, since rents are booked there and not on NSwap. */
export const bookingLinkLabel = (href: string): string => {
    try {
        return `Book on ${new URL(href).hostname.replace(/^www\./, "")}`;
    } catch {
        return "Book now";
    }
};
