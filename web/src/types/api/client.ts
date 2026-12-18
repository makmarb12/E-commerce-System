
import axios from "axios";
import { API_CONFIG } from "../../constants/app";

const apiClient = axios.create({
    baseURL: API_CONFIG.baseURL,
    timeout: API_CONFIG.timeout,
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
    },
});

apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem("shoplink_access_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem("shoplink_access_token");
            window.dispatchEvent(new Event("shoplink:auth-invalid"));
        }

        return Promise.reject(error);
    }
);

export default apiClient;
