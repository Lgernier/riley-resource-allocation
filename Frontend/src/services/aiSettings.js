/**
 * Browser-only AI settings for portfolio BYOK.
 * Keys never leave the browser except as X-API-Key on API calls.
 * Provider/model defaults come from the server when unset (Claude hosted).
 */
const PROVIDER_KEY = 'riley_ai_provider_v2';
const MODEL_KEY = 'riley_ai_model_v2';
const API_KEY_KEY = 'riley_api_key';

export function getAiProvider() {
  return sessionStorage.getItem(PROVIDER_KEY) || '';
}

export function setAiProvider(provider) {
  if (provider) sessionStorage.setItem(PROVIDER_KEY, provider);
  else sessionStorage.removeItem(PROVIDER_KEY);
}

export function getAiModel() {
  return sessionStorage.getItem(MODEL_KEY) || '';
}

export function setAiModelLocal(model) {
  if (model) sessionStorage.setItem(MODEL_KEY, model);
  else sessionStorage.removeItem(MODEL_KEY);
}

export function getUserApiKey() {
  return sessionStorage.getItem(API_KEY_KEY) || '';
}

export function setUserApiKey(key) {
  if (key) sessionStorage.setItem(API_KEY_KEY, key.trim());
  else sessionStorage.removeItem(API_KEY_KEY);
}

export function clearUserApiKey() {
  sessionStorage.removeItem(API_KEY_KEY);
}

export function getAiHeaders() {
  const headers = {};
  const provider = getAiProvider();
  const model = getAiModel();
  const key = getUserApiKey();
  if (provider) headers['X-AI-Provider'] = provider;
  if (model) headers['X-AI-Model'] = model;
  if (key) headers['X-API-Key'] = key;
  return headers;
}
