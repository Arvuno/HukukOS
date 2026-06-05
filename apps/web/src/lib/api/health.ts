import { request } from './client';
import { HealthResponse } from './schemas/common';

export const health = {
  get: () => request(HealthResponse, 'GET', '/health'),
};
