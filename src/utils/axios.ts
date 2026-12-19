import axiosInstance, { AxiosResponse, InternalAxiosRequestConfig } from "axios";

const axios = axiosInstance.create();

function mapKeys(value: unknown, rename: (name: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => mapKeys(item, rename));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [rename(key), mapKeys(item, rename)]));
}

axios.interceptors.response.use(
  (response: AxiosResponse) => {
    if (response.data) {
      response.data = mapKeys(response.data, (key) => key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()));
    }
    return response;
  },
  (error) => {
    return Promise.reject(error);
  }
);

axios.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (config.data) {
      config.data = mapKeys(config.data, (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`));
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default axios;
