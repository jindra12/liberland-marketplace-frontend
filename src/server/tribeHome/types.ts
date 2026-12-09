/** The tribe a homepage belongs to, with the backend it lives on. */
export type TribeHomeTribe = {
    id: string;
    name: string;
    serverURL: string;
    slug?: string | null;
};
