import axios from "axios";
import { useMutation } from "@tanstack/react-query";
import { getAccessToken } from "./gqlFetcher";

const authClient = (url: string) => {
    return axios.create({
        baseURL: `${url}/api/auth`,
        withCredentials: true,
    });
};

/** The access token names the sign-in to keep; the backend ends the account's other ones. */
const changePassword = (url: string, currentPassword: string, newPassword: string) => {
    const token = getAccessToken(url);
    return authClient(url).post(
        "/change-password",
        { currentPassword, newPassword },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    );
};

const sendVerificationEmail = (url: string, email: string) =>
    authClient(url).post("/send-verification-email", { email });

export const useChangePasswordMutation = () =>
    useMutation({
        mutationFn: (vars: { url: string; currentPassword: string; newPassword: string }) =>
            changePassword(vars.url, vars.currentPassword, vars.newPassword),
    });

export const useSendVerificationEmailMutation = () =>
    useMutation({ mutationFn: (vars: { url: string; email: string }) => sendVerificationEmail(vars.url, vars.email) });
