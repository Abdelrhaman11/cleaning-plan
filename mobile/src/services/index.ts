import { API_BASE_URL } from '@/config/env';
import { ApiServices } from './api.service';
import { secureTokenStore } from './token.store';

/** The app-wide API client (one instance, like the dashboard's `apiServices`). */
export const apiServices = new ApiServices(API_BASE_URL, secureTokenStore);
export { ApiError } from './api.service';
