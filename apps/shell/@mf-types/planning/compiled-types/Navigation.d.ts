export type Profile = {
    email?: string;
    signOut?: () => void;
};
export declare function Navigation({ page, weekly, email, signOut, }: Profile & {
    page: string;
    weekly: boolean;
}): import("react/jsx-runtime").JSX.Element;
