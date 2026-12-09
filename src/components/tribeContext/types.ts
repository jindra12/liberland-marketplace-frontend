/** The tribe a visitor is browsing "within": set on its homepage, carried by top-level links as `?tribe=`. */
export type ActiveTribe = {
    id: string;
    serverURL: string;
    name: string;
    slug?: string | null;
};

export type TribeParam = {
    /** A slug on the default backend, or a tribe ID when `serverURL` is set. */
    value: string;
    serverURL?: string;
};

export type TribeContextValue = {
    activeTribe: ActiveTribe | undefined;
    setActiveTribe: (tribe: ActiveTribe | undefined) => void;
};
